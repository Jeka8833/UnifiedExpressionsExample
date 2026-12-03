import * as THREE from 'three';

export const SHADING_MODES = [
  { id: 'clay', label: 'Clay', key: 'C' },
  { id: 'heat', label: 'Heatmap', key: 'H' },
  { id: 'direction', label: 'Direction', key: 'V' },
  { id: 'matcap', label: 'Matcap', key: 'M' },
  { id: 'normals', label: 'Normals', key: 'N' },
];

export const NEUTRAL_GRAY = [0.62, 0.62, 0.64];

const VERT = /* glsl */ `
attribute vec3 disp;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vDisp;
void main() {
  vDisp = disp;
  vNormalV = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform float uRange;
uniform int uMode;      // 0 magnitude, 1 RGB=XYZ, 2 X, 3 Y, 4 Z
uniform float uOpacity;
uniform vec3 uNeutral;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vDisp;

// Turbo colormap, polynomial approximation (Google, Apache-2.0).
vec3 turbo(float x) {
  const vec4 kR4 = vec4(0.13572138, 4.61539260, -42.66032258, 132.13108234);
  const vec4 kG4 = vec4(0.09140261, 2.19418839, 4.84296658, -14.18503333);
  const vec4 kB4 = vec4(0.10667330, 12.64194608, -60.58204836, 110.36276771);
  const vec2 kR2 = vec2(-152.94239396, 59.28637943);
  const vec2 kG2 = vec2(4.27729857, 2.82956604);
  const vec2 kB2 = vec2(-89.90310912, 27.34824973);
  x = clamp(x, 0.0, 1.0);
  vec4 v4 = vec4(1.0, x, x * x, x * x * x);
  vec2 v2 = v4.zw * v4.z;
  return vec3(dot(v4, kR4) + dot(v2, kR2), dot(v4, kG4) + dot(v2, kG2), dot(v4, kB4) + dot(v2, kB2));
}

vec3 diverging(float t) {
  vec3 neg = vec3(0.16, 0.42, 0.98);
  vec3 pos = vec3(0.98, 0.30, 0.20);
  return t < 0.0 ? mix(uNeutral, neg, -t) : mix(uNeutral, pos, t);
}

void main() {
  vec3 n = normalize(vNormalV);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(-vViewPos);
  vec3 L = normalize(vec3(0.35, 0.55, 1.0));
  float diff = max(dot(n, L), 0.0);
  float fill = 0.5 + 0.5 * n.y;
  float spec = pow(max(dot(n, normalize(L + v)), 0.0), 40.0);
  float shade = 0.30 + 0.58 * diff + 0.14 * fill;

  float r = max(uRange, 1e-9);
  vec3 col;
  if (uMode == 0) {
    float t = length(vDisp) / r;
    col = mix(uNeutral, turbo(t), smoothstep(0.0, 0.04, t));
  } else if (uMode == 1) {
    col = vec3(0.5) + 0.5 * clamp(vDisp / r, -1.0, 1.0);
  } else {
    float c = uMode == 2 ? vDisp.x : (uMode == 3 ? vDisp.y : vDisp.z);
    col = diverging(clamp(c / r, -1.0, 1.0));
  }
  gl_FragColor = vec4(col * shade + vec3(spec * 0.10), uOpacity);
}`;

function makeMatcapTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  const base = [0.74, 0.70, 0.66];
  const rim = [0.55, 0.65, 0.85];
  const L = normalize3([-0.45, 0.65, 0.62]);
  const L2 = normalize3([0.7, -0.2, 0.5]);
  const H = normalize3([L[0], L[1], L[2] + 1]);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const nx = ((x + 0.5) / s) * 2 - 1;
      const ny = 1 - ((y + 0.5) / s) * 2;
      const r2 = Math.min(nx * nx + ny * ny, 1);
      const nz = Math.sqrt(1 - r2);
      const d1 = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const d2 = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]);
      const sp = Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), 60);
      const fr = Math.pow(1 - nz, 2.5);
      const k = (y * s + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const v = base[ch] * (0.12 + 0.78 * d1 + 0.18 * d2) + 0.35 * sp + rim[ch] * 0.35 * fr;
        img.data[k + ch] = Math.round(255 * Math.min(1, Math.pow(Math.max(v, 0), 1 / 1.15)));
      }
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l);
}

export function createMaterials() {
  const common = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const analysis = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uRange: { value: 1 },
      uMode: { value: 0 },
      uOpacity: { value: 1 },
      uNeutral: { value: new THREE.Color().setRGB(...NEUTRAL_GRAY) },
    },
    ...common,
  });
  const modes = {
    clay: new THREE.MeshStandardMaterial({ color: 0xc4b6aa, roughness: 0.78, metalness: 0, ...common }),
    heat: analysis,
    direction: analysis,
    matcap: new THREE.MeshMatcapMaterial({ matcap: makeMatcapTexture(), ...common }),
    normals: new THREE.MeshNormalMaterial({ ...common }),
  };
  const wire = new THREE.MeshBasicMaterial({
    color: 0xaecbff, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false,
  });
  const ghost = new THREE.MeshStandardMaterial({
    color: 0x6ea8ff, roughness: 0.6, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.FrontSide,
    // Pushed further back than the main surface so it only shows where the neutral really sticks out.
    polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8,
  });
  const vectors = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthTest: true });
  return { modes, analysis, wire, ghost, vectors };
}
