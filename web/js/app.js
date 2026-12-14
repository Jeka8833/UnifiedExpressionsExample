import {Viewer, VIEWS} from './viewer.js';
import {loadGltf, MorphRig} from './rig.js';
import {SHADING_MODES} from './materials.js';
import {MorphPanel} from './ui/morphPanel.js';
import {renderInfoCard} from './ui/infoCard.js';
import {renderLegend} from './ui/legend.js';
import {CoverageView} from './ui/coverage.js';
import {setupPanelResizer} from './ui/panelResizer.js';
import {dockNestedScroll} from './ui/nestedScroll.js';
import {$, $$, el, fmtLen, toast} from './ui/dom.js';
import {downloadBlob, downloadJSON, poseJSON} from './exporters.js';
import {FaceTracker} from './webcam.js';
import {ARKIT_SHAPE_SET} from './data/arkit.js';

const SETTINGS_KEY = 'bsi.settings.v1';
const KIND_COLORS = {face: 'var(--r-lips)', tongue: 'var(--r-tongue)', generic: 'var(--r-other)'};

const state = {
    entries: [],
    rigs: new Map(),
    loading: new Map(),
    active: null,
    activateToken: 0,
    tracker: null,
    shapeSet: 'ue', // 'ue' (Unified Expressions, the GLB as it is) | 'arkit' (ARKit 52, built from it)
};

const SHAPE_SETS = [
    {id: 'ue', label: 'Unified Expressions', title: 'All Unified Expressions base shapes of the model'},
    {
        id: 'arkit',
        label: 'ARKit 52',
        title: 'Only the official ARKit 52 shapes, each the sum of the Unified Expressions shapes it was split into'
    },
];
/** The shape set used for a model: the main face / tongue models follow the toggle, the rest stay as they are. */
const setOf = (entry) => (!entry.hidden && (entry.kind === 'face' || entry.kind === 'tongue') ? state.shapeSet : 'ue');
const rigKey = (entry) => `${entry.id}|${setOf(entry)}`;

const viewer = new Viewer($('#viewport'), $('#canvas'));
const morphPanel = new MorphPanel({
    list: $('#morphList'),
    search: $('#search'),
    chips: $('#regionChips'),
    meta: $('#listMeta'),
    activeOnly: $('#activeOnly'),
});
const coverage = new CoverageView($('#coverageView'));
setupPanelResizer($('#inspectorView'), $('#inspectorView > .panel.right'));
// Phones: hand swipes between the page and the list / coverage table (js/ui/nestedScroll.js).
const coveredBy = (sticky, box) => {
    const v = sticky.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    return v.left < b.right && v.right > b.left ? Math.max(0, v.bottom) : 0; // landscape: side by side
};
const dockList = dockNestedScroll(() => $('#morphList'), () => coveredBy($('#viewport'), $('#morphList')));
const dockTable = dockNestedScroll(() => $('#coverageView .cov-scroll'));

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
            viewer: {
                mode: s.mode,
                axis: s.axis,
                wire: s.wire,
                ghost: s.ghost,
                axes: s.axes,
                xray: s.xray,
                vectors: s.vectors,
                autoRotate: s.autoRotate
            },
            tracker: t,
            shapeSet: state.shapeSet,
        }),
    );
}

Object.assign(viewer.settings, saved.viewer ?? {});
if (SHAPE_SETS.some((s) => s.id === saved.shapeSet)) state.shapeSet = saved.shapeSet;

