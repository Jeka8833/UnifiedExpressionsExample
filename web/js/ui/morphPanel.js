import { el, fmt } from './dom.js';
import { REGIONS } from '../data/anatomy.js';
import { MODULES, isGazeShape, modulesUsing } from '../data/modules.js';

const APPROX_TITLE = 'Approximate shape: transferred from another head model, may contain errors and is not guaranteed to be anatomically correct';

/** Small "used by N modules" badge next to a shape name (nothing for non-standard shapes). */
function usageBadge(name) {
  if (isGazeShape(name)) {
    return el('small', { class: 'uses eye', text: 'eye', title: 'Driven by the gaze direction, not by module expressions' });
  }
  const n = modulesUsing(name).length;
  if (!n) return null;
  return el('small', { class: 'uses', text: n, title: `Set by ${n} of ${MODULES.length} VRCFT modules`, style: `--usage:${(n / MODULES.length).toFixed(3)}` });
}

// Blendshape list: search, region chips, per-row weight slider / solo / reset, selection.
export class MorphPanel extends EventTarget {
  constructor({ list, search, chips, meta, activeOnly }) {
    super();
    this.listEl = list;
    this.searchEl = search;
    this.chipsEl = chips;
    this.metaEl = meta;
    this.activeOnlyEl = activeOnly;
    this.rig = null;
    this.rows = [];
    this.region = 'all';
    this.selected = -1;
    this._version = -1;

    search.addEventListener('input', () => this.applyFilter());
    activeOnly.addEventListener('change', () => this.applyFilter());
    list.addEventListener('input', (e) => this._onInput(e));
    list.addEventListener('click', (e) => this._onClick(e));
    list.addEventListener('dblclick', (e) => {
      const row = e.target.closest('.morph-row');
      if (row && e.target.matches('input[type=range]')) this.rig.setManual(+row.dataset.i, 0);
    });
  }

  setRig(rig) {
    this.rig = rig;
    this.selected = -1;
    this._build();
    this.select(rig.names.length ? 0 : -1);
  }

  _build() {
    const rig = this.rig;
    this.rows = rig.names.map((name, i) => {
      const range = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': `${name} weight` });
      const num = el('input', { type: 'number', min: -1, max: 2, step: 0.05, value: 0, class: 'num', 'aria-label': `${name} value` });
      const eff = el('div', { class: 'eff' }, [el('span')]);
      const row = el('div', { class: 'morph-row', dataset: { i, region: rig.regions[i] } }, [
        el('span', { class: `dot r-${rig.regions[i]}` }),
        el('button', { class: 'name', title: name, dataset: { act: 'select' } }, [
          el('span', { class: 'nm', text: name }),
          rig.isApprox(i) ? el('small', { class: 'approx', text: '≈', title: APPROX_TITLE, 'aria-label': 'approximate shape' }) : null,
          usageBadge(name),
        ]),
        range,
        num,
        el('button', { class: 'icon solo', title: 'Solo: show only this shape', text: 'S', dataset: { act: 'solo' } }),
        el('button', { class: 'icon zero', title: 'Reset to 0', text: '⟲', dataset: { act: 'zero' } }),
        eff,
      ]);
      return { row, range, num, eff: eff.firstChild, name: name.toLowerCase() };
    });
    this.listEl.replaceChildren(...this.rows.map((r) => r.row));
    this._buildChips();
    this.applyFilter();
    this._version = -1;
    this.sync();
  }

  _buildChips() {
    const counts = {};
    for (const r of this.rig.regions) counts[r] = (counts[r] ?? 0) + 1;
    if (this.region !== 'all' && !counts[this.region]) this.region = 'all';
    const chip = (id, label, n) =>
      el('button', {
        class: `chip ${id === this.region ? 'active' : ''} ${id !== 'all' ? 'r-' + id : ''}`,
        disabled: n === 0,
        dataset: { region: id },
        onclick: () => {
          this.region = id;
          [...this.chipsEl.children].forEach((c) => c.classList.toggle('active', c.dataset.region === id));
          this.applyFilter();
        },
      }, [label, el('small', { text: n })]);
    this.chipsEl.replaceChildren(
      chip('all', 'All', this.rig.names.length),
      ...REGIONS.filter((r) => r.id !== 'other' || counts.other).map((r) => chip(r.id, r.label, counts[r.id] ?? 0)),
    );
  }

