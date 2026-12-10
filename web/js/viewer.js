import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaterials } from './materials.js';

const DEG = Math.PI / 180;
export const VIEWS = {
  front: { label: 'Front', dir: [0, 0, 1], key: '1' },
  threeQuarter: { label: '3/4', dir: [Math.sin(38 * DEG), 0.12, Math.cos(38 * DEG)], key: '2' },
  side: { label: 'Side', dir: [1, 0.02, 0], key: '3' },
  mouth: { label: 'Mouth', dir: [0.12, -0.1, 1], key: '4' },
};

const XRAY_OPACITY = 0.38;

export class Viewer extends EventTarget {
  constructor(container, canvas) {
    super();
    this.container = container;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10000);
    this.scene.add(this.camera);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.autoRotateSpeed = 1.2;
    this.controls.addEventListener('start', () => { this._tween = null; });

    // Lights: hemisphere + key light that follows the camera + fixed rim.
    this.scene.add(new THREE.HemisphereLight(0xe6ecff, 0x2b2622, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(0.6, 0.8, 1.2);
    this.camera.add(key);
    const rim = new THREE.DirectionalLight(0x9db8ff, 0.9);
    rim.position.set(-1, 0.6, -1.4);
    this.scene.add(rim);

    this.pivot = new THREE.Group(); // head rotation (tracking)
    this.offset = new THREE.Group(); // recenters the model at the origin
    this.pivot.add(this.offset);
    this.scene.add(this.pivot);
    this.guides = new THREE.Group();
    this.guides.visible = false;
    this.scene.add(this.guides);

    this.materials = createMaterials();
    this.settings = {
      mode: 'clay', range: 1, axis: 'all',
      wire: false, ghost: false, axes: false, xray: false, vectors: false, autoRotate: false,
    };
    this.rig = null;
    this.radius = 1;
    this.center = new THREE.Vector3();
    this.mouth = new THREE.Vector3();
    this._tween = null;
    this.frameCallbacks = new Set();

    new ResizeObserver(() => this._resize()).observe(container);
    this._resize();
    this.renderer.setAnimationLoop((t) => this._tick(t));
  }

  // ------------------------------------------------------------------ model
  /** Show a rig. keepView: keep the camera (same model, other shape set). */
  setRig(rig, { keepView = false } = {}) {
    if (this.rig) this.offset.remove(this.rig.root);
    this.rig = rig;
    this.offset.add(rig.root);
    this.center.copy(rig.center);
    this.offset.position.copy(rig.center).negate();
    this.radius = rig.radius;
    this.mouth.copy(rig.mouthAnchor).sub(rig.center);
    this.camera.near = this.radius / 200;
    this.camera.far = this.radius * 200;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = this.radius * 0.05;
    this.controls.maxDistance = this.radius * 30;
    this._buildGuides();
    this.settings.range = rig.viewRange;
    this._applyAll();
    rig.dirty = true;
    if (!keepView) this.setView('front', false);
  }

  update(partial) {
    Object.assign(this.settings, partial);
    if (this.rig && 'range' in partial) this.rig.viewRange = this.settings.range;
    this._applyAll();
  }

  isXrayAllowed() {
    return this.rig?.kind === 'face';
  }

  _applyAll() {
    const s = this.settings;
    const M = this.materials;
    const xray = s.xray && this.isXrayAllowed();

    const a = M.analysis.uniforms;
    a.uRange.value = s.range;
    a.uMode.value = s.mode === 'heat' ? 0 : { all: 1, x: 2, y: 3, z: 4 }[s.axis] ?? 1;

    for (const m of new Set(Object.values(M.modes))) {
      if (m.transparent !== xray) { m.transparent = xray; m.needsUpdate = true; }
      m.opacity = xray ? XRAY_OPACITY : 1;
      m.depthWrite = !xray;
      if (m.uniforms?.uOpacity) m.uniforms.uOpacity.value = xray ? XRAY_OPACITY : 1;
    }
    const mat = M.modes[s.mode] ?? M.modes.clay;

    if (this.rig) {
      for (const p of this.rig.parts) {
        p.mesh.material = mat;
        p.mesh.renderOrder = xray ? 1 : 0;
        p.wire.material = M.wire;
        p.wire.visible = s.wire;
        p.ghost.material = M.ghost;
        p.ghost.visible = s.ghost;
        p.vectors.material = M.vectors;
      }
      this.rig.setVectorOptions({ enabled: s.vectors, range: s.range });
    }
    this.guides.visible = s.axes;
    this.controls.autoRotate = s.autoRotate;
  }

  _buildGuides() {
    this.guides.clear();
    const r = this.radius;
    const axes = new THREE.AxesHelper(r * 0.75);
    axes.material.depthTest = false;
    axes.material.transparent = true;
    axes.renderOrder = 10;
    this.guides.add(axes);
    const labels = [
      ['+X  left', '#ff6b6b', [r * 0.8, 0, 0]],
      ['+Y  up', '#7ee787', [0, r * 0.8, 0]],
      ['+Z  front', '#79a8ff', [0, 0, r * 0.8]],
    ];
    for (const [text, color, p] of labels) {
      const sp = textSprite(text, color, r * 0.06);
      sp.position.set(...p);
      this.guides.add(sp);
    }
    const minY = this.rig ? this.rig.bounds.min.y - this.rig.center.y : -r;
    const grid = new THREE.GridHelper(r * 4, 24, 0x4a5670, 0x272e3d);
    grid.position.y = minY - r * 0.02;
    grid.material.transparent = true;
    grid.material.opacity = 0.7;
    this.guides.add(grid);
  }

  // ------------------------------------------------------------------ camera
  _fitDistance() {
    const fov = this.camera.fov * DEG;
    let d = (this.radius / Math.sin(fov / 2)) * 0.95;
    if (this.camera.aspect < 1) d /= this.camera.aspect;
    return d;
  }

  setView(name, animate = true) {
    const v = VIEWS[name] ?? VIEWS.front;
    const dir = new THREE.Vector3(...v.dir).normalize();
    const target = new THREE.Vector3();
    let dist = this._fitDistance();
    if (name === 'mouth') {
      target.copy(this.mouth);
      dist *= 0.42;
    }
    this._tweenTo(target.clone().addScaledVector(dir, dist), target, animate);
  }

  /** Fit the current (deformed) shape, keeping the viewing direction. */
  fit(animate = true) {
    const dir = this.camera.position.clone().sub(this.controls.target);
    if (dir.lengthSq() < 1e-12) dir.set(0, 0, 1);
    dir.normalize();
    let target = new THREE.Vector3();
    let radius = this.radius;
    if (this.rig) {
      const s = this.rig.currentSphere();
      target = s.center.sub(this.center);
      radius = s.radius;
    }
    const dist = this._fitDistance() * (radius / this.radius);
    this._tweenTo(target.clone().addScaledVector(dir, dist), target, animate);
  }

  /** Focus a point given in model space (before recentering). */
  focus(point, spread) {
    const target = point.clone().sub(this.center);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const fov = this.camera.fov * DEG;
    const r = Math.max(spread * 1.8, this.radius * 0.12);
    this._tweenTo(target.clone().addScaledVector(dir, r / Math.sin(fov / 2)), target, true);
  }

  _tweenTo(pos, target, animate) {
    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this._tween = null;
      this.controls.update();
      return;
    }
    this._tween = {
      t0: performance.now(), dur: 450,
      p0: this.camera.position.clone(), p1: pos,
      q0: this.controls.target.clone(), q1: target,
    };
  }

  // ------------------------------------------------------------------ head rotation
  setHeadRotation(q) {
    if (q) this.pivot.quaternion.copy(q);
    else this.pivot.quaternion.identity();
  }

  // ------------------------------------------------------------------ loop
  _resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _tick(t) {
    for (const cb of this.frameCallbacks) cb(t);
    if (this.rig?.dirty) {
      this.rig.apply();
      this.dispatchEvent(new Event('rigupdate'));
    }
    const tw = this._tween;
    if (tw) {
      const k = Math.min(1, (performance.now() - tw.t0) / tw.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(tw.p0, tw.p1, e);
      this.controls.target.lerpVectors(tw.q0, tw.q1, e);
      if (k >= 1) this._tween = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  screenshot() {
    return new Promise((res) => this.canvas.toBlob(res, 'image/png'));
  }
}

function textSprite(text, color, height) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '600 44px Inter, "Segoe UI", system-ui, sans-serif';
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width) + 16;
  c.height = 60;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 8, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set((height * c.width) / c.height, height, 1);
  sp.center.set(0, 0.5);
  sp.renderOrder = 11;
  return sp;
}
