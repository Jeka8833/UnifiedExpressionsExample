// Webcam face tracking with MediaPipe Face Landmarker (loaded lazily on first use).
// ARKit blendshape scores -> Unified Expressions weights, with L/R mirroring, baseline
// calibration, gain and exponential smoothing; head rotation relative to a calibrated neutral.

import * as THREE from 'three';
import { ARKIT_TO_UE, swapLeftRight } from './data/arkit.js';

// MediaPipe JS comes from the npm package (lazy chunk); its WASM runtime is copied next to the
// site by tools/vite-plugin-site.js (mediapipe/<version>/wasm). The face model stays on Google's CDN.
const MP_WASM_URL = new URL(`${import.meta.env.BASE_URL}${import.meta.env.MEDIAPIPE_WASM_PATH}`, location.href).href;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export class FaceTracker extends EventTarget {
  constructor(video) {
    super();
    this.video = video;
    this.running = false;
    this.landmarker = null;
    this.options = { mirror: true, smoothing: 0.5, gain: 1.2, head: true, headGain: 1 };
    this.smoothed = new Map(); // Unified Expressions weights
    this.smoothedArkit = new Map(); // the same scores under their ARKit names (ARKit 52 mode)
    this.rawScores = {};
    this.baseline = null;
    this.neutralInv = new THREE.Quaternion();
    this.rawQ = new THREE.Quaternion();
    this.headQ = new THREE.Quaternion();
    this.faceFound = false;
    this.fps = 0;
    this._m = new THREE.Matrix4();
    this._lastVideoTime = -1;
    this._frames = 0;
    this._fpsT = performance.now();
  }

  _status(text) {
    this.dispatchEvent(new CustomEvent('status', { detail: text }));
  }

  async _ensureLandmarker() {
    if (this.landmarker) return;
    this._status('Loading MediaPipe…');
    const vision = await import('@mediapipe/tasks-vision');
    const fileset = await vision.FilesetResolver.forVisionTasks(MP_WASM_URL);
    const make = (delegate) =>
      vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    try {
      this.landmarker = await make('GPU');
    } catch (e) {
      console.warn('GPU delegate failed, falling back to CPU', e);
      this.landmarker = await make('CPU');
    }
  }

  async start() {
    if (this.running) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera API unavailable. Open the page via http://localhost or HTTPS.');
    }
    await this._ensureLandmarker();
    this._status('Requesting camera…');
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.running = true;
    this.smoothed.clear();
    this.smoothedArkit.clear();
    this._status('Tracking');
    this._schedule();
  }

  stop() {
    this.running = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.faceFound = false;
    this.headQ.identity();
    this._status('Stopped');
    this.dispatchEvent(new Event('stopped'));
  }

  /** Current pose becomes neutral: head rotation and resting blendshape scores. */
  calibrate() {
    this.neutralInv.copy(this.rawQ).invert();
    this.baseline = { ...this.rawScores };
    this.smoothed.clear();
    this.smoothedArkit.clear();
  }

  clearCalibration() {
    this.neutralInv.identity();
    this.baseline = null;
  }

  _schedule() {
    if (!this.running) return;
    if (this.video.requestVideoFrameCallback) this.video.requestVideoFrameCallback(() => this._step());
    else requestAnimationFrame(() => this._step());
  }

  _step() {
    if (!this.running) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this._lastVideoTime) {
      this._lastVideoTime = v.currentTime;
      try {
        this._process(this.landmarker.detectForVideo(v, performance.now()));
      } catch (e) {
        console.error(e);
      }
      this._frames++;
      const now = performance.now();
      if (now - this._fpsT > 1000) {
        this.fps = (this._frames * 1000) / (now - this._fpsT);
        this._frames = 0;
        this._fpsT = now;
      }
    }
    this._schedule();
  }

  _process(res) {
    const o = this.options;
    const cats = res?.faceBlendshapes?.[0]?.categories;
    this.faceFound = !!cats;
    if (!cats) {
      this.dispatchEvent(new CustomEvent('frame', { detail: { faceFound: false } }));
      return;
    }
    const alpha = 1 - Math.min(0.97, Math.max(0, o.smoothing));
    const targets = new Map();
    const arkit = new Map();
    for (const c of cats) {
      const ak = c.categoryName;
      this.rawScores[ak] = c.score;
      const ues = ARKIT_TO_UE[ak];
      if (!ues) continue;
      let val = c.score;
      const b = this.baseline?.[ak] ?? 0;
      if (b > 0) val = b < 0.98 ? Math.max(0, (val - b) / (1 - b)) : 0;
      val = Math.min(1, val * o.gain);
      arkit.set(o.mirror ? swapLeftRight(ak) : ak, val);
      for (const ue of ues) {
        const name = o.mirror ? swapLeftRight(ue) : ue;
        targets.set(name, Math.max(targets.get(name) ?? 0, val));
      }
    }
    const smooth = (map, values) => {
      for (const [name, val] of values) {
        const prev = map.get(name);
        map.set(name, prev === undefined ? val : prev + (val - prev) * alpha);
      }
    };
    smooth(this.smoothed, targets);
    smooth(this.smoothedArkit, arkit);

    const mat = res.facialTransformationMatrixes?.[0]?.data;
    if (mat) {
      this._m.fromArray(mat);
      this.rawQ.setFromRotationMatrix(this._m);
      const rel = this.rawQ.clone().multiply(this.neutralInv);
      const e = new THREE.Euler().setFromQuaternion(rel, 'YXZ');
      e.x *= o.headGain;
      e.y *= o.headGain;
      e.z *= o.headGain;
      if (o.mirror) { e.y = -e.y; e.z = -e.z; }
      const q = new THREE.Quaternion().setFromEuler(e);
      this.headQ.slerp(q, alpha);
    }
    this.dispatchEvent(new CustomEvent('frame', { detail: { faceFound: true, weights: this.smoothed, arkitWeights: this.smoothedArkit, headQ: this.headQ } }));
  }
}