// ====================================================================== startup
async function main() {
    buildStaticControls();
    setupViews();
    let cfg;
    // Relative to the deploy base (not the current path), so it also works from /index.html etc.
    const cfgUrl = new URL(`${import.meta.env.BASE_URL}models.json`, location.href);
    try {
        if (location.protocol === 'file:') throw new Error('file-protocol');
        cfg = await fetch(cfgUrl).then(okJson);
    } catch (e) {
        showFatal(e);
        return;
    }
    state.entries = (cfg.models ?? []).map((m) => ({
        ...m,
        kind: m.kind ?? 'generic',
        url: new URL(m.file, cfgUrl).href
    }));
    buildModelTabs();
    buildVariantMenu();
    buildGlbLinks();
    setupTracking();

    if (!state.entries.length) {
        showFatal(new Error('models.json lists no models.'));
        return;
    }
    const main = state.entries.filter((e) => !e.hidden);
    await activate((main[0] ?? state.entries[0]).id);
    // Preload the remaining main models in the background (hidden variants load on demand).
    for (const e of main.slice(1)) ensureRig(e).catch((err) => console.warn('Preload failed', e.id, err));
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
        el('h2', {text: fileProto ? 'Please open the inspector through a local web server' : 'Could not start the inspector'}),
        fileProto
            ? el('p', {}, [
                'Browsers block loading GLB/JSON files from ', el('code', {text: 'file://'}), '. In the ', el('code', {text: 'web/'}),
                ' folder run ', el('code', {text: 'npm install'}), ' and ', el('code', {text: 'npm run dev'}), ', then open the printed URL.',
            ])
            : el('p', {text: String(e?.message ?? e)}),
    );
}

// ====================================================================== models
function buildModelTabs() {
    // Main models are always shown; a hidden variant gets a tab only while it is open.
    const shown = state.entries.filter((e) => !e.hidden || e.id === state.active?.id);
    $('#modelTabs').replaceChildren(
        ...shown.map((e) =>
            el('button', {
                class: e.hidden ? 'variant' : '',
                dataset: {id: e.id},
                title: e.description ?? e.name,
                onclick: () => activate(e.id),
            }, [
                el('span', {class: 'kind', style: {background: KIND_COLORS[e.kind] ?? KIND_COLORS.generic}}),
                e.hidden ? `⚠ ${e.name}` : e.name,
            ]),
        ),
    );
    highlightTab();
}

function highlightTab() {
    for (const b of $$('#modelTabs button')) b.classList.toggle('active', b.dataset.id === state.active?.id);
}

function buildVariantMenu() {
    const variants = state.entries.filter((e) => e.hidden);
    const root = $('#variantMenu');
    root.hidden = !variants.length || view === 'coverage';
    root.querySelector('.menu-list').replaceChildren(
        el('div', {class: 'menu-note', text: 'Reference only. These do not follow the Unified Expressions standard.'}),
        ...variants.map((e) =>
            el('button', {role: 'menuitem', dataset: {id: e.id}}, [
                el('span', {class: 'menu-title', text: `⚠ ${e.name}`}),
                e.badge ? el('span', {class: 'variant-badge', text: e.badge}) : null,
                e.description ? el('span', {class: 'menu-desc', text: e.description}) : null,
            ].filter(Boolean)),
        ),
    );
    setupMenu(root, (item) => activate(item.dataset.id));
}

function updateVariantWarning() {
    const entry = state.active?.entry;
    const box = $('#variantWarning');
    box.hidden = !entry?.hidden;
    if (!entry?.hidden) return;
    box.replaceChildren(
        el('b', {text: `⚠ ${entry.badge ?? 'Non-standard variant'}`}),
        el('span', {text: entry.warning ?? ''}),
        el('button', {
            class: 'btn small',
            text: 'Back to the main model',
            onclick: () => {
                const main = state.entries.find((x) => !x.hidden && x.kind === entry.kind) ?? state.entries.find((x) => !x.hidden);
                if (main) activate(main.id);
            },
        }),
    );
}

function buildGlbLinks() {
    $('#glbLinks').replaceChildren(
        ...state.entries
            .filter((e) => e.url && !e.hidden)
            .map((e) => {
                const file = decodeURIComponent(new URL(e.url).pathname.split('/').pop()); // drop ?v=<hash>
                return el('a', {class: 'btn', href: e.url, download: file, title: e.url}, [`⬇ ${e.name} — ${file}`]);
            }),
    );
}

async function ensureRig(entry) {
    const key = rigKey(entry);
    if (state.rigs.has(key)) return state.rigs.get(key);
    if (state.loading.has(key)) return state.loading.get(key);
    const p = (async () => {
        const gltf = await loadGltf(entry.url);
        const rig = new MorphRig(entry, gltf, {shapeSet: setOf(entry) === 'arkit' ? ARKIT_SHAPE_SET : null});
        state.rigs.set(key, rig);
        if (!entry.hidden) updateCoverageShapes();
        return rig;
    })();
    state.loading.set(key, p);
    try {
        return await p;
    } finally {
        state.loading.delete(key);
    }
}

