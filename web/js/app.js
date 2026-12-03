import { Viewer, VIEWS } from './viewer.js';
import { MorphRig, loadGltf } from './rig.js';
import { SHADING_MODES } from './materials.js';
import { TongueMapping } from './tongueMapping.js';
import { MorphPanel } from './ui/morphPanel.js';
import { MappingPanel } from './ui/mappingPanel.js';
import { renderInfoCard } from './ui/infoCard.js';
import { renderLegend } from './ui/legend.js';
import { $, $$, el, toast, fmtLen, pickFile } from './ui/dom.js';
import { downloadBlob, downloadJSON, poseJSON, blenderBakeScript } from './exporters.js';
import { FaceTracker } from './webcam.js';

const SETTINGS_KEY = 'bsi.settings.v1';
const KIND_COLORS = { face: 'var(--r-lips)', tongue: 'var(--r-tongue)', generic: 'var(--r-other)' };

const state = {
  entries: [],
  rigs: new Map(),
  loading: new Map(),
  active: null,
  activateToken: 0,
  mapping: null,
  tracker: null,
};

const viewer = new Viewer($('#viewport'), $('#canvas'));
const morphPanel = new MorphPanel({
  list: $('#morphList'),
  search: $('#search'),
  chips: $('#regionChips'),
  meta: $('#listMeta'),
  activeOnly: $('#activeOnly'),
});
let mappingPanel = null;

// ====================================================================== settings
function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}
const saved = loadSettings();
function saveSettings() {
  const s = viewer.settings;
  const t = state.tracker?.options ?? saved.tracker;
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      viewer: { mode: s.mode, axis: s.axis, wire: s.wire, ghost: s.ghost, axes: s.axes, xray: s.xray, vectors: s.vectors, autoRotate: s.autoRotate },
      tracker: t,
    }),
  );
}
Object.assign(viewer.settings, saved.viewer ?? {});

// ====================================================================== startup
async function main() {
  buildStaticControls();
  let cfg, defaults;
  const cfgUrl = new URL('models.json', location.href);
  try {
    if (location.protocol === 'file:') throw new Error('file-protocol');
    [cfg, defaults] = await Promise.all([
      fetch(cfgUrl).then(okJson),
      fetch(new URL('data/tongue_mapping.default.json', location.href)).then(okJson),
    ]);
  } catch (e) {
    showFatal(e);
    return;
  }
  state.entries = (cfg.models ?? []).map((m) => ({ ...m, kind: m.kind ?? 'generic', url: new URL(m.file, cfgUrl).href }));
  state.mapping = new TongueMapping(defaults);
  state.mapping.addEventListener('change', () => applyMappingToRigs());

  mappingPanel = new MappingPanel($('#tab-mapping'), state.mapping);
  mappingPanel.addEventListener('reset', () => {
    if (confirm('Reset the tongue mapping to the default? Your custom links will be lost.')) {
      state.mapping.reset();
      toast('Mapping reset to default', 'ok');
    }
  });
  mappingPanel.addEventListener('import', importMapping);
  mappingPanel.addEventListener('export', exportMapping);
  mappingPanel.setContext({ rig: null, activeKind: null });

  buildModelTabs();
  buildGlbLinks();
  setupTracking();

  if (!state.entries.length) {
    showFatal(new Error('models.json lists no models.'));
    return;
  }
  await activate(state.entries[0].id);
  // Preload the remaining models in the background (mapping panel needs the tongue target names).
  for (const e of state.entries.slice(1)) ensureRig(e).catch((err) => console.warn('Preload failed', e.id, err));
}

function okJson(r) {
  if (!r.ok) throw new Error(`${r.url}: HTTP ${r.status}`);
  return r.json();
}

function showFatal(e) {
  const box = $('#fatal');
  box.hidden = false;
  const fileProto = location.protocol === 'file:' || String(e?.message).includes('file-protocol');
  box.replaceChildren(
    el('h2', { text: fileProto ? 'Please open the inspector through a local web server' : 'Could not start the inspector' }),
    fileProto
      ? el('p', {}, [
          'Browsers block loading GLB/JSON files from ', el('code', { text: 'file://' }), '. From the repository root run ',
          el('code', { text: 'python -m http.server 8000' }), ' and open ', el('code', { text: 'http://localhost:8000/web/' }), '.',
        ])
      : el('p', { text: String(e?.message ?? e) }),
  );
}

