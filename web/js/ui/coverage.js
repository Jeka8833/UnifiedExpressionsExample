import { el } from './dom.js';
import { REGIONS, regionOf } from '../data/anatomy.js';
import {
  MODULES, MODULE_EXPRESSIONS, MODULE_SOURCE, NOT_RECOMMENDED, NOT_RECOMMENDED_TEXT, isEyeClosedShape, sourceText,
} from '../data/modules.js';

const STORE_KEY = 'bsi.coverage.v1';
const regionLabel = (id) => REGIONS.find((r) => r.id === id)?.label ?? id;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) ?? {};
  } catch {
    return {};
  }
}

/**
 * "Module coverage" view: a table with VRCFT modules as columns and Unified Expressions as rows.
 * Rows and columns can be hidden; the importance slider hides (or dims) shapes used by fewer than
 * N of the visible modules. Emits 'open' (detail: shape name) when a shape name is clicked.
 */
export class CoverageView extends EventTarget {
  constructor(root) {
    super();
    this.root = root;
    const s = load();
    this.hiddenCols = new Set(s.hiddenCols ?? []);
    this.hiddenRows = new Set(s.hiddenRows ?? []);
    this.minUse = s.minUse ?? 0;
    this.dim = s.dim ?? false;
    this.rowSort = s.rowSort ?? 'enum';
    this.colSort = s.colSort ?? 'registry';
    this.region = 'all';
    this.query = '';
    this.modelShapes = null; // Set of names present in the inspector models, once loaded
    this.highlight = null;
    this._build();
    this.render();
  }

