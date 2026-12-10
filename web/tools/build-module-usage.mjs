// Converts data/vrcft-modules.md (Unified Expressions read by each VRCFT tracking module, checked
// against the decompiled module DLLs) into js/data/vrcftModules.json for the "Module coverage" view.
//
//   node tools/build-module-usage.mjs [input.md] [output.json]
//
// Per module the markdown has a "## <name>" heading, "- Версия в реестре: <version>" and either
//   Unified Expressions на выходе — <N>:
//   ```
//   Name, Name, ...
//   ```
// or "Unified Expressions на выходе: нет ..." for eye-only modules. The count N is checked.
//
// EyeClosedLeft / EyeClosedRight are not expressions: VRCFT sets them to 1 − Eye.Openness. They come
// from the "## EyeClosedLeft / EyeClosedRight — сводка" table (module | variant | left ← | right ←).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = path.resolve(process.argv[2] ?? path.join(root, 'data/vrcft-modules.md'));
const output = path.resolve(process.argv[3] ?? path.join(root, 'js/data/vrcftModules.json'));

const lines = fs.readFileSync(input, 'utf8').split(/\r?\n/);
const source = /\(([a-z0-9.-]+\.[a-z]{2,})\)/i.exec(lines[0] ?? '')?.[1] ?? null;

// Variant labels are shown on the (English) site: translate the Russian words used in them.
const VARIANT_WORDS = [
  ['два глаза', 'two eyes'], ['один глаз', 'single eye'], ['по умолчанию', 'default'],
  ['нет данных о выражениях', 'no expression data'], ['модуль:', 'module:'], ['приложение:', 'app:'],
];
const variantLabel = (v) => {
  if (!v || v === '—') return null;
  for (const [ru, en] of VARIANT_WORDS) v = v.replaceAll(ru, en);
  if (/[а-яё]/i.test(v)) throw new Error(`Untranslated EyeClosed variant: "${v}"`);
  return v;
};
const sourceList = (cell) => (cell === '—' ? [] : cell.split(',').map((x) => x.trim()).filter(Boolean));

// VRCFaceTracking.Core.Params.Expressions.UnifiedExpressions, in enum order (without Max). Every one of
// them becomes a row of the coverage table, including the ones no module sets.
const UNIFIED_EXPRESSIONS = [
  'EyeSquintRight', 'EyeSquintLeft', 'EyeWideRight', 'EyeWideLeft',
  'BrowPinchRight', 'BrowPinchLeft', 'BrowLowererRight', 'BrowLowererLeft',
  'BrowInnerUpRight', 'BrowInnerUpLeft', 'BrowOuterUpRight', 'BrowOuterUpLeft',
  'NasalDilationRight', 'NasalDilationLeft', 'NasalConstrictRight', 'NasalConstrictLeft',
  'CheekSquintRight', 'CheekSquintLeft', 'CheekPuffRight', 'CheekPuffLeft', 'CheekSuckRight', 'CheekSuckLeft',
  'JawOpen', 'JawRight', 'JawLeft', 'JawForward', 'JawBackward', 'JawClench', 'JawMandibleRaise', 'MouthClosed',
  'LipSuckUpperRight', 'LipSuckUpperLeft', 'LipSuckLowerRight', 'LipSuckLowerLeft', 'LipSuckCornerRight', 'LipSuckCornerLeft',
  'LipFunnelUpperRight', 'LipFunnelUpperLeft', 'LipFunnelLowerRight', 'LipFunnelLowerLeft',
  'LipPuckerUpperRight', 'LipPuckerUpperLeft', 'LipPuckerLowerRight', 'LipPuckerLowerLeft',
  'MouthUpperUpRight', 'MouthUpperUpLeft', 'MouthUpperDeepenRight', 'MouthUpperDeepenLeft', 'NoseSneerRight', 'NoseSneerLeft',
  'MouthLowerDownRight', 'MouthLowerDownLeft',
  'MouthUpperRight', 'MouthUpperLeft', 'MouthLowerRight', 'MouthLowerLeft',
  'MouthCornerPullRight', 'MouthCornerPullLeft', 'MouthCornerSlantRight', 'MouthCornerSlantLeft',
  'MouthFrownRight', 'MouthFrownLeft', 'MouthStretchRight', 'MouthStretchLeft',
  'MouthDimpleRight', 'MouthDimpleLeft', 'MouthRaiserUpper', 'MouthRaiserLower',
  'MouthPressRight', 'MouthPressLeft', 'MouthTightenerRight', 'MouthTightenerLeft',
  'TongueOut', 'TongueUp', 'TongueDown', 'TongueRight', 'TongueLeft', 'TongueRoll',
  'TongueBendDown', 'TongueCurlUp', 'TongueSquish', 'TongueFlat', 'TongueTwistRight', 'TongueTwistLeft',
  'SoftPalateClose', 'ThroatSwallow', 'NeckFlexRight', 'NeckFlexLeft',
];

