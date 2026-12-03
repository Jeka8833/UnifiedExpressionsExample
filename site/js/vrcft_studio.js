/** Claire tongue to VRCFT Unified Expressions mapping helpers. */
export const TEST_CONDITIONS = { NONE: "NONE", JAW_OPEN: "JAW_OPEN", JAW_OPEN_TONGUE_OUT: "JAW_OPEN_TONGUE_OUT" };

export const VRCFT_TONGUE_PARAMS = [
  { name: "TongueOut", cond: TEST_CONDITIONS.JAW_OPEN },
  { name: "TongueUp", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueDown", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueRight", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueLeft", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueRoll", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueBendDown", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueCurlUp", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueSquish", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueFlat", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueTwistRight", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
  { name: "TongueTwistLeft", cond: TEST_CONDITIONS.JAW_OPEN_TONGUE_OUT },
].map((param) => ({ min: 0, def: 0, max: 1, ...param }));

export const DEFAULT_CLAIRE_MAPPING = {
  TongueOut: [{ target: "TongueStretch", weight: 1 }],
  TongueUp: [{ target: "TongueUp", weight: 0.75 }, { target: "TongueTipUp", weight: 0.35 }],
  TongueDown: [{ target: "TongueDown", weight: 0.75 }, { target: "TongueTipDown", weight: 0.35 }],
  TongueRight: [{ target: "TongueRight", weight: 0.7 }, { target: "TongueTipRight", weight: 0.4 }],
  TongueLeft: [{ target: "TongueLeft", weight: 0.7 }, { target: "TongueTipLeft", weight: 0.4 }],
  TongueRoll: [{ target: "TongueRollUp", weight: 1 }, { target: "TongueNarrow", weight: 0.25 }],
  TongueBendDown: [{ target: "TongueTipDown", weight: 0.75 }, { target: "TongueDown", weight: 0.35 }],
  TongueCurlUp: [{ target: "TongueTipUp", weight: 0.8 }, { target: "TongueUp", weight: 0.25 }],
  TongueSquish: [{ target: "TongueNarrow", weight: 1 }],
  TongueFlat: [{ target: "TongueWide", weight: 1 }],
  TongueTwistRight: [{ target: "TongueRollRight", weight: 1 }, { target: "TongueTipRight", weight: 0.15 }],
  TongueTwistLeft: [{ target: "TongueRollLeft", weight: 1 }, { target: "TongueTipLeft", weight: 0.15 }],
};

export function cloneDefaultMapping() {
  return JSON.parse(JSON.stringify(DEFAULT_CLAIRE_MAPPING));
}

export function resolveTargetName(wanted, availableNames) {
  if (!wanted || !availableNames?.length) return null;
  return availableNames.find((name) => name.toLowerCase() === wanted.toLowerCase()) || null;
}

export function evaluateVrcftMapping(values, mapping, availableTargets, clamp01 = true) {
  const out = Object.fromEntries(availableTargets.map((name) => [name, 0]));
  for (const [paramName, value] of Object.entries(values)) {
    for (const link of mapping[paramName] || []) {
      const target = resolveTargetName(link.target, availableTargets);
      if (target) out[target] += (Number(value) || 0) * (Number(link.weight) || 0);
    }
  }
  if (clamp01) for (const name of Object.keys(out)) out[name] = Math.max(-1, Math.min(1.5, out[name]));
  return out;
}

export function generateBlenderBakeScript(mapping) {
  const pyLines = VRCFT_TONGUE_PARAMS.map(({ name }) => {
    const links = (mapping[name] || []).filter((link) => link.target && Math.abs(Number(link.weight)) > 1e-6);
    const items = links.map((link) => `(${JSON.stringify(link.target)}, ${Number(link.weight).toFixed(4)})`).join(", ");
    return `    ${JSON.stringify(name)}: [${items}],`;
  });
  return `"""Generated FaceKit VRCFT tongue shape-key baker. Run with a tongue mesh active."""
import bpy

VRCFT_MAPPING = {
${pyLines.join("\n")}
}

def resolve_key(key_blocks, wanted):
    if wanted in key_blocks:
        return key_blocks[wanted]
    return next((key for key in key_blocks if key.name.lower() == wanted.lower()), None)

def bake_vrcft_tongue_shapes(obj):
    if not obj or obj.type != 'MESH' or not obj.data.shape_keys:
        raise RuntimeError("Select a mesh that already has Claire shape keys.")
    key_blocks = obj.data.shape_keys.key_blocks
    basis = key_blocks[0]
    count = len(obj.data.vertices)
    for vrcft_name, contributors in VRCFT_MAPPING.items():
        for key in key_blocks:
            key.value = 0.0
        deltas = [[0.0, 0.0, 0.0] for _ in range(count)]
        for source_name, weight in contributors:
            source = resolve_key(key_blocks, source_name)
            if source is None:
                print("[WARN] Missing source key:", source_name)
                continue
            for i in range(count):
                delta = source.data[i].co - basis.data[i].co
                for axis in range(3):
                    deltas[i][axis] += delta[axis] * weight
        target = resolve_key(key_blocks, vrcft_name) or obj.shape_key_add(name=vrcft_name, from_mix=False)
        for i in range(count):
            target.data[i].co = basis.data[i].co + type(basis.data[i].co)(*deltas[i])
        print("[OK] Baked", vrcft_name)

bake_vrcft_tongue_shapes(bpy.context.active_object)
`;
}