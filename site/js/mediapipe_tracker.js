import * as THREE from "three";

export const MEDIAPIPE_TO_UE = {
  eyeLookDownLeft: ["EyeLookDownLeft"], eyeLookDownRight: ["EyeLookDownRight"],
  eyeLookInLeft: ["EyeLookInLeft"], eyeLookInRight: ["EyeLookInRight"],
  eyeLookOutLeft: ["EyeLookOutLeft"], eyeLookOutRight: ["EyeLookOutRight"],
  eyeLookUpLeft: ["EyeLookUpLeft"], eyeLookUpRight: ["EyeLookUpRight"],
  eyeBlinkLeft: ["EyeClosedLeft"], eyeBlinkRight: ["EyeClosedRight"],
  eyeSquintLeft: ["EyeSquintLeft"], eyeSquintRight: ["EyeSquintRight"],
  eyeWideLeft: ["EyeWideLeft"], eyeWideRight: ["EyeWideRight"],
  browInnerUp: ["BrowInnerUpLeft", "BrowInnerUpRight"],
  browOuterUpLeft: ["BrowOuterUpLeft"], browOuterUpRight: ["BrowOuterUpRight"],
  browDownLeft: ["BrowPinchLeft", "BrowLowererLeft"], browDownRight: ["BrowPinchRight", "BrowLowererRight"],
  cheekSquintLeft: ["CheekSquintLeft"], cheekSquintRight: ["CheekSquintRight"],
  cheekPuff: ["CheekPuffLeft", "CheekPuffRight"], noseSneerLeft: ["NoseSneerLeft"], noseSneerRight: ["NoseSneerRight"],
  jawOpen: ["JawOpen"], jawRight: ["JawRight"], jawLeft: ["JawLeft"], jawForward: ["JawForward"],
  mouthClose: ["MouthClosed"], mouthUpperUpLeft: ["MouthUpperUpLeft"], mouthUpperUpRight: ["MouthUpperUpRight"],
  mouthLowerDownLeft: ["MouthLowerDownLeft"], mouthLowerDownRight: ["MouthLowerDownRight"],
  mouthSmileLeft: ["MouthCornerPullLeft"], mouthSmileRight: ["MouthCornerPullRight"],
  mouthFrownLeft: ["MouthFrownLeft"], mouthFrownRight: ["MouthFrownRight"],
  mouthStretchLeft: ["MouthStretchLeft"], mouthStretchRight: ["MouthStretchRight"],
  mouthDimpleLeft: ["MouthDimpleLeft"], mouthDimpleRight: ["MouthDimpleRight"],
  mouthShrugUpper: ["MouthRaiserUpper"], mouthShrugLower: ["MouthRaiserLower"],
  mouthPressLeft: ["MouthPressLeft"], mouthPressRight: ["MouthPressRight"],
  mouthFunnel: ["LipFunnelUpperLeft", "LipFunnelUpperRight", "LipFunnelLowerLeft", "LipFunnelLowerRight"],
  mouthPucker: ["LipPuckerUpperLeft", "LipPuckerUpperRight", "LipPuckerLowerLeft", "LipPuckerLowerRight"],
  mouthRollUpper: ["LipSuckUpperLeft", "LipSuckUpperRight"], mouthRollLower: ["LipSuckLowerLeft", "LipSuckLowerRight"],
  mouthLeft: ["MouthUpperLeft", "MouthLowerLeft"], mouthRight: ["MouthUpperRight", "MouthLowerRight"],
};

function swapLeftRight(name) {
  if (name.endsWith("Left")) return `${name.slice(0, -4)}Right`;
  if (name.endsWith("Right")) return `${name.slice(0, -5)}Left`;
  return name;
}