// ====================================================================== models
function buildModelTabs() {
  const nav = $('#modelTabs');
  nav.replaceChildren(
    ...state.entries.map((e) =>
      el('button', { dataset: { id: e.id }, title: e.description ?? e.name, onclick: () => activate(e.id) }, [
        el('span', { class: 'kind', style: { background: KIND_COLORS[e.kind] ?? KIND_COLORS.generic } }),
        e.name,
      ]),
    ),
  );
  highlightTab();
}

function highlightTab() {
  for (const b of $$('#modelTabs button')) b.classList.toggle('active', b.dataset.id === state.active?.id);
}

function buildGlbLinks() {
  $('#glbLinks').replaceChildren(
    ...state.entries
      .filter((e) => e.url)
      .map((e) => {
        const file = decodeURIComponent(e.url.split('/').pop());
        return el('a', { class: 'btn', href: e.url, download: file, title: e.url }, [`⬇ ${e.name} — ${file}`]);
      }),
  );
}

async function ensureRig(entry, source) {
  if (state.rigs.has(entry.id)) return state.rigs.get(entry.id);
  if (state.loading.has(entry.id)) return state.loading.get(entry.id);
  const p = (async () => {
    const gltf = await loadGltf(source ?? entry.url);
    const rig = new MorphRig(entry, gltf);
    if (entry.kind === 'auto') rig.kind = entry.kind = guessKind(rig.names);
    state.rigs.set(entry.id, rig);
    applyMappingToRigs();
    refreshMappingContext();
    return rig;
  })();
  state.loading.set(entry.id, p);
  try {
    return await p;
  } finally {
    state.loading.delete(entry.id);
  }
}

function guessKind(names) {
  const lower = names.map((n) => n.toLowerCase());
  const tongue = lower.filter((n) => n.startsWith('tongue')).length;
  if (tongue && tongue >= lower.length / 2) return 'tongue';
  if (lower.some((n) => /^(jawopen|eyeclosed|eyeblink|mouthsmile|mouthcornerpull)/.test(n))) return 'face';
  return 'generic';
}

async function activate(id, source) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  const token = ++state.activateToken;
  let rig = state.rigs.get(id);
  if (!rig) {
    showLoading(`Loading ${entry.name}…`);
    try {
      rig = await ensureRig(entry, source);
    } catch (e) {
      console.error(e);
      toast(`Failed to load ${entry.name}: ${e.message}`, 'error');
      if (token === state.activateToken) hideLoading();
      return;
    }
  }
  if (token !== state.activateToken) return;
  hideLoading();
  state.active = rig;
  viewer.setRig(rig);
  morphPanel.setRig(rig);
  highlightTab();
  updateMappingTab(rig);
  syncShadingUI();
  refreshMappingContext();
  updateHud();
  setStatus(`${entry.name}: ${rig.names.length} blendshapes · ${rig.vertexCount.toLocaleString()} vertices`);
}

function refreshMappingContext() {
  if (!mappingPanel) return;
  const tongue = [...state.rigs.values()].find((r) => r.kind === 'tongue') ?? null;
  mappingPanel.setContext({ rig: tongue, activeKind: state.active?.kind ?? null });
}

function applyMappingToRigs() {
  for (const rig of state.rigs.values()) {
    if (rig.kind === 'tongue') rig.setMapped(state.mapping.compute(rig));
  }
}

function showLoading(text) {
  $('#loadingText').textContent = text;
  $('#loading').hidden = false;
}
function hideLoading() {
  $('#loading').hidden = true;
}
function setStatus(text) {
  $('#status').textContent = text;
}

// ====================================================================== shading / overlays / camera
const SENS_MAX = 1000;
const rangeBounds = () => {
  const r = viewer.radius || 1;
  return { max: r * 0.6, min: r * 0.0003 };
};
const sensToRange = (s) => {
  const { max, min } = rangeBounds();
  return max * Math.pow(min / max, s / SENS_MAX);
};
const rangeToSens = (range) => {
  const { max, min } = rangeBounds();
  return Math.round((Math.log(range / max) / Math.log(min / max)) * SENS_MAX);
};