const modules = [];
const eyeClosed = new Map(); // module name -> [{ variant, left, right }]
let cur = null;
let inEyeTable = false;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const h = /^## (.+)$/.exec(line);
  if (h) {
    inEyeTable = /^EyeClosed/.test(h[1]);
    cur = null;
    if (inEyeTable) continue;
    cur = { name: h[1].trim(), version: null, eyeOnly: false, expressions: null };
    modules.push(cur);
    continue;
  }
  if (inEyeTable) {
    const cells = line.startsWith('|') ? line.split('|').slice(1, -1).map((c) => c.trim()) : null;
    if (!cells || cells.length !== 4 || cells[0] === 'Модуль' || /^-+$/.test(cells[0])) continue;
    const [name, variant, left, right] = cells;
    if (!eyeClosed.has(name)) eyeClosed.set(name, []);
    eyeClosed.get(name).push({ variant: variantLabel(variant), left: sourceList(left), right: sourceList(right) });
    continue;
  }
  if (!cur) continue;
  const ver = /^- Версия в реестре:\s*(.+)$/.exec(line);
  if (ver) cur.version = ver[1].trim();
  if (/^- Только глаза/.test(line)) cur.eyeOnly = true;
  if (/^Unified Expressions на выходе:\s*нет/.test(line)) cur.expressions = [];
  const out = /^Unified Expressions на выходе — (\d+):/.exec(line);
  if (out) {
    if (lines[i + 1]?.trim() !== '```') throw new Error(`${cur.name}: expected a code block after line ${i + 1}`);
    const body = [];
    for (i += 2; i < lines.length && lines[i].trim() !== '```'; i++) body.push(lines[i]);
    const names = body.join(',').split(',').map((s) => s.trim()).filter(Boolean);
    if (names.length !== +out[1]) throw new Error(`${cur.name}: header says ${out[1]} expressions, found ${names.length}`);
    if (new Set(names).size !== names.length) throw new Error(`${cur.name}: duplicate expression names`);
    for (const n of names) if (!UNIFIED_EXPRESSIONS.includes(n)) throw new Error(`${cur.name}: "${n}" is not a Unified Expression`);
    cur.expressions = names;
  }
}

for (const m of modules) {
  if (!m.expressions) throw new Error(`${m.name}: no "Unified Expressions на выходе" section`);
  m.eyeClosed = eyeClosed.get(m.name) ?? [];
  eyeClosed.delete(m.name);
}
if (eyeClosed.size) throw new Error(`EyeClosed table lists unknown modules: ${[...eyeClosed.keys()].join(', ')}`);

// Rows: every Unified Expression in enum order, whether or not a module sets it.
const order = [...UNIFIED_EXPRESSIONS];

// Eye closing first (VRCFT lists Right before Left), when any module provides it.
for (const side of ['Left', 'Right']) {
  if (modules.some((m) => m.eyeClosed.some((v) => v[side.toLowerCase()].length))) order.unshift(`EyeClosed${side}`);
}

fs.writeFileSync(output, `${JSON.stringify({ source, order, modules }, null, 2)}\n`);
const unused = UNIFIED_EXPRESSIONS.filter((n) => !modules.some((m) => m.expressions.includes(n)));
console.log(`${modules.length} modules (${modules.filter((m) => m.eyeClosed.length).length} with EyeClosed), ${order.length} shapes`
  + ` (${unused.length} set by no module) -> ${path.relative(process.cwd(), output)}`);
