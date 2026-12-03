// VRCFT tongue parameter mapping: 12 Unified Expressions tongue parameters, each a list of
// { target, weight } links into the source tongue blendshapes. Persisted in localStorage.

export const VRCFT_TONGUE_PARAMS = [
  'TongueOut', 'TongueUp', 'TongueDown', 'TongueRight', 'TongueLeft', 'TongueRoll',
  'TongueBendDown', 'TongueCurlUp', 'TongueSquish', 'TongueFlat', 'TongueTwistRight', 'TongueTwistLeft',
];

const LS_KEY = 'bsi.tongueMapping.v1';
export const MAPPING_FORMAT = 'vrcft-tongue-mapping';

// Old default for TongueRoll: mixing the two opposite twist shapes collapsed the tip into a spike.
const LEGACY_BROKEN = [
  ['TongueRoll', [
    { target: 'tongueRollLeft', weight: 0.5 },
    { target: 'tongueRollRight', weight: 0.5 },
    { target: 'tongueNarrow', weight: 0.5 },
  ]],
];

/** Accepts {parameters:[{name,links}]}, {mapping:{Name:[links]}} or {Name:[links]}. */
export function normalizeMapping(json) {
  if (!json || typeof json !== 'object') throw new Error('Mapping must be a JSON object.');
  let list;
  if (Array.isArray(json.parameters)) list = json.parameters;
  else {
    const obj = json.mapping && typeof json.mapping === 'object' ? json.mapping : json;
    list = Object.entries(obj)
      .filter(([k, v]) => Array.isArray(v) && VRCFT_TONGUE_PARAMS.some((p) => p.toLowerCase() === k.toLowerCase()))
      .map(([name, links]) => ({ name, links }));
  }
  const byName = new Map();
  for (const p of list) {
    if (!p || typeof p.name !== 'string') continue;
    const canonical = VRCFT_TONGUE_PARAMS.find((n) => n.toLowerCase() === p.name.toLowerCase());
    if (!canonical) continue;
    const links = (Array.isArray(p.links) ? p.links : [])
      .filter((l) => l && typeof l.target === 'string' && l.target.trim())
      .map((l) => ({ target: l.target.trim(), weight: Number.isFinite(+l.weight) ? +l.weight : 1 }));
    byName.set(canonical, links);
  }
  if (byName.size === 0) throw new Error('No VRCFT tongue parameters found in this JSON.');
  return VRCFT_TONGUE_PARAMS.map((name) => ({ name, links: byName.get(name) ?? [] }));
}

export class TongueMapping extends EventTarget {
  constructor(defaults) {
    super();
    this.defaults = normalizeMapping(defaults);
    this.params = this._load() ?? clone(this.defaults);
    this.values = Object.fromEntries(VRCFT_TONGUE_PARAMS.map((n) => [n, 0]));
    this.savedAt = null;
  }

  _load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? this._migrate(normalizeMapping(JSON.parse(raw))) : null;
    } catch {
      return null;
    }
  }

  /** Replace links that an older default shipped with and that are known to be broken. */
  _migrate(params) {
    const sig = (links) => JSON.stringify(links.map((l) => [l.target, l.weight]));
    for (const [name, bad] of LEGACY_BROKEN) {
      const p = params.find((x) => x.name === name);
      if (p && sig(p.links) === sig(bad)) p.links = clone(this.defaults.find((x) => x.name === name).links);
    }
    return params;
  }

  save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(this.toJSON()));
      this.savedAt = new Date();
    } catch (e) {
      console.warn('Could not save mapping', e);
    }
  }

  isDefault() {
    return JSON.stringify(this.params) === JSON.stringify(this.defaults);
  }

  _changed(kind) {
    if (kind === 'links') this.save();
    this.dispatchEvent(new CustomEvent('change', { detail: { kind } }));
  }

  get(name) {
    return this.params.find((p) => p.name === name);
  }

  setValue(name, v) {
    const val = Math.max(-1, Math.min(2, Number(v) || 0));
    if (this.values[name] === val) return;
    this.values[name] = val;
    this._changed('values');
  }

  setValues(obj) {
    for (const n of VRCFT_TONGUE_PARAMS) this.values[n] = obj[n] ?? 0;
    this._changed('values');
  }

  zeroValues() {
    this.setValues({});
  }

  addLink(name, target, weight = 1) {
    this.get(name)?.links.push({ target, weight });
    this._changed('links');
  }

  updateLink(name, i, patch) {
    const l = this.get(name)?.links[i];
    if (!l) return;
    Object.assign(l, patch);
    this._changed('links');
  }

  removeLink(name, i) {
    this.get(name)?.links.splice(i, 1);
    this._changed('links');
  }

  reset() {
    this.params = clone(this.defaults);
    this._changed('links');
  }

  import(json) {
    this.params = normalizeMapping(json);
    this._changed('links');
  }

  toJSON() {
    return {
      format: MAPPING_FORMAT,
      version: 1,
      parameters: clone(this.params),
    };
  }

  /** Per-target contributions for a rig (Float32Array aligned with rig.names). */
  compute(rig) {
    const out = new Float32Array(rig.names.length);
    for (const p of this.params) {
      const v = this.values[p.name];
      if (!v) continue;
      for (const l of p.links) {
        const i = rig.indexOf(l.target);
        if (i >= 0) out[i] += v * l.weight;
      }
    }
    return out;
  }

  /** Which parameters reference a given source target (for the info card). */
  usersOf(target) {
    const t = target.toLowerCase();
    const res = [];
    for (const p of this.params) {
      for (const l of p.links) if (l.target.toLowerCase() === t) res.push({ param: p.name, weight: l.weight });
    }
    return res;
  }
}

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