function buildStaticControls() {
  const shading = $('#shadingSeg');
  shading.replaceChildren(
    ...SHADING_MODES.map((m) =>
      el('button', { dataset: { mode: m.id }, title: `${m.label} (${m.key})`, text: m.label, onclick: () => setShading(m.id) }),
    ),
  );
  $('#axisSeg').replaceChildren(
    ...[['all', 'XYZ'], ['x', 'X'], ['y', 'Y'], ['z', 'Z']].map(([id, label]) =>
      el('button', { dataset: { axis: id }, text: label, onclick: () => { viewer.update({ axis: id }); syncShadingUI(); saveSettings(); } }),
    ),
  );
  $('#viewButtons').replaceChildren(
    ...Object.entries(VIEWS).map(([id, v]) =>
      el('button', { title: `${v.label} view (${v.key})`, text: v.label, onclick: () => viewer.setView(id) }),
    ),
  );
  $('#sens').addEventListener('input', (e) => {
    viewer.update({ range: sensToRange(+e.target.value) });
    syncShadingUI(false);
  });
  $('#autoRange').addEventListener('click', autoRange);
  $('#fitBtn').addEventListener('click', () => viewer.fit());

  const bind = (id, key) => {
    const input = $(id);
    input.checked = !!viewer.settings[key];
    input.addEventListener('change', () => {
      viewer.update({ [key]: input.checked });
      saveSettings();
    });
  };
  bind('#ovWire', 'wire');
  bind('#ovGhost', 'ghost');
  bind('#ovAxes', 'axes');
  bind('#ovVectors', 'vectors');
  bind('#ovXray', 'xray');
  bind('#autoRotate', 'autoRotate');

  // Right panel tabs
  for (const t of $$('.tab')) {
    t.addEventListener('click', () => showTab(t.dataset.tab));
  }

  $('#resetAll').addEventListener('click', () => {
    state.active?.resetAll();
    toast('All manual weights reset');
  });
  $('#helpBtn').addEventListener('click', () => $('#helpDialog').showModal());
  $('#openGlb').addEventListener('click', async () => {
    const f = await pickFile('.glb,.gltf');
    if (f) openLocalFile(f);
  });

  // Exports
  $('#expPose').addEventListener('click', () => {
    const rig = state.active;
    if (!rig) return;
    downloadJSON(`${rig.id}_pose.json`, poseJSON(rig, state.mapping));
    toast('Pose exported', 'ok');
  });
  $('#expBlender').addEventListener('click', () => {
    downloadBlob('bake_vrcft_tongue.py', blenderBakeScript(state.mapping), 'text/x-python');
    toast('Blender script exported — run it with the tongue mesh selected', 'ok');
  });
  $('#expMapping').addEventListener('click', exportMapping);
  $('#expShot').addEventListener('click', async () => {
    const blob = await viewer.screenshot();
    if (blob) downloadBlob(`${state.active?.id ?? 'view'}_${viewer.settings.mode}.png`, blob, 'image/png');
  });

  // Drag & drop GLB
  const vp = $('#viewport');
  let dragDepth = 0;
  vp.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; $('#dropHint').hidden = false; });
  vp.addEventListener('dragover', (e) => e.preventDefault());
  vp.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropHint').hidden = true; } });
  vp.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    $('#dropHint').hidden = true;
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => /\.(glb|gltf)$/i.test(x.name));
    if (f) openLocalFile(f);
    else toast('Drop a .glb file', 'error');
  });

  document.addEventListener('keydown', onKey);

  morphPanel.addEventListener('select', () => renderInfo());
  viewer.addEventListener('rigupdate', () => updateHud());
  viewer.frameCallbacks.add(() => {
    morphPanel.sync();
    if (state.active && state.active.solo !== lastSolo) {
      lastSolo = state.active.solo;
      renderInfo();
    }
  });
}
let lastSolo = -1;

/** The tongue mapping only applies to tongue models: hide its tab everywhere else. */
function updateMappingTab(rig) {
  const show = rig?.kind === 'tongue';
  $('.tab[data-tab=mapping]').hidden = !show;
  if (!show && !$('#tab-mapping').hidden) showTab('shapes');
}

function showTab(name) {
  for (const t of $$('.tab')) t.classList.toggle('active', t.dataset.tab === name);
  $('#tab-shapes').hidden = name !== 'shapes';
  $('#tab-mapping').hidden = name !== 'mapping';
}

function setShading(mode) {
  viewer.update({ mode });
  syncShadingUI();
  saveSettings();
}

function autoRange() {
  const rig = state.active;
  if (!rig) return;
  if (rig.dirty) rig.apply();
  let m = rig.maxDisp;
  if (!(m > 0)) {
    const i = morphPanel.selected;
    m = i >= 0 ? rig.stats[i].maxDisp : 0;
  }
  if (!(m > 0)) {
    toast('Nothing is displaced yet — set a blendshape weight first');
    return;
  }
  viewer.update({ range: m });
  syncShadingUI();
}

