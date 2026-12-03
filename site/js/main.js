import { FaceKitViewer, VIEW_MODES } from "./viewer.js";
import { REGIONS, REGION_GUIDES, getAnatomyInfo, inferRegion } from "./anatomy_db.js";
import { VRCFT_TONGUE_PARAMS, cloneDefaultMapping, evaluateVrcftMapping, generateBlenderBakeScript } from "./vrcft_studio.js";
import { MediaPipeFaceTracker } from "./mediapipe_tracker.js";

const I18N = {
  ru: { subtitle: "Интерактивный 3D-инспектор, анатомия и VRCFT-маппинг", viewBoth: "Лицо + Язык", viewFace: "Лицо", viewTongue: "Язык", loadLocalGlb: "+ Свой .GLB", modePbr: "Глина PBR", modeHeat: "Деформация (Heatmap)", modeVec: "Вектор RGB", modeMatcap: "Скульпт MatCap", modeNorm: "Нормали", wireframe: "Сетка", ghost: "Нейтраль", guides: "Оси", xray: "X-Ray лица", btnCam: "MediaPipe", btnDownload: "Скачать .GLB", dropHint: "Отпустите .GLB файл, чтобы загрузить его в сцену", camFront: "Анфас", camLeft: "Лево", camRight: "Право", camMouth: "Рот / Язык", camFit: "Вместить", heatLegendTitle: "Степень деформации (Δ от нейтрали)", heatSens: "Чувствительность", vecLegendTitle: "Направление сдвига (RGB)", mpStart: "Включить камеру", mpStop: "Выключить камеру", mpCalib: "Сброс позы", mpMirror: "Зеркалить L/R", mpHead: "Поворот головы", mpSmooth: "Сглаживание", mpGain: "Усиление", tabBlendshapes: "Блендшейпы", tabVrcft: "VRCFT Язык", tabAnatomy: "Анатомия", tabScene: "Сцена и Файлы", resetAll: "Сброс 0", sweepBtn: "▶ Анимация 0↔1", sweepStop: "⏸ Стоп анимации", mirrorLock: "Симметрия L=R", onlyActive: "Активные > 0", presets: "Пресеты:", vrcftBannerTitle: "Мост Claire Tongue → VRCFT Unified Expressions", vrcftBannerDesc: "Настройте соответствия форм языка и экспортируйте скрипт для Blender.", autoTestCond: "Авто TestCondition (JawOpen / Out)", resetMap: "Сброс матрицы", exportBpy: "🐍 Blender .py", importJson: "Импорт", lightingTitle: "Освещение и визуализация", keyAzimuth: "Угол света", turntable: "Авто-вращение", lightMix: "Свет поверх Heatmap", exportPose: "Экспорт позы JSON", modelsInScene: "Модели в сцене (из models.json)", manifestHint: "Добавьте GLB в site/models/ и обновите models.json командой python site/build_manifest.py.", downloadTitle: "Скачать 3D-модели (.GLB)", downloadDesc: "Файлы содержат геометрию, UV и Shape Keys для Blender, Unity и Unreal Engine.", blenderTipTitle: "Совет для Blender / Unity:", blenderTipText: "Shape Keys появляются в Object Data Properties → Shape Keys после импорта GLB." },
  en: { subtitle: "Interactive 3D Blendshape Inspector, Anatomy & VRCFT Bridge", viewBoth: "Face + Tongue", viewFace: "Face", viewTongue: "Tongue", loadLocalGlb: "+ Local .GLB", modePbr: "Clay PBR", modeHeat: "Deform Heatmap", modeVec: "Vector RGB", modeMatcap: "Sculpt MatCap", modeNorm: "Normals", wireframe: "Wireframe", ghost: "Neutral Ghost", guides: "Guides", xray: "Face X-Ray", btnCam: "MediaPipe", btnDownload: "Download .GLB", dropHint: "Drop a .GLB file to load it into the scene", camFront: "Front", camLeft: "Left", camRight: "Right", camMouth: "Mouth / Tongue", camFit: "Fit", heatLegendTitle: "Vertex Displacement (Δ from Neutral)", heatSens: "Sensitivity", vecLegendTitle: "Displacement Direction (RGB)", mpStart: "Start Camera", mpStop: "Stop Camera", mpCalib: "Calibrate Pose", mpMirror: "Mirror L/R", mpHead: "Head Rotation", mpSmooth: "Smoothing", mpGain: "Gain", tabBlendshapes: "Blendshapes", tabVrcft: "VRCFT Tongue", tabAnatomy: "Anatomy", tabScene: "Scene & Files", resetAll: "Reset 0", sweepBtn: "▶ Sweep 0↔1", sweepStop: "⏸ Stop Sweep", mirrorLock: "Mirror L=R", onlyActive: "Active > 0", presets: "Presets:", vrcftBannerTitle: "Claire Tongue → VRCFT Unified Expressions Bridge", vrcftBannerDesc: "Tune tongue shape mappings and export a Blender baking script.", autoTestCond: "Auto TestCondition (JawOpen / Out)", resetMap: "Reset Matrix", exportBpy: "🐍 Blender .py", importJson: "Import", lightingTitle: "Lighting & Shading", keyAzimuth: "Key Light Angle", turntable: "Turntable Spin", lightMix: "Lighting over Heatmap", exportPose: "Export Pose JSON", modelsInScene: "Scene Models (from models.json)", manifestHint: "Add GLB files to site/models/ and regenerate models.json with python site/build_manifest.py.", downloadTitle: "Download 3D Models (.GLB)", downloadDesc: "Files include mesh geometry, UVs and Shape Keys for Blender, Unity and Unreal Engine.", blenderTipTitle: "Blender / Unity Tip:", blenderTipText: "Shape Keys appear under Object Data Properties → Shape Keys after importing a GLB." },
};

