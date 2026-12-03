import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const VIEW_MODES = {
  PBR: 0,
  HEATMAP: 1,
  VECTOR: 2,
  MATCAP: 3,
  NORMALS: 4,
};

function createDeformShaderMaterial(baseColorHex, roughness, sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseColorHex || "#d1b8ab"),
    roughness: roughness ?? 0.6,
    metalness: 0.03,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uViewMode = sharedUniforms.uViewMode;
    shader.uniforms.uHeatmapMax = sharedUniforms.uHeatmapMax;
    shader.uniforms.uLightMix = sharedUniforms.uLightMix;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vMorphDelta;`
      )
      .replace(
        "#include <morphtarget_vertex>",
        `#include <morphtarget_vertex>
        vMorphDelta = transformed - position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vMorphDelta;
        uniform int uViewMode;
        uniform float uHeatmapMax;
        uniform float uLightMix;

        vec3 turboRamp(float t) {
          t = clamp(t, 0.0, 1.0);
          vec3 c0 = vec3(0.14, 0.19, 0.28);
          vec3 c1 = vec3(0.13, 0.56, 0.95);
          vec3 c2 = vec3(0.18, 0.85, 0.65);
          vec3 c3 = vec3(0.98, 0.82, 0.18);
          vec3 c4 = vec3(0.95, 0.22, 0.18);
          if (t < 0.20) return mix(c0, c1, t / 0.20);
          if (t < 0.48) return mix(c1, c2, (t - 0.20) / 0.28);
          if (t < 0.75) return mix(c2, c3, (t - 0.48) / 0.27);
          return mix(c3, c4, (t - 0.75) / 0.25);
        }

        vec3 clayMatCap(vec3 n, vec3 viewDir) {
          float key = clamp(dot(n, normalize(vec3(0.45, 0.65, 0.65))), 0.0, 1.0);
          float fill = clamp(dot(n, normalize(vec3(-0.7, -0.2, 0.5))), 0.0, 1.0);
          float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
          vec3 base = vec3(0.56, 0.29, 0.23);
          vec3 hi = vec3(0.94, 0.72, 0.64);
          vec3 shadow = vec3(0.16, 0.08, 0.08);
          vec3 col = mix(shadow, base, smoothstep(0.0, 0.55, key));
          col = mix(col, hi, pow(key, 3.0) * 0.75);
          col += vec3(0.14, 0.18, 0.24) * fill * 0.45;
          col += vec3(0.85, 0.76, 0.70) * rim * 0.35;
          return col;
        }`
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        if (uViewMode != 0) {
          float luma = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.12, 1.45);
          float disp = length(vMorphDelta);
          float maxD = max(uHeatmapMax, 1e-5);
          vec3 modeColor = gl_FragColor.rgb;

          if (uViewMode == 1) {
            float t = clamp(disp / maxD, 0.0, 1.0);
            vec3 heat = turboRamp(t);
            modeColor = mix(heat, heat * (0.45 + 0.75 * luma), uLightMix);
          } else if (uViewMode == 2) {
            float mag = clamp(disp / maxD, 0.0, 1.0);
            vec3 dir = disp > 1e-6 ? normalize(vMorphDelta) : vec3(0.0);
            vec3 vecCol = mix(vec3(0.16, 0.18, 0.22), abs(dir) * 0.9 + 0.1 * (dir * 0.5 + 0.5), smoothstep(0.02, 0.35, mag));
            modeColor = mix(vecCol, vecCol * (0.45 + 0.75 * luma), uLightMix);
          } else if (uViewMode == 3) {
            vec3 viewDir = normalize(vViewPosition);
            modeColor = clayMatCap(normalize(normal), viewDir);
          } else if (uViewMode == 4) {
            modeColor = normalize(normal) * 0.5 + 0.5;
          }
          gl_FragColor = vec4(modeColor, diffuseColor.a);
        }`
      );
  };

  mat.customProgramCacheKey = () => "deform-inspector-v1";
  return mat;
}