function syncShadingUI(updateSlider = true) {
  const s = viewer.settings;
  for (const b of $$('#shadingSeg button')) b.classList.toggle('active', b.dataset.mode === s.mode);
  for (const b of $$('#axisSeg button')) b.classList.toggle('active', b.dataset.axis === s.axis);
  const analysis = s.mode === 'heat' || s.mode === 'direction';
  $('#rangeBox').hidden = !analysis && !s.vectors;
  $('#axisBox').hidden = s.mode !== 'direction';
  if (updateSlider) $('#sens').value = rangeToSens(s.range);
  const units = state.active?.units ?? '';
  $('#rangeLabel').textContent = fmtLen(s.range, units);
  const xrayOk = viewer.isXrayAllowed();
  $('#ovXray').disabled = !xrayOk;
  $('#xrayLabel').classList.toggle('disabled', !xrayOk);
  $('#xrayLabel').title = xrayOk ? '' : 'Available for face models';
  for (const [id, key] of [['#ovWire', 'wire'], ['#ovGhost', 'ghost'], ['#ovAxes', 'axes'], ['#ovVectors', 'vectors'], ['#ovXray', 'xray'], ['#autoRotate', 'autoRotate']]) {
    $(id).checked = !!s[key];
  }
  renderLegend($('#legend'), { mode: s.mode, axis: s.axis, range: s.range, units });
}

function toggleSetting(key) {
  if (key === 'xray' && !viewer.isXrayAllowed()) return;
  viewer.update({ [key]: !viewer.settings[key] });
  syncShadingUI(false);
  saveSettings();
}

// ====================================================================== HUD & info
function updateHud() {
  const rig = state.active;
  if (!rig) return;
  const units = rig.units;
  const lines = [
    `<b>${escapeHtml(rig.entry.name)}</b> · ${rig.vertexCount.toLocaleString()} verts · ${Math.round(rig.triangleCount).toLocaleString()} tris`,
    `${rig.names.length} shapes · <b>${rig.activeCount()}</b> active · max |Δ| <b>${fmtLen(rig.maxDisp, units)}</b>`,
  ];
  if (rig.solo >= 0) lines.push(`<span class="solo-tag">solo: ${escapeHtml(rig.names[rig.solo])}</span>`);
  if (state.tracker?.running) {
    lines.push(`webcam ${state.tracker.faceFound ? 'tracking' : 'no face'} · ${state.tracker.fps.toFixed(0)} fps`);
  }
  $('#hud').innerHTML = lines.join('<br>');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function renderInfo() {
  const rig = state.active;
  const i = morphPanel.selected;
  renderInfoCard($('#infoCard'), {
    rig,
    index: i,
    mapping: state.mapping,
    onFocus: () => {
      const st = rig.stats[i];
      if (st.wsum) viewer.focus(st.centroid, st.spread);
      else toast('This shape does not move any vertex');
    },
    onSolo: () => rig.setSolo(i),
    onSet: (v) => rig.setManual(i, v),
  });
}

// ====================================================================== mapping import / export
function exportMapping() {
  downloadJSON('vrcft_tongue_mapping.json', state.mapping.toJSON());
  toast('Mapping exported', 'ok');
}

async function importMapping() {
  const f = await pickFile('.json,application/json');
  if (!f) return;
  try {
    state.mapping.import(JSON.parse(await f.text()));
    toast(`Mapping imported from ${f.name}`, 'ok');
  } catch (e) {
    toast(`Import failed: ${e.message}`, 'error');
  }
}

// ====================================================================== local files
let localCounter = 0;
async function openLocalFile(file) {
  const id = `local-${++localCounter}`;
  const entry = { id, name: file.name.replace(/\.(glb|gltf)$/i, ''), kind: 'auto', description: `Local file ${file.name}`, units: 'units' };
  state.entries.push(entry);
  buildModelTabs();
  const buf = await file.arrayBuffer();
  await activate(id, buf);
  if (!state.rigs.has(id)) {
    state.entries = state.entries.filter((e) => e.id !== id);
    buildModelTabs();
  } else {
    buildModelTabs();
    toast(`Opened ${file.name} as ${entry.kind}`, 'ok');
  }
}

// ====================================================================== keyboard
function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target.tagName;
  const typing = tag === 'INPUT' && !['range', 'checkbox'].includes(e.target.type) || tag === 'SELECT' || tag === 'TEXTAREA';
  if (typing) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  const k = e.key.toLowerCase();
  if (tag === 'INPUT' && k.startsWith('arrow')) return; // let sliders handle arrows
  const viewKey = Object.entries(VIEWS).find(([, v]) => v.key === e.key);
  if (viewKey) return viewer.setView(viewKey[0]);
  const mode = SHADING_MODES.find((m) => m.key.toLowerCase() === k);
  if (mode) return setShading(mode.id);
  switch (k) {
    case 'f': return viewer.fit();
    case 'w': return toggleSetting('wire');
    case 'g': return toggleSetting('ghost');
    case 'a': return toggleSetting('axes');
    case 'd': return toggleSetting('vectors');
    case 'x': return toggleSetting('xray');
    case 's': if (state.active && morphPanel.selected >= 0) state.active.setSolo(morphPanel.selected); return;
    case '0': state.active?.resetAll(); return;
    case '/': e.preventDefault(); showTab('shapes'); $('#search').focus(); return;
    case '?': $('#helpDialog').showModal(); return;
    case 't': {
      const other = state.entries.find((x) => x.kind !== state.active?.kind && (x.kind === 'face' || x.kind === 'tongue'));
      if (other) activate(other.id);
      return;
    }
    case 'arrowdown': e.preventDefault(); morphPanel.selectRelative(1); return;
    case 'arrowup': e.preventDefault(); morphPanel.selectRelative(-1); return;
  }
}