export class MediaPipeFaceTracker {
  constructor() {
    this.faceLandmarker = null;
    this.stream = null;
    this.running = false;
    this.lastVideoTime = -1;
    this.smoothing = 0.35;
    this.gain = 1;
    this.mirror = true;
    this.enableHeadPose = true;
    this.smoothedScores = {};
    this.smoothedEuler = new THREE.Euler(0, 0, 0, "YXZ");
    this.neutralEuler = new THREE.Euler(0, 0, 0, "YXZ");
    this._tmpMat = new THREE.Matrix4();
    this._tmpEuler = new THREE.Euler(0, 0, 0, "YXZ");
  }

  async init(onStatus) {
    if (this.faceLandmarker) return;
    onStatus?.("loading_wasm");
    const vision = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs");
    const files = await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm");
    onStatus?.("loading_model");
    this.faceLandmarker = await vision.FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate: "GPU" },
      outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true, runningMode: "VIDEO", numFaces: 1,
    });
    onStatus?.("ready");
  }

  async start(video, onStatus) {
    await this.init(onStatus);
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access requires HTTPS or localhost.");
    onStatus?.("starting_camera");
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false });
    video.srcObject = this.stream;
    await video.play();
    this.running = true;
    this.lastVideoTime = -1;
    onStatus?.("tracking");
  }

  stop(video) {
    this.running = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (video) video.srcObject = null;
  }

  calibrateHeadPose() { this.neutralEuler.copy(this.smoothedEuler); }

  processFrame(video, overlay) {
    if (!this.running || !this.faceLandmarker || video.readyState < 2 || video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;
    const result = this.faceLandmarker.detectForVideo(video, performance.now());
    if (overlay) {
      const ctx = overlay.getContext("2d");
      if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
        overlay.width = video.videoWidth || 320;
        overlay.height = video.videoHeight || 240;
      }
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      const points = result.faceLandmarks?.[0];
      if (points) {
        ctx.fillStyle = "#38bdf8";
        for (let i = 0; i < points.length; i += 2) ctx.fillRect(points[i].x * overlay.width - 1, points[i].y * overlay.height - 1, 2, 2);
      }
    }
    const categories = result.faceBlendshapes?.[0]?.categories;
    if (!categories) return null;
    const alpha = 1 - Math.min(0.92, Math.max(0, this.smoothing));
    const ueWeights = {};
    const rawArkit = {};
    for (const category of categories) {
      if (category.categoryName === "_neutral") continue;
      const prev = this.smoothedScores[category.categoryName] ?? 0;
      const value = THREE.MathUtils.clamp(prev + (category.score * this.gain - prev) * alpha, 0, 1);
      this.smoothedScores[category.categoryName] = value;
      rawArkit[category.categoryName] = value;
      const targets = MEDIAPIPE_TO_UE[category.categoryName] || [];
      for (const target of targets) {
        const mapped = this.mirror ? swapLeftRight(target) : target;
        ueWeights[mapped] = Math.max(ueWeights[mapped] || 0, value);
      }
    }
    let headDelta = null;
    const data = result.facialTransformationMatrixes?.[0]?.data;
    if (this.enableHeadPose && data?.length === 16) {
      this._tmpMat.fromArray(data);
      this._tmpEuler.setFromRotationMatrix(this._tmpMat, "YXZ");
      this.smoothedEuler.x += (this._tmpEuler.x - this.smoothedEuler.x) * alpha;
      this.smoothedEuler.y += (this._tmpEuler.y - this.smoothedEuler.y) * alpha;
      this.smoothedEuler.z += (this._tmpEuler.z - this.smoothedEuler.z) * alpha;
      const sign = this.mirror ? -1 : 1;
      headDelta = {
        rx: THREE.MathUtils.clamp((this.smoothedEuler.x - this.neutralEuler.x) * 0.75, -0.5, 0.5),
        ry: THREE.MathUtils.clamp((this.smoothedEuler.y - this.neutralEuler.y) * sign * 0.85, -0.75, 0.75),
        rz: THREE.MathUtils.clamp((this.smoothedEuler.z - this.neutralEuler.z) * sign * 0.75, -0.45, 0.45),
      };
    }
    return { ueWeights, rawArkit, headDelta };
  }
}