/** Anatomy and sculpting tips for Unified Expressions and Claire tongue shapes. */
export const REGIONS = {
  brows: { label: "Brows & Forehead", color: "#60a5fa" },
  eyes: { label: "Eyes & Eyelids", color: "#34d399" },
  cheeks: { label: "Cheeks", color: "#f472b6" },
  nose: { label: "Nose", color: "#fbbf24" },
  mouth: { label: "Lips & Mouth", color: "#fb7185" },
  jaw: { label: "Jaw & Chin", color: "#a78bfa" },
  tongue: { label: "Tongue", color: "#f87171" },
  other: { label: "Other", color: "#cbd5e1" },
};

export const REGION_GUIDES = {
  brows: { title: "Brow & Forehead Anatomy", text: "Frontalis lifts the brows; Corrugator and Procerus pull the inner brow toward the bridge and down. Slide skin over the skull instead of sinking it." },
  eyes: { title: "Eyelids & Orbital Anatomy", text: "Eyelids travel along the eyeball's curve. During a blink the upper lid makes most of the movement while the lower lid rises slightly." },
  cheeks: { title: "Cheek Anatomy", text: "Orbicularis oculi lifts the cheek in a squint. Buccinator expands the cheek during a puff while the lips stay sealed." },
  nose: { title: "Nose Anatomy", text: "A sneer lifts the nostril wing and upper nasolabial fold; keep the nasal bridge and tip mostly still." },
  mouth: { title: "Mouth & Orbicularis Oris", text: "Orbicularis oris works with radial muscles. Funnel, Pucker, Suck and lateral shifts are split into quadrants; test the combined result." },
  jaw: { title: "Jaw & Mandible Anatomy", text: "The mandible pivots at the joint near the ear, moving down and slightly back in an arc rather than straight down." },
  tongue: { title: "Tongue Anatomy & Claire ↔ VRCFT", text: "The tongue is a muscular hydrostat: protrusion, narrowing and flattening redistribute volume. Claire's Tip/Roll/Stretch/Wide/Narrow shapes differ from VRCFT parameters; map them in the VRCFT tab." },
};