async function activate(id, {keepView = false} = {}) {
    const entry = state.entries.find((e) => e.id === id);
    if (!entry) return;
    const token = ++state.activateToken;
    let rig = state.rigs.get(rigKey(entry));
    if (!rig) {
        showLoading(`Loading ${entry.name}…`);
        try {
            rig = await ensureRig(entry);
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
    viewer.setRig(rig, {keepView});
    morphPanel.setRig(rig);
    buildModelTabs();
    updateVariantWarning();
    syncShadingUI();
    updateHud();
}

// ====================================================================== shape set (Unified Expressions / ARKit 52)
function buildShapeSetSeg() {
    $('#shapeSetSeg').replaceChildren(
        ...SHAPE_SETS.map((s) => el('button', {
            text: s.label,
            title: s.title,
            dataset: {set: s.id},
            onclick: () => setShapeSet(s.id)
        })),
    );
    syncShapeSetSeg();
}

function syncShapeSetSeg() {
    for (const b of $$('#shapeSetSeg button')) b.classList.toggle('active', b.dataset.set === state.shapeSet);
}

/** Switch the shape set; the active model is rebuilt with the same camera and the matching shape selected. */
async function setShapeSet(id) {
    if (id === state.shapeSet) return;
    const old = state.active;
    const oldName = old && morphPanel.selected >= 0 ? old.names[morphPanel.selected] : null;
    const oldSources = old && morphPanel.selected >= 0 ? old.sources[morphPanel.selected] ?? [] : [];
    state.shapeSet = id;
    syncShapeSetSeg();
    saveSettings();
    if (!old || setOf(old.entry) === (old.shapeSet === 'arkit' ? 'arkit' : 'ue')) return; // e.g. a reference variant
    await activate(old.entry.id, {keepView: true});
    const rig = state.active;
    if (!rig || rig === old) return;
    rig.viewRange = old.viewRange;
    viewer.update({range: old.viewRange});
    syncShadingUI();
    // ARKit -> UE: select the first part of the old shape; UE -> ARKit: the shape containing it.
    const i = id === 'arkit' ? rig.indexOfSource(oldName) : rig.indexOf(oldSources[0] ?? oldName);
    if (i >= 0) morphPanel.reveal(i);
}

function showLoading(text) {
    $('#loadingText').textContent = text;
    $('#loading').hidden = false;
}

function hideLoading() {
    $('#loading').hidden = true;
}

function setupInfoMenu() {
    setupMenu($('#infoMenu'), (item) => document.getElementById(item.dataset.dialog).showModal());
}

/** Dropdown: the first button toggles the list; clicking an item closes it and calls onPick(item). */
function setupMenu(root, onPick) {
    const btn = root.querySelector(':scope > button');
    const list = root.querySelector('.menu-list');
    const setOpen = (open) => {
        list.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setOpen(list.hidden);
    });
    list.addEventListener('click', (e) => {
        const item = e.target.closest('[role=menuitem]');
        if (!item) return;
        setOpen(false);
        onPick(item);
    });
    document.addEventListener('click', (e) => {
        if (!root.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setOpen(false);
    });
}

// ====================================================================== views (3D inspector / module coverage)
const COVERAGE_HASH = '#modules';
let view = 'inspector';

function setupViews() {
    $('#viewTabs').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-view]');
        if (b) setView(b.dataset.view, true);
    });
    window.addEventListener('hashchange', () => setView(location.hash === COVERAGE_HASH ? 'coverage' : 'inspector'));
    coverage.addEventListener('open', (e) => openShape(e.detail));
    setView(location.hash === COVERAGE_HASH ? 'coverage' : 'inspector');
}