const STORAGE_KEY = "facekit_vrcft_tongue_mapping_v2";
function readSavedMapping() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
  } catch { /* use defaults */ }
  return cloneDefaultMapping();
}
const state = { manifest: null, activeModelId: "face_decomposed", selectedMorphName: null, regionFilter: "all", searchQuery: "", xrayFace: false, vrcftValues: Object.fromEntries(VRCFT_TONGUE_PARAMS.map((param) => [param.name, param.def])), vrcftMapping: readSavedMapping(), vrcftAutoTestCond: false };
const canvas = document.getElementById("glCanvas");
const viewer = new FaceKitViewer(canvas);
const tracker = new MediaPipeFaceTracker();
const byId = (id) => document.getElementById(id);
const el = { statusBadge: byId("statusBadge"), morphSearch: byId("morphSearch"), regionPills: byId("regionPills"), morphList: byId("morphList"), vrcftList: byId("vrcftList"), anatomyGuideContainer: byId("anatomyGuideContainer"), downloadList: byId("downloadList"), downloadModal: byId("downloadModal"), shaderLegend: byId("shaderLegend"), heatmapLegendContent: byId("heatmapLegendContent"), vectorLegendContent: byId("vectorLegendContent"), heatMidLabel: byId("heatMidLabel"), heatMaxLabel: byId("heatMaxLabel"), heatSensSlider: byId("heatSensSlider"), mediapipePanel: byId("mediapipePanel"), mpVideo: byId("mpVideo"), mpOverlay: byId("mpOverlay"), mpStatusText: byId("mpStatusText"), mpTelemetry: byId("mpTelemetry") };

function getFaceModel() {
  if (viewer.models.has("face_decomposed")) return viewer.models.get("face_decomposed");
  for (const record of viewer.models.values()) {
    if (record.entry.category === "face" || record.entry.vrcftRole === "face") return record;
  }
  return null;
}
function getTongueModel() {
  if (viewer.models.has("tongue")) return viewer.models.get("tongue");
  for (const record of viewer.models.values()) {
    if (record.entry.category === "tongue" || record.entry.vrcftRole === "tongue" || record.id.toLowerCase().includes("tongue") || (record.entry.filename || "").toLowerCase().includes("tongue")) return record;
  }
  return null;
}