  applyFilter() {
    if (!this.rig) return;
    const q = this.searchEl.value.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    const activeOnly = this.activeOnlyEl.checked;
    let shown = 0;
    this.rows.forEach((r, i) => {
      const ok =
        (this.region === 'all' || this.rig.regions[i] === this.region) &&
        terms.every((t) => r.name.includes(t)) &&
        (!activeOnly || this.rig.effective(i) !== 0);
      r.row.hidden = !ok;
      if (ok) shown++;
    });
    this.metaEl.textContent = `${shown} of ${this.rows.length} shapes · ${this.rig.activeCount()} active`;
  }

  _onInput(e) {
    const row = e.target.closest('.morph-row');
    if (!row) return;
    const i = +row.dataset.i;
    const v = parseFloat(e.target.value);
    this.rig.setManual(i, Number.isFinite(v) ? Math.max(-1, Math.min(2, v)) : 0);
    if (this.selected !== i) this.select(i);
  }

  _onClick(e) {
    const btn = e.target.closest('button[data-act]');
    const row = e.target.closest('.morph-row');
    if (!row) return;
    const i = +row.dataset.i;
    const act = btn?.dataset.act;
    if (act === 'solo') this.rig.setSolo(i);
    else if (act === 'zero') this.rig.setManual(i, 0);
    if (act === 'select' || act === 'solo' || act === 'zero') this.select(i);
  }

  select(i) {
    if (this.selected >= 0) this.rows[this.selected]?.row.classList.remove('selected');
    this.selected = i;
    if (i >= 0) this.rows[i].row.classList.add('selected');
    this.dispatchEvent(new CustomEvent('select', { detail: i }));
  }

  /** Select a shape and make sure its row is visible (clears filters that hide it). */
  reveal(i) {
    const r = this.rows[i];
    if (!r) return;
    if (r.row.hidden) {
      this.searchEl.value = '';
      this.activeOnlyEl.checked = false;
      if (this.region !== 'all' && this.rig.regions[i] !== this.region) {
        this.region = 'all';
        [...this.chipsEl.children].forEach((c) => c.classList.toggle('active', c.dataset.region === 'all'));
      }
      this.applyFilter();
    }
    this.select(i);
    r.row.scrollIntoView({ block: 'center' });
  }

  selectRelative(delta) {
    const visible = this.rows.map((r, i) => (r.row.hidden ? -1 : i)).filter((i) => i >= 0);
    if (!visible.length) return;
    const k = visible.indexOf(this.selected);
    const next = visible[(k + delta + visible.length) % visible.length] ?? visible[0];
    this.select(next);
    this.rows[next].row.scrollIntoView({ block: 'nearest' });
  }

  /** Reflect rig weights into the UI (cheap; only when rig.version changed). */
  sync(force = false) {
    const rig = this.rig;
    if (!rig || (!force && rig.version === this._version)) return;
    this._version = rig.version;
    const active = document.activeElement;
    this.rows.forEach((r, i) => {
      const m = rig.manual[i];
      const eff = rig.effective(i);
      if (active !== r.range && +r.range.value !== m) r.range.value = m;
      if (active !== r.num && +r.num.value !== m) r.num.value = fmt(m);
      r.row.classList.toggle('active', eff !== 0);
      r.row.classList.toggle('soloed', rig.solo === i);
      r.row.classList.toggle('muted', rig.solo >= 0 && rig.solo !== i);
      r.eff.style.width = `${Math.min(100, Math.abs(eff) * 100)}%`;
    });
    if (this.activeOnlyEl.checked) this.applyFilter();
    else this.metaEl.textContent = this.metaEl.textContent.replace(/· \d+ active/, `· ${rig.activeCount()} active`);
  }
}