const KNOWN = {
  BrowPinch: ["AU4", "Corrugator supercilii / Procerus", "Pulls the inner brow toward the bridge and slightly down.", "Focus on the inner brow and glabella; keep the outer brow independent."],
  BrowLowerer: ["AU4", "Orbicularis oculi", "Lowers the middle and outer brow.", "Follow the brow ridge and avoid pushing the eyelid into the eyeball."],
  BrowInnerUp: ["AU1", "Frontalis pars medialis", "Raises the inner edge of the brow.", "Lift the medial brow softly and open the eyelid crease slightly."],
  BrowOuterUp: ["AU2", "Frontalis pars lateralis", "Raises the outer part of the brow.", "Fade the deformation toward the temple; keep the inner eye corner still."],
  EyeClosed: ["AU43/45", "Orbicularis oculi", "Closes the eye by bringing the upper and lower lids together.", "Wrap the lids around the eyeball; inspect from a side view."],
  EyeWide: ["AU5", "Levator palpebrae superioris", "Widens the eye by raising the upper eyelid.", "Move the lid, not the eyebrow; preserve the eyeball clearance."],
  EyeSquint: ["AU6/7", "Orbicularis oculi", "Narrows the eye and raises the lower eyelid.", "Keep this focused on the lid; cheek lift is a separate shape."],
  CheekSquint: ["AU6", "Orbicularis oculi / Zygomaticus minor", "Raises the cheekbone and cheek during a smile.", "Round the cheek forward and upward beneath the eye."],
  CheekPuff: ["AU34", "Buccinator", "Inflates the cheek outward.", "Fade toward the cheekbone and jaw; keep the lips sealed."],
  NoseSneer: ["AU9", "Levator labii superioris alaeque nasi", "Raises the nostril wing and creates a fold.", "Keep the nasal bridge rigid and deform the nostril wing."],
  MouthCornerPull: ["AU12", "Zygomaticus major", "Pulls the mouth corner up and back toward the cheekbone.", "Pull around the dental arch, not just vertically."],
  MouthFrown: ["AU15", "Depressor anguli oris", "Lowers the mouth corner.", "Add a subtle crease toward the chin; avoid moving the whole jaw."],
  MouthStretch: ["AU20", "Risorius", "Pulls the mouth corner laterally.", "Pull laterally, distinct from the upward smile direction."],
  MouthUpperUp: ["AU10", "Levator labii superioris", "Raises the upper lip and exposes the teeth.", "Lift the lip beneath the nostril without distorting the nose tip."],
  MouthLowerDown: ["AU16", "Depressor labii inferioris", "Pulls the lower lip down.", "Move the lip itself; jaw opening is a separate shape."],
  MouthRaiser: ["AU17", "Mentalis / Orbicularis oris", "Raises and compresses the lip.", "Preserve lip volume and a smooth chin transition."],
  MouthPress: ["AU24", "Orbicularis oris", "Presses the upper and lower lips together.", "Flatten the vermilion border along the seal line."],
  MouthClosed: ["AU23/24", "Orbicularis oris", "Keeps the lips closed when the jaw opens.", "Test in combination with JawOpen to check the lip seal."],
  LipFunnel: ["AU22", "Orbicularis oris", "Pushes the lips forward into a funnel shape.", "Blend all four quadrants without a seam at the lip center."],
  LipPucker: ["AU18", "Orbicularis oris / Incisivus", "Draws the lips toward the center for a kiss.", "Narrow the mouth and push forward; compare with Funnel."],
  LipSuck: ["AU28", "Orbicularis oris", "Rolls the lip inward into the mouth.", "Roll the vermilion border inward around the teeth."],
  JawOpen: ["AU26/27", "Lateral pterygoid / Digastric", "Opens the mouth by rotating the lower jaw.", "Rotate around the TMJ in an arc, not as a straight translation."],
  JawLeft: ["AU30", "Pterygoid muscles", "Shifts the lower jaw left.", "Move the mandible and chin; keep the upper face still."],
  JawRight: ["AU30", "Pterygoid muscles", "Shifts the lower jaw right.", "Move the mandible and chin; keep the upper face still."],
  JawForward: ["AU29", "Lateral pterygoids", "Thrusts the lower jaw forward.", "Fade the forward translation toward the jaw joints."],
  TongueStretch: ["", "Genioglossus", "Protrudes the tongue forward (primary TongueOut driver).", "Advance the root and elongate the blade smoothly."],
  TongueIn: ["", "Hyoglossus / Styloglossus", "Retracts the tongue into the oral cavity.", "Use for gentle retraction or a swallow approximation."],
  TongueUp: ["", "Styloglossus / Superior longitudinal", "Lifts the tongue body toward the palate.", "Blend with TongueTipUp for a curled-up VRCFT shape."],
  TongueDown: ["", "Genioglossus / Hyoglossus", "Lowers the tongue body.", "Keep the tip smooth and avoid collapsing the tongue volume."],
  TongueTipUp: ["", "Superior longitudinal", "Curls the tongue tip upward.", "Create a clean arc at the tip without breaking the midline."],
  TongueTipDown: ["", "Inferior longitudinal", "Bends the tongue tip downward.", "Useful for a downward curl; keep the rest of the tongue stable."],
  TongueRollUp: ["", "Transverse / Vertical intrinsic muscles", "Raises the tongue edges into a groove.", "Raise lateral margins while preserving a median sulcus."],
  TongueRollLeft: ["", "Intrinsic tongue muscles", "Twists the tongue around its long axis to the left.", "Use gradual torsion along the tongue's forward axis."],
  TongueRollRight: ["", "Intrinsic tongue muscles", "Twists the tongue around its long axis to the right.", "Use gradual torsion along the tongue's forward axis."],
  TongueNarrow: ["", "Transversus linguae", "Narrows the tongue from the sides.", "Redistribute volume by slightly increasing vertical thickness."],
  TongueWide: ["", "Verticalis linguae", "Flattens and widens the tongue.", "Spread the tongue laterally while keeping the surface smooth."],
};

export function inferRegion(name) {
  const lower = name.toLowerCase();
  if (lower.includes("tongue")) return "tongue";
  if (lower.includes("brow")) return "brows";
  if (lower.includes("eye")) return "eyes";
  if (lower.includes("cheek")) return "cheeks";
  if (["nose", "sneer", "nostril"].some((part) => lower.includes(part))) return "nose";
  if (["jaw", "chin"].some((part) => lower.includes(part))) return "jaw";
  if (["mouth", "lip", "smile", "frown"].some((part) => lower.includes(part))) return "mouth";
  return "other";
}

function findKnown(name) {
  const exact = Object.keys(KNOWN).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
  if (exact) return KNOWN[exact];
  const key = Object.keys(KNOWN).sort((a, b) => b.length - a.length).find((candidate) => name.toLowerCase().startsWith(candidate.toLowerCase()));
  return key ? KNOWN[key] : null;
}

export function getAnatomyInfo(name) {
  const region = inferRegion(name);
  const meta = REGIONS[region] || REGIONS.other;
  const known = findKnown(name);
  return {
    name, region, regionLabel: meta.label, regionColor: meta.color,
    au: known?.[0] || "", muscles: known?.[1] || "Custom / supplementary shape",
    lineage: name.toLowerCase().startsWith("tongue") ? "Claire / VRCFT mapping" : "GLB Morph Target",
    summary: known ? known[2] : `Blendshape '${name}' affects '${meta.label.toLowerCase()}'. Use Heatmap and Vector RGB to inspect vertex displacement.`,
    sculptTip: known ? known[3] : "Enable Wireframe and Neutral Ghost to check topology at 1.0.",
  };
}