/** Switch views; push = add a history entry (#modules for the table, no hash for the inspector). */
function setView(v, push = false) {
    view = v;
    const isCov = v === 'coverage';
    $('#inspectorView').hidden = isCov;
    $('#coverageView').hidden = !isCov;
    $('#modelTabs').hidden = isCov;
    document.body.classList.toggle('view-coverage', isCov);
    for (const b of $$('#viewTabs button')) b.classList.toggle('active', b.dataset.view === v);
    dockList();
    dockTable();
    $('#variantMenu').hidden = isCov || !state.entries.some((e) => e.hidden);
    if (push && (location.hash === COVERAGE_HASH) !== isCov) {
        history.pushState(null, '', isCov ? COVERAGE_HASH : location.pathname + location.search);
    }
}

function updateCoverageShapes() {
    const names = [];
    for (const rig of state.rigs.values()) if (!rig.entry.hidden) names.push(...rig.sourceNames);
    coverage.setModelShapes(names);
}

/** Open a shape from the coverage table in the 3D inspector (face or tongue model). */
async function openShape(name) {
    setView('inspector', true);
    for (const entry of state.entries.filter((e) => !e.hidden)) {
        const rig = await ensureRig(entry).catch(() => null);
        const i = rig?.indexOfSource(name) ?? -1;
        if (i < 0) continue;
        if (state.active !== rig) await activate(entry.id);
        if (state.active === rig) morphPanel.reveal(i);
        if (rig.names[i] !== name) toast(`${name} is part of ${rig.names[i]} in the ARKit 52 set`);
        return;
    }
    toast(`${name} is not a shape of the inspector models`);
}

// ====================================================================== shading / overlays / camera
const SENS_MAX = 1000;
const rangeBounds = () => {
    const r = viewer.radius || 1;
    return {max: r * 0.6, min: r * 0.0003};
};
const sensToRange = (s) => {
    const {max, min} = rangeBounds();
    return max * Math.pow(min / max, s / SENS_MAX);
};
const rangeToSens = (range) => {
    const {max, min} = rangeBounds();
    return Math.round((Math.log(range / max) / Math.log(min / max)) * SENS_MAX);
};