function saveMapping() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.vrcftMapping)); } catch { /* storage may be unavailable */ } }
function refreshEnglishInterface() {
  document.documentElement.lang = "en";
  byId("btnStartMp").textContent = tracker.running ? "Stop Camera" : "Start Camera";
  renderRegionPills(); renderMorphList(); updateAnatomyCoach(); renderAnatomyGuide(); renderDownloadList();
}
function updateMorphSlider(name, value) {
  const row = [...el.morphList.querySelectorAll(".morph-row")].find((item) => item.dataset.morphName === name);
  if (!row) return;
  row.querySelector('input[type="range"]').value = String(value);
  row.querySelector(".morph-val").textContent = value.toFixed(2);
  row.classList.toggle("is-active", Math.abs(value) > 0.005);
}
function updateAnatomyCoach() {
  const info = state.selectedMorphName && getAnatomyInfo(state.selectedMorphName);
  byId("coachRegion").textContent = info?.regionLabel || "COACH";
  byId("coachRegion").style.color = info?.regionColor || "";
  byId("coachTitle").textContent = info?.name || "Select a blendshape";
  byId("coachAu").textContent = info?.au || "";
  byId("coachSummary").textContent = info?.summary || "Click any blendshape above or press Solo to inspect its anatomy and sculpting guidance.";
  byId("coachMuscle").textContent = info ? `Muscles: ${info.muscles} • ${info.lineage}` : "";
  byId("coachTip").textContent = info ? `💡 ${info.sculptTip}` : "";
}
function renderRegionPills() {
  const record = viewer.models.get(state.activeModelId);
  const counts = { all: record?.morphNames.length || 0 };
  for (const name of record?.morphNames || []) { const region = inferRegion(name); counts[region] = (counts[region] || 0) + 1; }
  const pills = [{ key: "all", label: "All", count: counts.all }];
  for (const [key, region] of Object.entries(REGIONS)) if (counts[key]) pills.push({ key, label: region.label, count: counts[key] });
  el.regionPills.replaceChildren();
  for (const pill of pills) {
    const button = document.createElement("button");
    button.className = `region-pill ${state.regionFilter === pill.key ? "active" : ""}`;
    button.textContent = `${pill.label} (${pill.count})`;
    button.onclick = () => { state.regionFilter = pill.key; renderRegionPills(); renderMorphList(); };
    el.regionPills.appendChild(button);
  }
}
function renderMorphList() {
  const record = viewer.models.get(state.activeModelId);
  el.morphList.replaceChildren();
  if (!record?.morphNames.length) {
    const message = document.createElement("div"); message.className = "muted-small";
    message.textContent = "No Morph Targets found on this model.";
    el.morphList.appendChild(message); return;
  }
  const query = state.searchQuery.trim().toLowerCase();
  for (const name of record.morphNames) {
    const region = inferRegion(name);
    if (state.regionFilter !== "all" && region !== state.regionFilter) continue;
    if (query && !name.toLowerCase().includes(query)) continue;
    const value = viewer.getMorphWeight(record.id, name);
    const meta = REGIONS[region] || REGIONS.other;
    const row = document.createElement("div");
    row.className = `morph-row ${state.selectedMorphName === name ? "selected" : ""} ${Math.abs(value) > 0.005 ? "is-active" : ""}`;
    row.dataset.morphName = name;
    const top = document.createElement("div"); top.className = "morph-top";
    const nameWrap = document.createElement("div"); nameWrap.className = "morph-name-wrap";
    const dot = document.createElement("span"); dot.className = "region-dot"; dot.style.background = meta.color;
    const label = document.createElement("span"); label.className = "morph-name"; label.title = name; label.textContent = name;
    nameWrap.append(dot, label);
    nameWrap.onclick = () => { state.selectedMorphName = name; renderMorphList(); updateAnatomyCoach(); };
    const actions = document.createElement("div"); actions.className = "row-gap";
    const stats = record.morphStats[name];
    if (stats) { const delta = document.createElement("span"); delta.className = "morph-meta-badge"; delta.textContent = `Δ ${stats.maxDelta.toFixed(2)}`; actions.appendChild(delta); }
    const solo = document.createElement("button"); solo.className = "btn-mini"; solo.textContent = "Solo";
    solo.onclick = () => { viewer.resetAllMorphs(record.id); state.selectedMorphName = name; viewer.setMorphWeight(record.id, name, 1); renderMorphList(); updateAnatomyCoach(); };
    const zero = document.createElement("button"); zero.className = "btn-mini"; zero.textContent = "0"; zero.onclick = () => { viewer.setMorphWeight(record.id, name, 0); updateMorphSlider(name, 0); };
    actions.append(solo, zero); top.append(nameWrap, actions);
    const sliderRow = document.createElement("div"); sliderRow.className = "morph-slider-row";
    const slider = document.createElement("input"); slider.type = "range"; slider.min = "0"; slider.max = "1"; slider.step = "0.01"; slider.value = String(value);
    const valueLabel = document.createElement("span"); valueLabel.className = "morph-val"; valueLabel.textContent = value.toFixed(2);
    slider.oninput = () => { const next = Number(slider.value); state.selectedMorphName = name; viewer.setMorphWeight(record.id, name, next); valueLabel.textContent = next.toFixed(2); updateAnatomyCoach(); };
    sliderRow.append(slider, valueLabel); row.append(top, sliderRow); el.morphList.appendChild(row);
  }
}
function applyVrcftToScene() {
  const record = getTongueModel();
  if (!record) return;
  const weights = evaluateVrcftMapping(state.vrcftValues, state.vrcftMapping, record.morphNames);
  for (const [name, value] of Object.entries(weights)) viewer.setMorphWeight(record.id, name, value);
  const faceRecord = getFaceModel();
  if (state.vrcftAutoTestCond && faceRecord) {
    let needJaw = false; let needTongueOut = false;
    for (const param of VRCFT_TONGUE_PARAMS) if (state.vrcftValues[param.name] > 0.01) {
      if (param.cond === "JAW_OPEN") needJaw = true;
      if (param.cond === "JAW_OPEN_TONGUE_OUT") { needJaw = true; needTongueOut = true; }
    }
    if (needJaw) {
      viewer.setModelVisible(faceRecord.id, true);
      if (viewer.getMorphWeight(faceRecord.id, "JawOpen") < 0.55) viewer.setMorphWeight(faceRecord.id, "JawOpen", 0.55);
    }
    if (needTongueOut && !state.vrcftValues.TongueOut) {
      const target = record.morphNames.find((name) => name.toLowerCase() === "tonguestretch") || record.morphNames.find((name) => name.toLowerCase().includes("stretch"));
      if (target) viewer.setMorphWeight(record.id, target, Math.max(weights[target] || 0, 0.7));
    }
    if (!needJaw && state.activeModelId === record.id) viewer.setModelVisible(faceRecord.id, false);
  }
  if (state.activeModelId === record.id) for (const [name, value] of Object.entries(weights)) updateMorphSlider(name, value);
}
function renderVrcft() {
  el.vrcftList.replaceChildren();
  const record = getTongueModel();
  const targets = record?.morphNames || [];
  for (const param of VRCFT_TONGUE_PARAMS) {
    const card = document.createElement("div"); card.className = "vrcft-card";
    const top = document.createElement("div"); top.className = "morph-top";
    const title = document.createElement("div"); title.className = "morph-name-wrap";
    const name = document.createElement("span"); name.className = "morph-name"; name.textContent = param.name;
    const condition = document.createElement("span"); condition.className = "cond-badge"; condition.textContent = param.cond;
    title.append(name, condition);
    const solo = document.createElement("button"); solo.className = "btn-mini"; solo.textContent = "Test 1.0";
    solo.onclick = () => { for (const item of VRCFT_TONGUE_PARAMS) state.vrcftValues[item.name] = 0; state.vrcftValues[param.name] = 1; applyVrcftToScene(); renderVrcft(); };
    top.append(title, solo);
    const sliderRow = document.createElement("div"); sliderRow.className = "morph-slider-row";
    const slider = document.createElement("input"); slider.type = "range"; slider.min = String(param.min); slider.max = String(param.max); slider.step = "0.01"; slider.value = String(state.vrcftValues[param.name] || 0);
    const valueLabel = document.createElement("span"); valueLabel.className = "morph-val"; valueLabel.textContent = Number(state.vrcftValues[param.name] || 0).toFixed(2);
    slider.oninput = () => { state.vrcftValues[param.name] = Number(slider.value); valueLabel.textContent = Number(slider.value).toFixed(2); applyVrcftToScene(); };
    sliderRow.append(slider, valueLabel);
    const linksWrap = document.createElement("div"); linksWrap.className = "vrcft-links";
    const links = state.vrcftMapping[param.name] || (state.vrcftMapping[param.name] = []);
    links.forEach((link, index) => {
      const line = document.createElement("div"); line.className = "vrcft-link-row";
      const select = document.createElement("select");
      const empty = document.createElement("option"); empty.value = ""; empty.textContent = "— select target —"; select.appendChild(empty);
      for (const target of targets) { const option = document.createElement("option"); option.value = target; option.textContent = target; option.selected = target === link.target; select.appendChild(option); }
      if (link.target && !targets.includes(link.target)) { const option = document.createElement("option"); option.value = link.target; option.textContent = `${link.target} (missing)`; option.selected = true; select.appendChild(option); }
      select.onchange = () => { link.target = select.value; saveMapping(); applyVrcftToScene(); };
      const weight = document.createElement("input"); weight.type = "number"; weight.step = "0.05"; weight.min = "-2"; weight.max = "2"; weight.value = String(link.weight);
      weight.onchange = () => { link.weight = Number(weight.value) || 0; saveMapping(); applyVrcftToScene(); };
      const remove = document.createElement("button"); remove.className = "btn-mini"; remove.textContent = "✕";
      remove.onclick = () => { links.splice(index, 1); saveMapping(); applyVrcftToScene(); renderVrcft(); };
      line.append(select, weight, remove); linksWrap.appendChild(line);
    });
    const add = document.createElement("button"); add.className = "btn-mini"; add.style.alignSelf = "flex-start"; add.textContent = "+ Add target shape";
    add.onclick = () => { links.push({ target: targets[0] || "", weight: 1 }); saveMapping(); renderVrcft(); };
    linksWrap.appendChild(add); card.append(top, sliderRow, linksWrap); el.vrcftList.appendChild(card);
  }
}
function renderAnatomyGuide() {
  el.anatomyGuideContainer.replaceChildren();
  const demo = { brows: "BrowPinchLeft", eyes: "EyeClosedLeft", cheeks: "CheekSquintLeft", nose: "NoseSneerLeft", mouth: "LipFunnelUpperLeft", jaw: "JawOpen", tongue: "TongueRollUp" };
  for (const [region, guide] of Object.entries(REGION_GUIDES)) {
    const card = document.createElement("div"); card.className = "section-card";
    const heading = document.createElement("h3"); heading.textContent = guide.title; heading.style.color = REGIONS[region].color;
    const text = document.createElement("p"); text.className = "muted-small"; text.textContent = guide.text;
    card.append(heading, text);
    if (demo[region]) {
      const button = document.createElement("button"); button.className = "btn-chip btn-sm"; button.textContent = `Demo in 3D: ${demo[region]}`;
      button.onclick = () => {
        const model = region === "tongue" ? getTongueModel() : getFaceModel();
        if (!model) return;
        switchVisibleModel(region === "tongue" ? "tongue" : "face"); viewer.resetAllMorphs(model.id); viewer.setMorphWeight(model.id, demo[region], 1); state.selectedMorphName = demo[region];
        renderRegionPills(); renderMorphList(); updateAnatomyCoach(); document.querySelector('[data-tab="blendshapes"]').click();
      };
      card.appendChild(button);
    }
    el.anatomyGuideContainer.appendChild(card);
  }
}
function renderDownloadList() {
  el.downloadList.replaceChildren();
  for (const record of viewer.models.values()) {
    const entry = record.entry;
    const item = document.createElement("div"); item.className = "download-item";
    const info = document.createElement("div");
    const title = document.createElement("h4"); title.textContent = `${entry.title} (${entry.filename || `${record.id}.glb`})`;
    const desc = document.createElement("p"); desc.textContent = entry.description || "";
    const stats = document.createElement("p"); const size = entry.stats?.sizeBytes ? `${(entry.stats.sizeBytes / 1048576).toFixed(2)} MB` : "GLB";
    stats.textContent = `${record.vertCount.toLocaleString()} verts • ${record.triCount.toLocaleString()} tris • ${record.morphNames.length} Shape Keys • ${size}`;
    info.append(title, desc, stats);
    const link = document.createElement("a"); link.className = "download-link"; link.href = entry.url; link.download = entry.filename || `${record.id}.glb`; link.textContent = "⬇ GLB";
    item.append(info, link); el.downloadList.appendChild(item);
  }
}
function updateHeatmapScale() {
  const max = viewer.getRecommendedHeatmapMax() / (Number(el.heatSensSlider.value) || 1);
  viewer.setHeatmapMax(max); el.heatMidLabel.textContent = (max / 2).toFixed(2); el.heatMaxLabel.textContent = max.toFixed(2);
}
function switchVisibleModel(mode) {
  document.querySelectorAll("[data-model-switch]").forEach((button) => {
    button.classList.toggle("active", button.dataset.modelSwitch === mode);
  });
  const target = mode === "tongue" ? getTongueModel() : getFaceModel();
  for (const record of viewer.models.values()) {
    viewer.setModelVisible(record.id, record.id === target?.id || record.entry.category === mode || record.entry.vrcftRole === mode);
  }
  if (!target) return;
  state.activeModelId = target.id;
  state.regionFilter = "all";
  state.selectedMorphName = null;
  viewer.fitCamera(target.id);
  updateHeatmapScale();
  renderRegionPills();
  renderMorphList();
  updateAnatomyCoach();
}
async function boot() {
  try {
    const response = await fetch("./models/models.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.manifest = await response.json();
  } catch (error) { el.statusBadge.textContent = "Error loading models.json"; console.error(error); return; }
  let loaded = 0;
  for (const entry of state.manifest.models || []) {
    try { await viewer.loadModel(entry); loaded++; }
    catch (error) { console.warn(`Could not load ${entry.url}:`, error); }
  }
  el.statusBadge.textContent = loaded ? `Loaded models: ${loaded}` : "No GLB found in site/models/. Run: python site/build_manifest.py --sync-from output/blender";
  switchVisibleModel(getFaceModel() ? "face" : "tongue");
  renderAnatomyGuide(); renderDownloadList(); renderVrcft();
}
function downloadTextFile(filename, content, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.querySelectorAll(".tab-btn").forEach((button) => { button.onclick = () => {
  document.querySelectorAll(".tab-btn").forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".tab-panel").forEach((panel) => panel.classList.remove("active"));
  button.classList.add("active"); byId(`tab-${button.dataset.tab}`).classList.add("active");
  if (button.dataset.tab === "vrcft" && getTongueModel()) switchVisibleModel("tongue");
}; });
document.querySelectorAll("[data-model-switch]").forEach((button) => { button.onclick = () => switchVisibleModel(button.dataset.modelSwitch); });
document.querySelectorAll("[data-view-mode]").forEach((button) => { button.onclick = () => {
  document.querySelectorAll("[data-view-mode]").forEach((item) => item.classList.toggle("active", item === button));
  const mode = Number(button.dataset.viewMode); viewer.setViewMode(mode);
  const heat = mode === VIEW_MODES.HEATMAP; const vector = mode === VIEW_MODES.VECTOR;
  el.shaderLegend.classList.toggle("hidden", !heat && !vector); el.heatmapLegendContent.classList.toggle("hidden", !heat); el.vectorLegendContent.classList.toggle("hidden", !vector);
  if (heat) updateHeatmapScale();
}; });
document.querySelectorAll("[data-cam]").forEach((button) => { button.onclick = () => viewer.setCameraPreset(button.dataset.cam); });
byId("btnWireframe").onclick = (event) => { viewer.setWireframe(!viewer.showWireframe); event.currentTarget.classList.toggle("active", viewer.showWireframe); };
byId("btnGhost").onclick = (event) => { viewer.setGhostNeutral(!viewer.showGhostNeutral); event.currentTarget.classList.toggle("active", viewer.showGhostNeutral); };
byId("btnGuides").onclick = (event) => { viewer.setSymmetryGuide(!viewer.showSymmetryGuide); event.currentTarget.classList.toggle("active", viewer.showSymmetryGuide); };
byId("btnXray").onclick = (event) => { state.xrayFace = !state.xrayFace; viewer.setModelXRay("face_decomposed", state.xrayFace ? 0.35 : 1); event.currentTarget.classList.toggle("active", state.xrayFace); };
byId("btnScreenshot").onclick = () => { const link = document.createElement("a"); link.href = viewer.capturePNG(); link.download = "facekit_viewport.png"; link.click(); };
byId("btnDownloads").onclick = () => { renderDownloadList(); el.downloadModal.classList.remove("hidden"); };
byId("btnCloseDownload").onclick = () => el.downloadModal.classList.add("hidden");
el.downloadModal.onclick = (event) => { if (event.target === el.downloadModal) el.downloadModal.classList.add("hidden"); };
el.morphSearch.oninput = () => { state.searchQuery = el.morphSearch.value; renderMorphList(); };
byId("btnResetMorphs").onclick = () => { viewer.resetAllMorphs(state.activeModelId); renderMorphList(); };
el.heatSensSlider.oninput = updateHeatmapScale;
byId("lightAzimuth").oninput = (event) => viewer.setLightAzimuth(Number(event.target.value));
byId("lightMixSlider").oninput = (event) => viewer.setLightMix(Number(event.target.value));
byId("btnExportPoseJson").onclick = () => {
  const pose = {};
  for (const [id, record] of viewer.models) { pose[id] = {}; for (const name of record.morphNames) { const value = viewer.getMorphWeight(id, name); if (Math.abs(value) > 1e-4) pose[id][name] = Number(value.toFixed(4)); } }
  downloadTextFile("facekit_pose.json", JSON.stringify(pose, null, 2), "application/json");
};
byId("chkVrcftTestCond").onchange = (event) => {
  state.vrcftAutoTestCond = event.target.checked;
  const tongueRecord = getTongueModel(); const faceRecord = getFaceModel();
  if (!event.target.checked && tongueRecord && state.activeModelId === tongueRecord.id && faceRecord) viewer.setModelVisible(faceRecord.id, false);
  applyVrcftToScene();
};
byId("btnVrcftResetVals").onclick = () => { for (const param of VRCFT_TONGUE_PARAMS) state.vrcftValues[param.name] = 0; applyVrcftToScene(); renderVrcft(); };
byId("btnVrcftResetMap").onclick = () => { state.vrcftMapping = cloneDefaultMapping(); saveMapping(); applyVrcftToScene(); renderVrcft(); };
byId("btnExportBlenderPy").onclick = () => downloadTextFile("bake_vrcft_tongue.py", generateBlenderBakeScript(state.vrcftMapping), "text/x-python");
byId("btnExportVrcftJson").onclick = () => downloadTextFile("vrcft_tongue_mapping.json", JSON.stringify(state.vrcftMapping, null, 2), "application/json");
byId("importVrcftJson").onchange = async (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected a mapping object");
    state.vrcftMapping = Object.fromEntries(VRCFT_TONGUE_PARAMS.map(({ name }) => [name, Array.isArray(parsed[name]) ? parsed[name].filter((link) => link && typeof link.target === "string").map((link) => ({ target: link.target, weight: Number(link.weight) || 0 })) : []]));
    saveMapping(); applyVrcftToScene(); renderVrcft();
  } catch (error) { alert(`Invalid JSON: ${error.message}`); }
  event.target.value = "";
};
byId("btnMediaPipe").onclick = () => el.mediapipePanel.classList.toggle("hidden");
function stopTracking() { tracker.stop(el.mpVideo); viewer.setHeadPoseEuler(0, 0, 0); for (const name of viewer.models.get("face_decomposed")?.morphNames || []) viewer.setMorphWeight("face_decomposed", name, 0); el.mpTelemetry.textContent = ""; refreshEnglishInterface(); }
byId("btnClosePip").onclick = () => { el.mediapipePanel.classList.add("hidden"); if (tracker.running) stopTracking(); };
byId("btnStartMp").onclick = async () => {
  if (tracker.running) { stopTracking(); el.mpStatusText.textContent = "Stopped"; return; }
  try { await tracker.start(el.mpVideo, (status) => { el.mpStatusText.textContent = status; }); refreshEnglishInterface(); }
  catch (error) { el.mpStatusText.textContent = `Error: ${error.message}`; console.error(error); }
};
byId("btnCalibrateMp").onclick = () => tracker.calibrateHeadPose();
byId("chkMpMirror").onchange = (event) => { tracker.mirror = event.target.checked; };
byId("chkMpHead").onchange = (event) => { tracker.enableHeadPose = event.target.checked; if (!event.target.checked) viewer.setHeadPoseEuler(0, 0, 0); };
byId("mpSmooth").oninput = (event) => { tracker.smoothing = Number(event.target.value); };
byId("mpGain").oninput = (event) => { tracker.gain = Number(event.target.value); };

function animate() {
  requestAnimationFrame(animate);
  if (tracker.running) {
    const result = tracker.processFrame(el.mpVideo, el.mpOverlay);
    if (result) {
      const face = viewer.models.get("face_decomposed");
      if (face) for (const name of face.morphNames) if (result.ueWeights[name] !== undefined) { viewer.setMorphWeight(face.id, name, result.ueWeights[name]); if (face.id === state.activeModelId) updateMorphSlider(name, result.ueWeights[name]); }
      if (result.headDelta) viewer.setHeadPoseEuler(result.headDelta.rx, result.headDelta.ry, result.headDelta.rz);
      el.mpTelemetry.textContent = Object.entries(result.ueWeights).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, value]) => `${name}: ${value.toFixed(2)}`).join(" | ");
    }
  }
  viewer.render();
}
boot();
requestAnimationFrame(animate);