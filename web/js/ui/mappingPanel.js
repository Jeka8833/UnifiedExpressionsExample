import { el, fmt } from './dom.js';
import { anatomyOf } from '../data/anatomy.js';

// Editor for the 12 VRCFT tongue parameters -> source blendshape links.
export class MappingPanel extends EventTarget {
  constructor(root, mapping) {
    super();
    this.root = root;
    this.mapping = mapping;
    this.rig = null; // tongue rig used for target names / missing detection
    this.activeKind = null;
    this._internal = false;
    this.cards = new Map();
    this.open = new Set(['TongueOut']);

    mapping.addEventListener('change', (e) => {
      if (e.detail.kind === 'links' && !this._internal) this.render();
      else this.syncValues();
      this._updateStatus();
      this._renderResult();
    });
  }

  setContext({ rig, activeKind }) {
    this.rig = rig;
    this.activeKind = activeKind;
    this.render();
  }

  _targets() {
    const names = new Set(this.rig ? this.rig.names : []);
    for (const p of this.mapping.defaults) for (const l of p.links) names.add(l.target);
    for (const p of this.mapping.params) for (const l of p.links) names.add(l.target);
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  _exists(target) {
    return !this.rig || this.rig.indexOf(target) >= 0;
  }

  render() {
    const m = this.mapping;
    const targets = this._targets();
    this.cards.clear();

    const cards = m.params.map((p) => {
      const value = m.values[p.name] ?? 0;
      const range = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value, 'aria-label': `${p.name} value` });
      const num = el('input', { type: 'number', class: 'num', min: -1, max: 2, step: 0.05, value: fmt(value) });
      const set = (v) => m.setValue(p.name, v);
      range.addEventListener('input', () => set(+range.value));
      num.addEventListener('input', () => Number.isFinite(parseFloat(num.value)) && set(parseFloat(num.value)));
      range.addEventListener('dblclick', () => set(0));

      const links = p.links.map((l, i) => {
        const select = el(
          'select',
          { 'aria-label': 'Target blendshape' },
          [...new Set([...targets, l.target])].map((t) =>
            el('option', { value: t, selected: t === l.target, text: this._exists(t) ? t : `${t} (missing)` }),
          ),
        );
        select.addEventListener('change', () => this._edit(() => m.updateLink(p.name, i, { target: select.value }), true));
        const w = el('input', { type: 'number', class: 'num w', step: 0.05, min: -2, max: 2, value: l.weight, 'aria-label': 'Weight' });
        w.addEventListener('input', () => {
          const v = parseFloat(w.value);
          if (Number.isFinite(v)) this._edit(() => m.updateLink(p.name, i, { weight: v }));
        });
        return el('div', { class: `link-row ${this._exists(l.target) ? '' : 'missing'}` }, [
          select,
          el('span', { class: 'times', text: '×' }),
          w,
          el('button', { class: 'icon', title: 'Remove link', text: '✕', onclick: () => m.removeLink(p.name, i) }),
        ]);
      });

      const add = el('button', {
        class: 'btn small ghost',
        text: '+ Link',
        onclick: () => {
          const used = new Set(p.links.map((l) => l.target));
          const next = targets.find((t) => !used.has(t) && this._exists(t)) ?? targets[0] ?? 'tongueStretch';
          this.open.add(p.name);
          m.addLink(p.name, next, 1);
        },
      });

      const summary = p.links.length
        ? p.links.map((l) => `${l.target} ×${fmt(l.weight)}`).join(' + ')
        : 'no links';
      const details = el('details', { open: this.open.has(p.name) }, [
        el('summary', {}, [el('span', { class: 'summary-text', text: summary })]),
        el('div', { class: 'links' }, [...links, add]),
      ]);
      details.addEventListener('toggle', () => (details.open ? this.open.add(p.name) : this.open.delete(p.name)));

      const card = el('div', { class: 'param-card' }, [
        el('div', { class: 'param-head' }, [
          el('span', { class: 'pname', text: p.name, title: anatomyOf(p.name).desc ?? '' }),
          range,
          num,
          el('button', {
            class: 'icon solo',
            title: 'Solo: set this parameter to 1 and others to 0',
            text: 'S',
            onclick: () => m.setValues({ [p.name]: 1 }),
          }),
        ]),
        el('div', { class: 'param-desc', text: anatomyOf(p.name).desc ?? '' }),
        details,
      ]);
      this.cards.set(p.name, { range, num, card });
      return card;
    });

    this.statusEl = el('div', { class: 'map-status' });
    this.resultEl = el('div', { class: 'map-result' });
    this.root.replaceChildren(
      el('div', { class: 'map-toolbar' }, [
        el('button', { class: 'btn small', text: 'Zero values', onclick: () => m.zeroValues() }),
        el('button', { class: 'btn small', text: 'Reset mapping', onclick: () => this.dispatchEvent(new Event('reset')) }),
        el('button', { class: 'btn small', text: 'Import…', onclick: () => this.dispatchEvent(new Event('import')) }),
        el('button', { class: 'btn small', text: 'Export', onclick: () => this.dispatchEvent(new Event('export')) }),
      ]),
      this.statusEl,
      ...cards,
      this.resultEl,
    );
    this.syncValues();
    this._updateStatus();
    this._renderResult();
  }

  _edit(fn, rerender = false) {
    this._internal = !rerender;
    try { fn(); } finally { this._internal = false; }
    if (!rerender) {
      this._updateSummaries();
    }
  }

  _updateSummaries() {
    for (const p of this.mapping.params) {
      const c = this.cards.get(p.name);
      const s = c?.card.querySelector('.summary-text');
      if (s) s.textContent = p.links.length ? p.links.map((l) => `${l.target} ×${fmt(l.weight)}`).join(' + ') : 'no links';
    }
  }

  syncValues() {
    const active = document.activeElement;
    for (const [name, c] of this.cards) {
      const v = this.mapping.values[name] ?? 0;
      if (active !== c.range) c.range.value = v;
      if (active !== c.num) c.num.value = fmt(v);
      c.card.classList.toggle('active', v !== 0);
    }
  }

  _updateStatus() {
    if (!this.statusEl) return;
    const missing = new Set();
    for (const p of this.mapping.params) for (const l of p.links) if (!this._exists(l.target)) missing.add(l.target);
    const parts = [
      this.mapping.isDefault() ? 'Default mapping' : 'Custom mapping',
      this.mapping.savedAt ? `saved ${this.mapping.savedAt.toLocaleTimeString()}` : 'auto-saved in this browser',
    ];
    this.statusEl.replaceChildren(
      el('span', { text: parts.join(' · ') }),
      missing.size ? el('span', { class: 'warn', text: ` · missing targets: ${[...missing].join(', ')}` }) : '',
    );
  }

  _renderResult() {
    if (!this.resultEl) return;
    if (!this.rig) {
      this.resultEl.replaceChildren(el('div', { class: 'muted', text: 'Load the tongue model to preview the result.' }));
      return;
    }
    const w = this.mapping.compute(this.rig);
    const chips = [];
    w.forEach((v, i) => v !== 0 && chips.push(el('span', { class: 'chip static', text: `${this.rig.names[i]} ${fmt(v)}` })));
    this.resultEl.replaceChildren(
      el('div', { class: 'section-label', text: 'Resulting source weights' }),
      chips.length ? el('div', { class: 'chips wrap' }, chips) : el('div', { class: 'muted', text: 'All parameters are 0.' }),
    );
  }
}