// ====================================================================== webcam tracking
function setupTracking() {
  const video = $('#video');
  const tracker = new FaceTracker(video);
  state.tracker = tracker;
  Object.assign(tracker.options, saved.tracker ?? {});

  const toggle = $('#camToggle');
  const calib = $('#camCalib');
  const statusEl = $('#camStatus');
  const badge = $('#camBadge');
  const mirror = $('#camMirror');
  const head = $('#camHead');
  const smooth = $('#camSmooth');
  const gain = $('#camGain');

  mirror.checked = tracker.options.mirror;
  head.checked = tracker.options.head;
  smooth.value = tracker.options.smoothing;
  gain.value = tracker.options.gain;
  const syncLabels = () => {
    $('#camSmoothV').textContent = (+smooth.value).toFixed(2);
    $('#camGainV').textContent = `×${(+gain.value).toFixed(2)}`;
    $('#videoWrap').classList.toggle('mirror', mirror.checked);
  };
  syncLabels();
  const onOpt = () => {
    Object.assign(tracker.options, { mirror: mirror.checked, head: head.checked, smoothing: +smooth.value, gain: +gain.value });
    if (!head.checked) viewer.setHeadRotation(null);
    syncLabels();
    saveSettings();
  };
  for (const i of [mirror, head, smooth, gain]) i.addEventListener('input', onOpt);

  tracker.addEventListener('status', (e) => (statusEl.textContent = e.detail));
  tracker.addEventListener('stopped', () => {
    viewer.setHeadRotation(null);
    $('#videoWrap').hidden = true;
    toggle.textContent = 'Start camera';
    toggle.classList.add('primary');
    calib.disabled = true;
    updateHud();
  });

  let hudTick = 0;
  tracker.addEventListener('frame', (e) => {
    const d = e.detail;
    badge.textContent = d.faceFound ? `● ${tracker.fps.toFixed(0)} fps` : '○ no face';
    badge.className = `badge ${d.faceFound ? 'ok' : 'lost'}`;
    if (performance.now() - hudTick > 500) { hudTick = performance.now(); updateHud(); }
    if (!d.faceFound) return;
    const face = [...state.rigs.values()].find((r) => r.kind === 'face');
    if (face) {
      let changed = false;
      for (const [name, v] of d.weights) {
        const i = face.indexOf(name);
        if (i >= 0 && face.manual[i] !== v) { face.manual[i] = v; changed = true; }
      }
      if (changed) face.touch();
    }
    if (tracker.options.head) viewer.setHeadRotation(d.headQ);
  });

  toggle.addEventListener('click', async () => {
    if (tracker.running) {
      tracker.stop();
      return;
    }
    toggle.disabled = true;
    try {
      const faceEntry = state.entries.find((x) => x.kind === 'face');
      if (faceEntry && state.active?.kind !== 'face') await activate(faceEntry.id);
      $('#videoWrap').hidden = false;
      await tracker.start();
      toggle.textContent = 'Stop camera';
      toggle.classList.remove('primary');
      calib.disabled = false;
      toast('Tracking started — relax your face and press "Calibrate neutral"', 'ok');
    } catch (err) {
      console.error(err);
      $('#videoWrap').hidden = true;
      statusEl.textContent = `Error: ${err.message ?? err}`;
      toast(`Camera error: ${err.message ?? err}`, 'error');
    } finally {
      toggle.disabled = false;
    }
  });
  calib.addEventListener('click', () => {
    tracker.calibrate();
    toast('Neutral calibrated', 'ok');
  });
}

main();