  _save() {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      hiddenCols: [...this.hiddenCols], hiddenRows: [...this.hiddenRows],
      minUse: this.minUse, dim: this.dim, rowSort: this.rowSort, colSort: this.colSort,
    }));
  }

  /** Names of the shapes in the loaded inspector models (marks rows that can be opened in 3D). */
  setModelShapes(names) {
    this.modelShapes = new Set(names);
    this.render();
  }

  /** Scroll to a shape row and flash it (clears filters that would hide it). */
  reveal(name) {
    if (!MODULE_EXPRESSIONS.includes(name)) return;
    this.hiddenRows.delete(name);
    if (this.region !== 'all' && regionOf(name) !== this.region) this.region = 'all';
    if (this.query && !name.toLowerCase().includes(this.query)) this.query = this.searchEl.value = '';
    this.minUse = Math.min(this.minUse, this._usage(name));
    this.highlight = name;
    this._save();
    this.render();
    const row = this.tbody.querySelector(`tr[data-name="${name}"]`);
    row?.scrollIntoView({ block: 'center' });
  }

  _visibleCols() {
    const cols = MODULES.filter((m) => !this.hiddenCols.has(m.id));
    if (this.colSort === 'count') cols.sort((a, b) => b.count - a.count);
    return cols;
  }

  _usage(name, cols = this._visibleCols()) {
    let n = 0;
    for (const m of cols) if (m.shapes.has(name)) n++;
    return n;
  }

  // ------------------------------------------------------------------ static chrome
  _build() {
    this.searchEl = el('input', { type: 'search', placeholder: 'Search blendshapes…', autocomplete: 'off', 'aria-label': 'Search blendshapes' });
    this.searchEl.addEventListener('input', () => {
      this.query = this.searchEl.value.trim().toLowerCase();
      this.render();
    });

    this.slider = el('input', { type: 'range', min: 0, step: 1, 'aria-label': 'Minimum number of modules using a blendshape' });
    this.slider.addEventListener('input', () => {
      this.minUse = +this.slider.value;
      this._save();
      this.render();
    });
    this.sliderLabel = el('span', { class: 'mono' });
    this.modeSeg = el('div', { class: 'seg small' }, [
      el('button', { text: 'Hide', dataset: { dim: '0' }, title: 'Hide shapes below the threshold' }),
      el('button', { text: 'Dim', dataset: { dim: '1' }, title: 'Keep shapes below the threshold, but fade them out' }),
    ]);
    this.modeSeg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      this.dim = b.dataset.dim === '1';
      this._save();
      this.render();
    });

    const select = (value, options, onChange, label) => {
      const s = el('select', { 'aria-label': label }, options.map(([v, t]) => el('option', { value: v, text: t })));
      s.value = value;
      s.addEventListener('change', () => onChange(s.value));
      return s;
    };
    const rowSort = select(this.rowSort, [['enum', 'Standard order'], ['usage', 'Most used first'], ['name', 'Name A–Z']],
      (v) => { this.rowSort = v; this._save(); this.render(); }, 'Sort blendshapes');
    const colSort = select(this.colSort, [['registry', 'Registry order'], ['count', 'Most shapes first']],
      (v) => { this.colSort = v; this._save(); this.render(); }, 'Sort modules');

    // Columns dropdown: one checkbox per module.
    this.colList = el('div', { class: 'menu-list cov-cols', hidden: true });
    const colBtn = el('button', { class: 'btn small', text: 'Modules ▾', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    const colMenu = el('div', { class: 'menu' }, [colBtn, this.colList]);
    const setOpen = (open) => {
      this.colList.hidden = !open;
      colBtn.setAttribute('aria-expanded', String(open));
    };
    colBtn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(this.colList.hidden); });
    document.addEventListener('click', (e) => { if (!colMenu.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    this.colList.addEventListener('change', (e) => {
      const id = e.target.dataset.id;
      if (!id) return;
      if (e.target.checked) this.hiddenCols.delete(id);
      else this.hiddenCols.add(id);
      this._changedCols();
    });
    this.colList.addEventListener('click', (e) => {
      const act = e.target.closest('button[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'all') this.hiddenCols.clear();
      if (act === 'face') for (const m of MODULES) (m.eyeOnly ? this.hiddenCols.add(m.id) : this.hiddenCols.delete(m.id));
      if (act === 'none') for (const m of MODULES) this.hiddenCols.add(m.id);
      this._changedCols();
    });

    this.chipsEl = el('div', { class: 'chips wrap' });
    this.hiddenBar = el('div', { class: 'cov-hidden' });
    this.metaEl = el('span', { class: 'muted' });
    this.thead = el('thead');
    this.tbody = el('tbody');
    this.table = el('table', { class: 'cov-table' }, [this.thead, this.tbody]);
    this.table.addEventListener('click', (e) => this._onTableClick(e));
    this.table.addEventListener('mouseover', (e) => this._hoverCol(e.target.closest('[data-col]')?.dataset.col ?? null));
    this.table.addEventListener('mouseleave', () => this._hoverCol(null));

    this.root.replaceChildren(
      el('div', { class: 'cov-toolbar' }, [
        el('div', { class: 'cov-title' }, [
          el('h2', { text: 'VRCFT module coverage' }),
          el('span', { class: 'muted', text: 'Which Unified Expressions each face tracking module actually sets.' }),
        ]),
        el('div', { class: 'cov-controls' }, [
          this.searchEl,
          el('div', { class: 'cov-importance', title: 'Show only blendshapes used by at least this many of the visible modules' }, [
            el('label', { text: 'Min. usage' }),
            this.slider,
            this.sliderLabel,
            this.modeSeg,
          ]),
          colMenu,
          rowSort,
          colSort,
        ]),
        this.chipsEl,
        this.hiddenBar,
      ]),
      el('div', { class: 'cov-scroll' }, [this.table]),
      el('div', { class: 'cov-foot' }, [
        this.metaEl,
        el('span', { class: 'cov-avoid-note' }, [
          el('span', { class: 'tag cov-avoid', text: "don't create" }),
          ` Better not to create ${[...NOT_RECOMMENDED].join(', ')}: no module can drive them properly.`,
        ]),
        el('span', { class: 'muted' }, [
          'EyeClosed* is not a Unified Expression: VRCFT sets it to 1 − eye openness (hover a cell to see the native values a module reads). EyeLook* follows the gaze direction and is not listed. Source: module releases from the ',
          MODULE_SOURCE ? el('a', { href: `https://${MODULE_SOURCE}`, target: '_blank', rel: 'noopener', text: MODULE_SOURCE }) : 'VRCFT registry',
          ', decompiled; only shapes the module code writes are counted.',
        ]),
      ]),
    );
  }

  _changedCols() {
    const max = MODULES.length - this.hiddenCols.size;
    this.minUse = Math.min(this.minUse, max);
    this._save();
    this.render();
  }

  _onTableClick(e) {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const { act, id, name } = b.dataset;
    if (act === 'hide-col') {
      this.hiddenCols.add(id);
      this._changedCols();
    } else if (act === 'hide-row') {
      this.hiddenRows.add(name);
      this._save();
      this.render();
    } else if (act === 'open') {
      this.dispatchEvent(new CustomEvent('open', { detail: name }));
    }
  }

  _hoverCol(id) {
    if (id === this._hover) return;
    for (const c of this.table.querySelectorAll('.col-hover')) c.classList.remove('col-hover');
    this._hover = id;
    if (id) for (const c of this.table.querySelectorAll(`[data-col="${id}"]`)) c.classList.add('col-hover');
  }

  // ------------------------------------------------------------------ table
  render() {
    const cols = this._visibleCols();
    const nCols = cols.length;
    this.slider.max = nCols;
    this.slider.value = this.minUse;
    this.slider.disabled = nCols === 0;
    this.sliderLabel.textContent = `≥ ${this.minUse} / ${nCols}`;
    for (const b of this.modeSeg.children) b.classList.toggle('active', (b.dataset.dim === '1') === this.dim);

    // Rows: search, region, manual hiding and the importance threshold.
    const usage = new Map(MODULE_EXPRESSIONS.map((n) => [n, this._usage(n, cols)]));
    const terms = this.query.split(/\s+/).filter(Boolean);
    const base = MODULE_EXPRESSIONS.filter((n) => !this.hiddenRows.has(n) && terms.every((t) => n.toLowerCase().includes(t)));
    const regionCounts = {};
    for (const n of base) regionCounts[regionOf(n)] = (regionCounts[regionOf(n)] ?? 0) + 1;
    if (this.region !== 'all' && !regionCounts[this.region]) this.region = 'all';
    let rows = base.filter((n) => this.region === 'all' || regionOf(n) === this.region);
    const below = (n) => usage.get(n) < this.minUse;
    if (!this.dim) rows = rows.filter((n) => !below(n));
    if (this.rowSort === 'usage') rows.sort((a, b) => usage.get(b) - usage.get(a) || MODULE_EXPRESSIONS.indexOf(a) - MODULE_EXPRESSIONS.indexOf(b));
    else if (this.rowSort === 'name') rows.sort((a, b) => a.localeCompare(b));

    this._renderChips(base.length, regionCounts);
    this._renderColMenu();
    this._renderHiddenBar();

    // Header: per module the number of shapes among the rows currently shown.
    this.thead.replaceChildren(el('tr', {}, [
      el('th', { class: 'cov-corner' }, [el('span', { text: 'Blendshape' })]),
      el('th', { class: 'cov-usage-h', title: 'Number of visible modules that set the blendshape' }, [el('span', { text: 'Used by' })]),
      ...cols.map((m) => {
        const shown = rows.reduce((k, n) => k + (m.shapes.has(n) ? 1 : 0), 0);
        return el('th', {
          class: `cov-col${m.eyeOnly ? ' eye-only' : ''}`,
          dataset: { col: m.id },
          title: `${m.name}\nVersion ${m.version ?? '—'}\n${m.count} Unified Expressions${m.shapes.size > m.count ? ' + eye closing' : ''}${m.eyeOnly ? ' · eye tracking only' : ''}`,
        }, [
          el('div', { class: 'cov-colhead' }, [
            el('span', { class: 'vname', text: m.short }),
            el('small', { class: 'mono', text: shown }),
            el('button', { class: 'icon cov-x', text: '×', title: `Hide ${m.short}`, 'aria-label': `Hide ${m.name}`, dataset: { act: 'hide-col', id: m.id } }),
          ]),
        ]);
      }),
    ]));

    this.tbody.replaceChildren(...rows.map((n) => {
      const used = usage.get(n);
      const p = nCols ? used / nCols : 0;
      const region = regionOf(n);
      const inModel = !this.modelShapes || this.modelShapes.has(n);
      const tr = el('tr', {
        class: `${below(n) ? 'below' : ''}${NOT_RECOMMENDED.has(n) ? ' avoid' : ''}${n === this.highlight ? ' flash' : ''}`,
        dataset: { name: n },
      }, [
        el('th', { class: 'cov-name' }, [el('div', { class: 'cov-in' }, [
          el('button', { class: 'icon cov-x', text: '×', title: `Hide ${n}`, 'aria-label': `Hide ${n}`, dataset: { act: 'hide-row', name: n } }),
          el('span', { class: `dot r-${region}` }),
          inModel
            ? el('button', { class: 'cov-open', text: n, title: `${n} · open in the 3D inspector`, dataset: { act: 'open', name: n } })
            : el('span', { class: 'cov-open missing', text: n, title: `${n} · not a shape of the inspector models (VRCFT legacy / combined shape)` }),
          isEyeClosedShape(n) ? el('span', { class: 'tag cov-src', text: '1 − openness', title: 'Not a Unified Expression: VRCFT sets it to 1 − eye openness. Hover a cell to see which native values the module uses.' }) : null,
          NOT_RECOMMENDED.has(n) ? el('span', { class: 'tag cov-avoid', text: "don't create", title: NOT_RECOMMENDED_TEXT }) : null,
        ])]),
        el('td', { class: 'cov-usage', title: `${used} of ${nCols} visible modules (${Math.round(p * 100)}%)` }, [el('div', { class: 'cov-in' }, [
          el('div', { class: 'cov-bar' }, [el('span', { style: { width: `${p * 100}%`, opacity: 0.35 + 0.65 * p } })]),
          el('span', { class: 'mono', text: used }),
        ])]),
        ...cols.map((m) => {
          const on = m.shapes.has(n);
          return el('td', {
            class: `cov-cell${on ? ' on' : ''}`,
            dataset: { col: m.id },
            title: isEyeClosedShape(n) && on
              ? `${n} · ${m.short} = 1 − openness, from:\n${sourceText(m, n)}`
              : `${n} · ${m.short}: ${on ? 'set by the module' : 'not set'}`,
          }, on ? [el('span', { class: `dot r-${region}` })] : []);
        }),
      ]);
      return tr;
    }));
    if (!rows.length) {
      this.tbody.append(el('tr', {}, [el('td', { class: 'cov-empty', colspan: nCols + 2, text: 'No blendshapes match the filters.' })]));
    }
    this.highlight = null;

    const hiddenByUse = this.dim ? 0 : base.filter((n) => (this.region === 'all' || regionOf(n) === this.region) && below(n)).length;
    this.metaEl.textContent = `${rows.length} of ${MODULE_EXPRESSIONS.length} blendshapes · ${nCols} of ${MODULES.length} modules`
      + (hiddenByUse ? ` · ${hiddenByUse} below the usage threshold` : '');
  }

  _renderChips(total, counts) {
    const chip = (id, label, n) => el('button', {
      class: `chip ${id === this.region ? 'active' : ''} ${id !== 'all' ? 'r-' + id : ''}`,
      disabled: n === 0,
      onclick: () => { this.region = id; this.render(); },
    }, [label, el('small', { text: n })]);
    this.chipsEl.replaceChildren(
      chip('all', 'All', total),
      ...REGIONS.filter((r) => counts[r.id] || r.id !== 'other').map((r) => chip(r.id, regionLabel(r.id), counts[r.id] ?? 0)),
    );
  }

  _renderColMenu() {
    this.colList.replaceChildren(
      el('div', { class: 'cov-cols-actions' }, [
        el('button', { class: 'btn small', text: 'All', dataset: { act: 'all' } }),
        el('button', { class: 'btn small', text: 'Face tracking only', title: 'Hide eye-only modules', dataset: { act: 'face' } }),
        el('button', { class: 'btn small', text: 'None', dataset: { act: 'none' } }),
      ]),
      ...MODULES.map((m) => el('label', { class: 'check', title: m.name }, [
        el('input', { type: 'checkbox', checked: !this.hiddenCols.has(m.id), dataset: { id: m.id } }),
        el('span', { class: 'cov-cols-name', text: m.short }),
        m.eyeOnly ? el('span', { class: 'tag', text: 'eyes' }) : null,
        el('small', { class: 'mono muted', text: m.count }),
      ])),
    );
  }

  _renderHiddenBar() {
    const cols = MODULES.filter((m) => this.hiddenCols.has(m.id));
    const rows = MODULE_EXPRESSIONS.filter((n) => this.hiddenRows.has(n));
    this.hiddenBar.hidden = !cols.length && !rows.length;
    const restore = (label, title, onclick) => el('button', { class: 'chip', title, onclick }, [label, el('small', { text: '↺' })]);
    this.hiddenBar.replaceChildren(...[
      cols.length ? el('span', { class: 'muted', text: `Hidden modules (${cols.length}):` }) : null,
      ...cols.map((m) => restore(m.short, `Show ${m.name}`, () => { this.hiddenCols.delete(m.id); this._changedCols(); })),
      cols.length > 1 ? el('button', { class: 'link', text: 'show all', onclick: () => { this.hiddenCols.clear(); this._changedCols(); } }) : null,
      rows.length ? el('span', { class: 'muted', text: `Hidden blendshapes (${rows.length}):` }) : null,
      ...rows.map((n) => restore(n, `Show ${n}`, () => { this.hiddenRows.delete(n); this._save(); this.render(); })),
      rows.length > 1 ? el('button', { class: 'link', text: 'show all', onclick: () => { this.hiddenRows.clear(); this._save(); this.render(); } }) : null,
    ].filter(Boolean));
  }
}
