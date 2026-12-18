// MorphRig: loads a GLB and evaluates its morph targets on the CPU.
//
// CPU evaluation (instead of three.js GPU morphing) gives us:
//  * a per-vertex displacement attribute (`disp`) for the heatmap / direction shaders,
//  * correct normals on deformed shapes (the GLBs have no normal targets), welded across UV seams,
//  * displacement vectors and statistics without reading back from the GPU.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { regionOf } from './data/anatomy.js';

const loader = new GLTFLoader();
const buffers = new Map(); // url -> Promise<ArrayBuffer>

/** Load a GLB. The file is downloaded once; every call parses a fresh scene (a MorphRig consumes it). */
export async function loadGltf(url) {
  if (!buffers.has(url)) {
    const p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
      return r.arrayBuffer();
    });
    buffers.set(url, p);
    p.catch(() => buffers.delete(url));
  }
  return loader.parseAsync(await buffers.get(url), new URL('.', url).href);
}

const MAX_VECTORS = 4000;

export class MorphRig {
  /**
   * @param {object} [opts]
   * @param {{id: string, order: string[], sources: Record<string, string[]>}} [opts.shapeSet]
   *   Rebuild the morph targets as another shape set: each shape of `order` becomes the sum of its
   *   `sources` (morph target names of the GLB); shapes without any source in a mesh are skipped.
   */
  constructor(entry, gltf, { shapeSet = null } = {}) {
    this.entry = entry;
    this.shapeSet = shapeSet?.id ?? 'source';
    this._set = shapeSet;
    this.sourceNames = []; // morph target names of the GLB itself
    this.sources = []; // per shape: names of the GLB targets it is built from
    this.id = entry.id;
    this.kind = entry.kind || 'generic';
    this.units = entry.units || 'units';
    this.root = gltf.scene;
    this.root.updateMatrixWorld(true);

    this.names = [];
    this._index = new Map();
    this._ci = new Map();
    this.parts = [];

    const meshes = [];
    this.root.traverse((o) => {
      if (o.isMesh && o.geometry?.attributes?.position) meshes.push(o);
    });
    for (const mesh of meshes) this.parts.push(this._buildPart(mesh));

    const n = this.names.length;
    this.regions = this.names.map(regionOf);
    this.manual = new Float32Array(n);
    this.effectiveWeights = new Float32Array(n);
    this.solo = -1;
    this.version = 0;
    this.dirty = true;
    this.maxDisp = 0;
    this.vectorOptions = { enabled: false, scale: 1, range: 1 };

    this._computeBounds();
    this._computeStats();
    this.viewRange = Math.max(this.radius * 0.08, 1e-4);
  }

  // ------------------------------------------------------------------ build
  _addName(name) {
    let gi = this._index.get(name);
    if (gi === undefined) {
      gi = this.names.length;
      this.names.push(name);
      this._index.set(name, gi);
      if (!this._ci.has(name.toLowerCase())) this._ci.set(name.toLowerCase(), gi);
    }
    return gi;
  }

  _buildPart(mesh) {
    const g = mesh.geometry;
    const src = g.attributes.position;
    const n = src.count;
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      base[3 * i] = src.getX(i);
      base[3 * i + 1] = src.getY(i);
      base[3 * i + 2] = src.getZ(i);
    }