function buildStaticControls() {
    buildShapeSetSeg();
    const shading = $('#shadingSeg');
    shading.replaceChildren(
        ...SHADING_MODES.map((m) =>
            el('button', {
                dataset: {mode: m.id},
                title: `${m.label} (${m.key})`,
                text: m.label,
                onclick: () => setShading(m.id)
            }),
        ),
    );
    $('#axisSeg').replaceChildren(
        ...[['all', 'XYZ'], ['x', 'X'], ['y', 'Y'], ['z', 'Z']].map(([id, label]) =>
            el('button', {
                dataset: {axis: id}, text: label, onclick: () => {
                    viewer.update({axis: id});
                    syncShadingUI();
                    saveSettings();
                }
            }),
        ),
    );
    $('#viewButtons').replaceChildren(
        ...Object.entries(VIEWS).map(([id, v]) =>
            el('button', {title: `${v.label} view (${v.key})`, text: v.label, onclick: () => viewer.setView(id)}),
        ),
    );
    $('#sens').addEventListener('input', (e) => {
        viewer.update({range: sensToRange(+e.target.value)});
        syncShadingUI(false);
    });
    $('#autoRange').addEventListener('click', autoRange);
    $('#fitBtn').addEventListener('click', () => viewer.fit());

    const bind = (id, key) => {
        const input = $(id);
        input.checked = !!viewer.settings[key];
        input.addEventListener('change', () => {
            viewer.update({[key]: input.checked});
            saveSettings();
        });
    };
    bind('#ovWire', 'wire');
    bind('#ovGhost', 'ghost');
    bind('#ovAxes', 'axes');
    bind('#ovVectors', 'vectors');
    bind('#ovXray', 'xray');
    bind('#autoRotate', 'autoRotate');

    $('#resetAll').addEventListener('click', () => {
        state.active?.resetAll();
        toast('All manual weights reset');
    });
    setupInfoMenu();

    // Exports
    $('#expPose').addEventListener('click', () => {
        const rig = state.active;
        if (!rig) return;
        downloadJSON(`${rig.id}_pose.json`, poseJSON(rig));
        toast('Pose exported', 'ok');
    });
    $('#expShot').addEventListener('click', async () => {
        const blob = await viewer.screenshot();
        if (blob) downloadBlob(`${state.active?.id ?? 'view'}_${viewer.settings.mode}.png`, blob, 'image/png');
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

function setShading(mode) {
    viewer.update({mode});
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
    viewer.update({range: m});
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
    renderLegend($('#legend'), {mode: s.mode, axis: s.axis, range: s.range, units});
}

function toggleSetting(key) {
    if (key === 'xray' && !viewer.isXrayAllowed()) return;
    viewer.update({[key]: !viewer.settings[key]});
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
        `${rig.names.length} ${rig.shapeSet === 'arkit' ? 'ARKit ' : ''}shapes · <b>${rig.activeCount()}</b> active · max |Δ| <b>${fmtLen(rig.maxDisp, units)}</b>`,
    ];
    if (rig.solo >= 0) lines.push(`<span class="solo-tag">solo: ${escapeHtml(rig.names[rig.solo])}</span>`);
    if (state.tracker?.running) {
        lines.push(`webcam ${state.tracker.faceFound ? 'tracking' : 'no face'} · ${state.tracker.fps.toFixed(0)} fps`);
    }
    $('#hud').innerHTML = lines.join('<br>');
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[c]);
}

function renderInfo() {
    const rig = state.active;
    const i = morphPanel.selected;
    renderInfoCard($('#infoCard'), {
        rig,
        index: i,
        onFocus: () => {
            const st = rig.stats[i];
            if (st.wsum) viewer.focus(st.centroid, st.spread);
            else toast('This shape does not move any vertex');
        },
        onSolo: () => rig.setSolo(i),
        onSet: (v) => rig.setManual(i, v),
        onCoverage: (name) => {
            setView('coverage', true);
            coverage.reveal(name);
        },
    });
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
    if (view === 'coverage') {
        if (k === '?') $('#helpDialog').showModal();
        if (k === '/') {
            e.preventDefault();
            $('#coverageView input[type=search]').focus();
        }
        return;
    }
    const viewKey = Object.entries(VIEWS).find(([, v]) => v.key === e.key);
    if (viewKey) return viewer.setView(viewKey[0]);
    const mode = SHADING_MODES.find((m) => m.key.toLowerCase() === k);
    if (mode) return setShading(mode.id);
    switch (k) {
        case 'f':
            return viewer.fit();
        case 'w':
            return toggleSetting('wire');
        case 'g':
            return toggleSetting('ghost');
        case 'a':
            return toggleSetting('axes');
        case 'd':
            return toggleSetting('vectors');
        case 'x':
            return toggleSetting('xray');
        case 's':
            if (state.active && morphPanel.selected >= 0) state.active.setSolo(morphPanel.selected);
            return;
        case '0':
            state.active?.resetAll();
            return;
        case '/':
            e.preventDefault();
            $('#search').focus();
            return;
        case '?':
            $('#helpDialog').showModal();
            return;
        case 't': {
            const other = state.entries.find((x) => !x.hidden && x.kind !== state.active?.kind && (x.kind === 'face' || x.kind === 'tongue'));
            if (other) activate(other.id);
            return;
        }
        case 'arrowdown':
            e.preventDefault();
            morphPanel.selectRelative(1);
            return;
        case 'arrowup':
            e.preventDefault();
            morphPanel.selectRelative(-1);
            return;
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
        Object.assign(tracker.options, {
            mirror: mirror.checked,
            head: head.checked,
            smoothing: +smooth.value,
            gain: +gain.value
        });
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
        if (performance.now() - hudTick > 500) {
            hudTick = performance.now();
            updateHud();
        }
        if (!d.faceFound) return;
        const faceEntry = state.entries.find((x) => !x.hidden && x.kind === 'face');
        const face = state.active?.kind === 'face' ? state.active : faceEntry && state.rigs.get(rigKey(faceEntry));
        if (face) {
            let changed = false;
            for (const [name, v] of face.shapeSet === 'arkit' ? d.arkitWeights : d.weights) {
                const i = face.indexOf(name);
                if (i >= 0 && face.manual[i] !== v) {
                    face.manual[i] = v;
                    changed = true;
                }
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