export class FaceKitViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#11161f");

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.01, 5000);
    this.camera.position.set(0, 0, 45);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 500;

    this.sharedUniforms = {
      uViewMode: { value: VIEW_MODES.PBR },
      uHeatmapMax: { value: 1.0 },
      uLightMix: { value: 0.5 },
    };

    this.models = new Map();
    this.headTrackingGroup = new THREE.Group();
    this.scene.add(this.headTrackingGroup);

    this.showWireframe = false;
    this.showGhostNeutral = false;
    this.showSymmetryGuide = false;

    this._setupLights();
    this._setupGuides();
    this.loader = new GLTFLoader();

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(this.canvas.parentElement || this.canvas);
    this.resize();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xdce8ff, 0x262936, 0.85);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff6ed, 1.85);
    this.keyLight.position.set(18, 22, 28);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xb8d4ff, 0.75);
    this.fillLight.position.set(-22, 6, 16);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0x9ec5ff, 0.95);
    this.rimLight.position.set(0, 16, -28);
    this.scene.add(this.rimLight);
  }

  _setupGuides() {
    this.guidesGroup = new THREE.Group();
    this.guidesGroup.visible = false;

    const planeGeo = new THREE.PlaneGeometry(40, 40, 10, 10);
    planeGeo.rotateY(Math.PI / 2);
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    this.sagittalPlane = new THREE.Mesh(planeGeo, planeMat);
    this.guidesGroup.add(this.sagittalPlane);

    const grid = new THREE.GridHelper(40, 20, 0x334155, 0x1e293b);
    grid.position.y = -15;
    this.guidesGroup.add(grid);

    this.headTrackingGroup.add(this.guidesGroup);
  }

  setLightAzimuth(deg) {
    const rad = (deg * Math.PI) / 180;
    const r = 34;
    this.keyLight.position.set(Math.sin(rad) * r, 20, Math.cos(rad) * r);
  }

  setViewMode(mode) {
    this.sharedUniforms.uViewMode.value = mode;
  }

  setHeatmapMax(val) {
    this.sharedUniforms.uHeatmapMax.value = Math.max(1e-4, val);
  }

  setLightMix(val) {
    this.sharedUniforms.uLightMix.value = val;
  }

  setWireframe(enabled) {
    this.showWireframe = enabled;
    for (const rec of this.models.values()) {
      for (const wm of rec.wireMeshes) wm.visible = enabled;
    }
  }

  setGhostNeutral(enabled) {
    this.showGhostNeutral = enabled;
    for (const rec of this.models.values()) {
      for (const gm of rec.ghostMeshes) gm.visible = enabled;
    }
  }

  setSymmetryGuide(enabled) {
    this.showSymmetryGuide = enabled;
    this.guidesGroup.visible = enabled;
  }

  async loadModel(entry) {
    const gltf = await this.loader.loadAsync(entry.url);
    const root = gltf.scene;
    const meshes = [];
    const wireMeshes = [];
    const ghostMeshes = [];
    const morphNames = [];
    const morphStats = {};
    let vertCount = 0;
    let triCount = 0;

    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (!obj.geometry.attributes.normal) {
        obj.geometry.computeVertexNormals();
      }
      const baseColor = entry.materialDefaults?.color || "#d1b8ab";
      const rough = entry.materialDefaults?.roughness ?? 0.6;
      const mat = createDeformShaderMaterial(baseColor, rough, this.sharedUniforms);
      obj.material = mat;
      meshes.push(obj);

      const posAttr = obj.geometry.attributes.position;
      if (posAttr) vertCount += posAttr.count;
      if (obj.geometry.index) triCount += obj.geometry.index.count / 3;
      else if (posAttr) triCount += posAttr.count / 3;

      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        wireframe: true,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      const wireMesh = new THREE.Mesh(obj.geometry, wireMat);
      wireMesh.morphTargetInfluences = obj.morphTargetInfluences;
      wireMesh.morphTargetDictionary = obj.morphTargetDictionary;
      wireMesh.visible = this.showWireframe;
      obj.parent.add(wireMesh);
      wireMesh.position.copy(obj.position);
      wireMesh.rotation.copy(obj.rotation);
      wireMesh.scale.copy(obj.scale);
      wireMeshes.push(wireMesh);

      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const ghostMesh = new THREE.Mesh(obj.geometry, ghostMat);
      if (ghostMesh.morphTargetInfluences) {
        ghostMesh.morphTargetInfluences.fill(0);
      }
      ghostMesh.visible = this.showGhostNeutral;
      obj.parent.add(ghostMesh);
      ghostMesh.position.copy(obj.position);
      ghostMesh.rotation.copy(obj.rotation);
      ghostMesh.scale.copy(obj.scale);
      ghostMeshes.push(ghostMesh);

      if (obj.morphTargetDictionary && obj.geometry.morphAttributes?.position) {
        const posMorphs = obj.geometry.morphAttributes.position;
        const entries = Object.entries(obj.morphTargetDictionary).sort((a, b) => a[1] - b[1]);
        for (const [name, idx] of entries) {
          if (!morphNames.includes(name)) morphNames.push(name);
          const attr = posMorphs[idx];
          if (attr) {
            let maxD = 0;
            let activeVerts = 0;
            const arr = attr.array;
            const count = attr.count;
            for (let i = 0; i < count; i++) {
              const dx = arr[i * 3];
              const dy = arr[i * 3 + 1];
              const dz = arr[i * 3 + 2];
              const d = Math.hypot(dx, dy, dz);
              if (d > maxD) maxD = d;
              if (d > 1e-4) activeVerts++;
            }
            morphStats[name] = {
              maxDelta: maxD,
              affectedPct: count ? (activeVerts / count) * 100 : 0,
            };
          }
        }
      }
    });

    const container = new THREE.Group();
    container.name = `model_${entry.id}`;
    container.add(root);

    const t = entry.transform || {};
    const pos = t.position || [0, 0, 0];
    const rot = t.rotation || [0, 0, 0];
    const scl = t.scale ?? 1.0;
    container.position.set(pos[0], pos[1], pos[2]);
    container.rotation.set(
      THREE.MathUtils.degToRad(rot[0]),
      THREE.MathUtils.degToRad(rot[1]),
      THREE.MathUtils.degToRad(rot[2])
    );
    container.scale.setScalar(scl);
    container.visible = entry.visibleByDefault !== false;

    if (this.models.has(entry.id)) {
      const old = this.models.get(entry.id);
      this.headTrackingGroup.remove(old.container);
    }
    this.headTrackingGroup.add(container);

    const bbox = new THREE.Box3().setFromObject(container);
    const size = new THREE.Vector3();
    bbox.getSize(size);

    const record = {
      id: entry.id,
      entry,
      container,
      meshes,
      wireMeshes,
      ghostMeshes,
      morphNames,
      morphStats,
      vertCount,
      triCount: Math.round(triCount),
      xrayOpacity: 1.0,
      boundsSize: size.length(),
    };
    this.models.set(entry.id, record);
    return record;
  }

  setModelVisible(id, visible) {
    const rec = this.models.get(id);
    if (rec) rec.container.visible = visible;
  }

  setModelXRay(id, opacity) {
    const rec = this.models.get(id);
    if (!rec) return;
    rec.xrayOpacity = opacity;
    const isTrans = opacity < 0.99;
    for (const m of rec.meshes) {
      m.material.transparent = isTrans;
      m.material.opacity = opacity;
      m.material.depthWrite = !isTrans;
      m.material.needsUpdate = true;
    }
  }

  setMorphWeight(modelId, name, value) {
    const rec = this.models.get(modelId);
    if (!rec) return;
    for (const m of rec.meshes) {
      const idx = m.morphTargetDictionary?.[name];
      if (idx !== undefined && m.morphTargetInfluences) {
        m.morphTargetInfluences[idx] = value;
      }
    }
  }

  getMorphWeight(modelId, name) {
    const rec = this.models.get(modelId);
    if (!rec) return 0;
    for (const m of rec.meshes) {
      const idx = m.morphTargetDictionary?.[name];
      if (idx !== undefined && m.morphTargetInfluences) {
        return m.morphTargetInfluences[idx];
      }
    }
    return 0;
  }

  resetAllMorphs(modelId = null) {
    for (const [id, rec] of this.models.entries()) {
      if (modelId && id !== modelId) continue;
      for (const m of rec.meshes) {
        if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
      }
    }
  }

  getRecommendedHeatmapMax(modelId = null) {
    let best = 0;
    for (const [id, rec] of this.models.entries()) {
      if (modelId && id !== modelId) continue;
      if (!rec.container.visible) continue;
      const scale = rec.container.scale.x || 1;
      for (const st of Object.values(rec.morphStats)) {
        best = Math.max(best, st.maxDelta * scale);
      }
    }
    return best > 1e-4 ? best * 0.75 : 1.0;
  }

  fitCamera(targetId = null, direction = [0, 0.08, 1]) {
    const box = new THREE.Box3();
    for (const [id, rec] of this.models.entries()) {
      if (targetId && id !== targetId) continue;
      if (!targetId && !rec.container.visible) continue;
      box.expandByObject(rec.container);
    }
    if (box.isEmpty()) return;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = (maxDim / (2 * Math.tan(fov / 2))) * 1.45;

    const dir = new THREE.Vector3(direction[0], direction[1], direction[2]).normalize();
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.camera.near = Math.max(0.001, dist / 200);
    this.camera.far = Math.max(500, dist * 40);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  setCameraPreset(preset, activeModelId = null) {
    if (preset === "front") this.fitCamera(activeModelId, [0, 0.04, 1]);
    else if (preset === "threeQuarter") this.fitCamera(activeModelId, [0.55, 0.18, 0.85]);
    else if (preset === "left") this.fitCamera(activeModelId, [1, 0.05, 0.05]);
    else if (preset === "right") this.fitCamera(activeModelId, [-1, 0.05, 0.05]);
    else if (preset === "top") this.fitCamera(activeModelId, [0, 1, 0.15]);
    else if (preset === "mouth") {
      const face = this.models.get("face_decomposed");
      if (face && face.container.visible) {
        const box = new THREE.Box3().setFromObject(face.container);
        const c = new THREE.Vector3();
        const s = new THREE.Vector3();
        box.getCenter(c);
        box.getSize(s);
        c.y -= s.y * 0.18;
        c.z += s.z * 0.28;
        this.controls.target.copy(c);
        this.camera.position.set(c.x + s.x * 0.25, c.y - s.y * 0.02, c.z + s.z * 0.85);
        this.controls.update();
      } else {
        this.fitCamera(activeModelId, [0.25, 0.05, 1]);
      }
    } else {
      this.fitCamera(activeModelId, [0, 0.08, 1]);
    }
  }

  setHeadPoseEuler(rx, ry, rz) {
    this.headTrackingGroup.rotation.set(rx, ry, rz);
  }

  capturePNG() {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  render() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}