    const inv = [];
    for (const [k, v] of Object.entries(mesh.morphTargetDictionary || {})) inv[v] = k;
    const morphs = g.morphAttributes.position || [];
    const relative = g.morphTargetsRelative;
    const raw = new Map(); // GLB target name -> dense deltas
    morphs.forEach((attr, k) => {
      const name = inv[k] ?? `${mesh.name || 'mesh'}_target_${k}`;
      const d = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        d[3 * i] = attr.getX(i);
        d[3 * i + 1] = attr.getY(i);
        d[3 * i + 2] = attr.getZ(i);
        if (!relative) { d[3 * i] -= base[3 * i]; d[3 * i + 1] -= base[3 * i + 1]; d[3 * i + 2] -= base[3 * i + 2]; }
      }
      raw.set(name, d);
      if (!this.sourceNames.includes(name)) this.sourceNames.push(name);
    });

    // Shapes of this rig: the GLB targets as they are, or the shape set built from them.
    const shapes = [];
    if (!this._set) {
      for (const [name, d] of raw) shapes.push({ name, d, from: [name] });
    } else {
      for (const name of this._set.order) {
        const from = (this._set.sources[name] ?? []).filter((src) => raw.has(src));
        if (!from.length) continue;
        const d = new Float32Array(n * 3);
        for (const src of from) {
          const s = raw.get(src);
          for (let j = 0; j < d.length; j++) d[j] += s[j];
        }
        shapes.push({ name, d, from });
      }
    }
    const targets = shapes.map(({ name, d, from }) => {
      const gi = this._addName(name);
      this.sources[gi] = [...new Set([...(this.sources[gi] ?? []), ...from])];
      const idx = [];
      const vals = [];
      for (let i = 0; i < n; i++) {
        const x = d[3 * i], y = d[3 * i + 1], z = d[3 * i + 2];
        if (x !== 0 || y !== 0 || z !== 0) { idx.push(i); vals.push(x, y, z); }
      }
      return { gi, idx: Uint32Array.from(idx), d: Float32Array.from(vals) };
    });

    // Disable GPU morphing — we write final positions ourselves.
    g.morphAttributes = {};
    g.morphTargetsRelative = false;
    mesh.morphTargetInfluences = undefined;
    mesh.morphTargetDictionary = undefined;
    mesh.frustumCulled = false;

    const tris = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
    if (!g.index) g.setIndex(new THREE.BufferAttribute(tris, 1));

    const dyn = (arr) => new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage);
    const posAttr = dyn(base.slice());
    const nrmAttr = dyn(new Float32Array(n * 3));
    const dispAttr = dyn(new Float32Array(n * 3));
    g.setAttribute('position', posAttr);
    g.setAttribute('normal', nrmAttr);
    g.setAttribute('disp', dispAttr);

    // Weld vertices split by UV seams: same rest position AND same deltas -> same normal group.
    const sig = new Float64Array(n);
    for (const t of targets) {
      const f = t.gi + 1;
      for (let k = 0; k < t.idx.length; k++) {
        sig[t.idx[k]] += (t.d[3 * k] * 1.31 + t.d[3 * k + 1] * 2.77 + t.d[3 * k + 2] * 4.13) * f;
      }
    }
    const canon = new Uint32Array(n);
    const reps = [];
    const map = new Map();
    for (let i = 0; i < n; i++) {
      const key = `${Math.round(base[3 * i] * 1e5)},${Math.round(base[3 * i + 1] * 1e5)},${Math.round(base[3 * i + 2] * 1e5)},${Math.round(sig[i] * 1e4)}`;
      let c = map.get(key);
      if (c === undefined) { c = reps.length; map.set(key, c); reps.push(i); }
      canon[i] = c;
    }

    const part = {
      mesh, geometry: g, n, base, targets, tris, canon,
      modelMatrix: mesh.matrixWorld.clone(), // mesh -> model space (root has no parent yet)
      acc: new Float32Array(reps.length * 3),
      posAttr, nrmAttr, dispAttr,
    };
    computeNormals(part, base, nrmAttr.array);
    const neutralNormals = nrmAttr.array.slice();

    // Overlays: wireframe (shares geometry), neutral ghost, displacement vectors.
    part.wire = new THREE.Mesh(g);
    part.wire.visible = false;
    part.wire.frustumCulled = false;
    part.wire.renderOrder = 2;
    mesh.add(part.wire);

    // Ghost is inset by 0.1% of the part size along its normals, so tiny decomposition noise
    // does not z-fight; it only shows where the surface really moved inward.
    const bb = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(base, 3));
    const inset = bb.getSize(new THREE.Vector3()).length() * 0.001;
    const ghostPos = base.slice();
    for (let j = 0; j < ghostPos.length; j++) ghostPos[j] -= neutralNormals[j] * inset;
    const gg = new THREE.BufferGeometry();
    gg.setIndex(new THREE.BufferAttribute(tris, 1));
    gg.setAttribute('position', new THREE.BufferAttribute(ghostPos, 3));
    gg.setAttribute('normal', new THREE.BufferAttribute(neutralNormals, 3));
    part.ghost = new THREE.Mesh(gg);
    part.ghost.visible = false;
    part.ghost.frustumCulled = false;
    part.ghost.renderOrder = 3;
    mesh.add(part.ghost);

    const stride = Math.max(1, Math.ceil(reps.length / MAX_VECTORS));
    part.vecSamples = Uint32Array.from(reps.filter((_, k) => k % stride === 0));
    const vg = new THREE.BufferGeometry();
    vg.setAttribute('position', dyn(new Float32Array(part.vecSamples.length * 6)));
    vg.setAttribute('color', dyn(new Float32Array(part.vecSamples.length * 6)));
    vg.setDrawRange(0, 0);
    part.vectors = new THREE.LineSegments(vg);
    part.vectors.visible = false;
    part.vectors.frustumCulled = false;
    part.vectors.renderOrder = 4;
    mesh.add(part.vectors);
    return part;
  }

  _computeBounds() {
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const p of this.parts) {
      const m = p.modelMatrix;
      for (let i = 0; i < p.n; i++) {
        v.fromArray(p.base, 3 * i).applyMatrix4(m);
        box.expandByPoint(v);
      }
    }
    if (box.isEmpty()) box.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    this.bounds = box;
    this.center = box.getCenter(new THREE.Vector3());
    this.radius = box.getBoundingSphere(new THREE.Sphere()).radius || 1;
    this.vertexCount = this.parts.reduce((s, p) => s + p.n, 0);
    this.triangleCount = this.parts.reduce((s, p) => s + p.tris.length / 3, 0);
  }

  _computeStats() {
    const eps = this.radius * 1e-5;
    const stats = this.names.map(() => ({ maxDisp: 0, count: 0, centroid: new THREE.Vector3(), spread: 0, wsum: 0 }));
    const v = new THREE.Vector3();
    for (const p of this.parts) {
      const m = p.modelMatrix;
      for (const t of p.targets) {
        const s = stats[t.gi];
        for (let k = 0; k < t.idx.length; k++) {
          const len = Math.hypot(t.d[3 * k], t.d[3 * k + 1], t.d[3 * k + 2]);
          if (len > s.maxDisp) s.maxDisp = len;
          if (len > eps) {
            s.count++;
            v.fromArray(p.base, 3 * t.idx[k]).applyMatrix4(m);
            s.centroid.addScaledVector(v, len);
            s.wsum += len;
          }
        }
      }
    }
    for (const s of stats) if (s.wsum > 0) s.centroid.multiplyScalar(1 / s.wsum);
    // Spread: weighted RMS distance from centroid, used for "Focus".
    for (const p of this.parts) {
      const m = p.modelMatrix;
      for (const t of p.targets) {
        const s = stats[t.gi];
        if (!s.wsum) continue;
        for (let k = 0; k < t.idx.length; k++) {
          const len = Math.hypot(t.d[3 * k], t.d[3 * k + 1], t.d[3 * k + 2]);
          v.fromArray(p.base, 3 * t.idx[k]).applyMatrix4(m);
          s.spread += v.distanceToSquared(s.centroid) * len;
        }
      }
    }
    for (const s of stats) s.spread = s.wsum ? Math.sqrt(s.spread / s.wsum) : this.radius;
    this.stats = stats;

    // Mouth anchor: centroid of lip deformation, else jaw, else tongue, else bbox center.
    const anchorOf = (region) => {
      const c = new THREE.Vector3();
      let w = 0;
      stats.forEach((s, i) => {
        if (this.regions[i] === region && s.wsum && this.names[i] !== 'MouthClosed') {
          c.addScaledVector(s.centroid, s.wsum);
          w += s.wsum;
        }
      });
      return w ? c.multiplyScalar(1 / w) : null;
    };
    const cfg = this.entry.mouthTarget;
    this.mouthAnchor = Array.isArray(cfg)
      ? new THREE.Vector3().fromArray(cfg)
      : anchorOf('lips') ?? anchorOf('jaw') ?? anchorOf('tongue') ?? this.center.clone();
  }

  // ------------------------------------------------------------------ weights
  indexOf(name) {
    const i = this._index.get(name);
    if (i !== undefined) return i;
    return this._ci.get(String(name).toLowerCase()) ?? -1;
  }

  /**
   * `approx` groups of the model entry that shape `i` is built from, each with `used` = its GLB targets
   * in that group. Empty for an exact shape.
   */
  approxGroups(i) {
    const sources = this.sources[i] ?? [this.names[i]];
    return (this.entry.approx ?? [])
      .map((group) => ({ ...group, used: sources.filter((src) => group.shapes.includes(src)) }))
      .filter((group) => group.used.length);
  }

  /** Index of the shape built from the GLB target `name` (itself, or the shape-set shape containing it). */
  indexOfSource(name) {
    const i = this.indexOf(name);
    if (i >= 0) return i;
    return this.sources.findIndex((from) => from?.includes(name));
  }

  effective(i) {
    const v = this.manual[i];
    if (this.solo < 0) return v;
    if (i !== this.solo) return 0;
    return v !== 0 ? v : 1;
  }

  touch() {
    this.dirty = true;
    this.version++;
  }

  setManual(i, v) {
    if (i < 0 || i >= this.manual.length) return;
    const val = Number.isFinite(v) ? v : 0;
    if (this.manual[i] === val) return;
    this.manual[i] = val;
    this.touch();
  }

  setSolo(i) {
    const s = this.solo === i ? -1 : i;
    if (s === this.solo) return;
    this.solo = s;
    this.touch();
  }

  resetAll() {
    this.manual.fill(0);
    this.solo = -1;
    this.touch();
  }

  activeCount() {
    let c = 0;
    for (let i = 0; i < this.names.length; i++) if (this.effective(i) !== 0) c++;
    return c;
  }

  // ------------------------------------------------------------------ evaluate
  apply() {
    const w = this.effectiveWeights;
    for (let i = 0; i < w.length; i++) w[i] = this.effective(i);
    let max2 = 0;
    for (const p of this.parts) {
      const disp = p.dispAttr.array;
      disp.fill(0);
      for (const t of p.targets) {
        const wi = w[t.gi];
        if (wi === 0) continue;
        const idx = t.idx, d = t.d;
        for (let k = 0; k < idx.length; k++) {
          const j = idx[k] * 3, q = 3 * k;
          disp[j] += wi * d[q];
          disp[j + 1] += wi * d[q + 1];
          disp[j + 2] += wi * d[q + 2];
        }
      }
      const pos = p.posAttr.array, base = p.base;
      for (let j = 0; j < pos.length; j += 3) {
        const x = disp[j], y = disp[j + 1], z = disp[j + 2];
        pos[j] = base[j] + x;
        pos[j + 1] = base[j + 1] + y;
        pos[j + 2] = base[j + 2] + z;
        const l2 = x * x + y * y + z * z;
        if (l2 > max2) max2 = l2;
      }
      computeNormals(p, pos, p.nrmAttr.array);
      p.posAttr.needsUpdate = true;
      p.nrmAttr.needsUpdate = true;
      p.dispAttr.needsUpdate = true;
      this._updateVectors(p);
    }
    this.maxDisp = Math.sqrt(max2);
    this.dirty = false;
  }

  /** Bounding sphere of the current (deformed) shape in model space. */
  currentSphere() {
    if (this.dirty) this.apply();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const p of this.parts) {
      const pos = p.posAttr.array, m = p.modelMatrix;
      for (let j = 0; j < pos.length; j += 3) box.expandByPoint(v.set(pos[j], pos[j + 1], pos[j + 2]).applyMatrix4(m));
    }
    return box.getBoundingSphere(new THREE.Sphere());
  }

  setVectorOptions(opts) {
    Object.assign(this.vectorOptions, opts);
    for (const p of this.parts) p.vectors.visible = this.vectorOptions.enabled;
    this.dirty = true;
  }

  _updateVectors(p) {
    const o = this.vectorOptions;
    if (!o.enabled) return;
    const pos = p.vectors.geometry.attributes.position;
    const col = p.vectors.geometry.attributes.color;
    const P = pos.array, C = col.array, base = p.base, disp = p.dispAttr.array;
    const range = Math.max(o.range, 1e-9);
    const thr = range * 0.03;
    const thr2 = thr * thr;
    let c = 0;
    for (const i of p.vecSamples) {
      const j = 3 * i;
      const dx = disp[j], dy = disp[j + 1], dz = disp[j + 2];
      if (dx * dx + dy * dy + dz * dz <= thr2) continue;
      const q = 6 * c;
      P[q] = base[j]; P[q + 1] = base[j + 1]; P[q + 2] = base[j + 2];
      P[q + 3] = base[j] + dx * o.scale; P[q + 4] = base[j + 1] + dy * o.scale; P[q + 5] = base[j + 2] + dz * o.scale;
      const r = 0.5 + 0.5 * clamp(dx / range), g = 0.5 + 0.5 * clamp(dy / range), b = 0.5 + 0.5 * clamp(dz / range);
      C[q] = r * 0.55; C[q + 1] = g * 0.55; C[q + 2] = b * 0.55; // dim tail
      C[q + 3] = r; C[q + 4] = g; C[q + 5] = b;
      c++;
    }
    p.vectors.geometry.setDrawRange(0, c * 2);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}

function clamp(x) {
  return x < -1 ? -1 : x > 1 ? 1 : x;
}

function computeNormals(p, pos, out) {
  const acc = p.acc, tris = p.tris, canon = p.canon;
  acc.fill(0);
  for (let t = 0; t < tris.length; t += 3) {
    const ia = tris[t], ib = tris[t + 1], ic = tris[t + 2];
    const a = ia * 3, b = ib * 3, c = ic * 3;
    const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
    const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    let k = canon[ia] * 3; acc[k] += nx; acc[k + 1] += ny; acc[k + 2] += nz;
    k = canon[ib] * 3; acc[k] += nx; acc[k + 1] += ny; acc[k + 2] += nz;
    k = canon[ic] * 3; acc[k] += nx; acc[k + 1] += ny; acc[k + 2] += nz;
  }
  for (let i = 0; i < p.n; i++) {
    const k = canon[i] * 3, j = 3 * i;
    const x = acc[k], y = acc[k + 1], z = acc[k + 2];
    const l = Math.hypot(x, y, z);
    if (l > 0) { out[j] = x / l; out[j + 1] = y / l; out[j + 2] = z / l; }
    else { out[j] = 0; out[j + 1] = 0; out[j + 2] = 1; }
  }
}
