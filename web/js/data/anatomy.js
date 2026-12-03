// Anatomical reference for Unified Expressions (VRCFT) shapes, plus the Claire tongue source shapes.
// Descriptions follow https://docs.vrcft.io/docs/tutorial-avatars/tutorial-avatars-extras/unified-blendshapes
// (one obvious typo is fixed: MouthLowerDown pulls the lip *down*). Muscles / FACS codes / sculpt tips
// are general facial-anatomy guidance added for this inspector.
//
// Keys are base names without the Left/Right suffix. Templates: {side} -> "left"/"right", {Side} -> "Left"/"Right".

export const VRCFT_DOCS_URL =
  'https://docs.vrcft.io/docs/tutorial-avatars/tutorial-avatars-extras/unified-blendshapes';

export const REGIONS = [
  { id: 'brows', label: 'Brows' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'cheeks', label: 'Cheeks' },
  { id: 'nose', label: 'Nose' },
  { id: 'lips', label: 'Lips' },
  { id: 'jaw', label: 'Jaw' },
  { id: 'tongue', label: 'Tongue' },
  { id: 'other', label: 'Other' },
];

const E = {
  // ---------------------------------------------------------------- eyes
  EyeLookOut: {
    desc: '{Side} eye looks out.',
    muscles: ['Lateral rectus'],
    au: 'AU61 / AU62 (eyes turn left / right)',
    tip: 'Rotate the eyeball around its own center by ~25–30°. Only the lid margins and a little surrounding skin should follow the iris; keep the lids hugging the cornea without intersecting it.',
  },
  EyeLookIn: {
    desc: '{Side} eye looks in.',
    muscles: ['Medial rectus'],
    au: 'AU61 / AU62 (eyes turn left / right)',
    tip: 'Rotate the eyeball toward the nose (~25°). The inner corner skin compresses slightly; avoid moving the brow or cheek.',
  },
  EyeLookUp: {
    desc: '{Side} eye looks up.',
    muscles: ['Superior rectus', 'Inferior oblique'],
    au: 'AU63 (eyes up)',
    tip: 'Rotate the eye up ~20°. The upper lid rises with the iris (levator coupling) and the lower lid lifts slightly; brow stays put.',
  },
  EyeLookDown: {
    desc: '{Side} eye looks down.',
    muscles: ['Inferior rectus', 'Superior oblique'],
    au: 'AU64 (eyes down)',
    tip: 'Rotate the eye down ~25°. The upper lid follows the iris so no sclera appears above it; the lower lid drops and creases a little.',
  },
  EyeClosed: {
    desc: 'Closes the {side} eyelid.',
    muscles: ['Orbicularis oculi (palpebral part)', 'Levator palpebrae superioris (relaxing)'],
    au: 'AU43 (eyes closed) / AU45 (blink)',
    tip: 'The upper lid travels most of the way and meets the lower lid slightly below the iris midline. Keep the lash line a smooth arc and preserve lid thickness so it never penetrates the eyeball.',
  },
  EyeSquint: {
    desc: 'Squeezes the {side} eye socket muscles.',
    muscles: ['Orbicularis oculi (palpebral, pretarsal part)'],
    au: 'AU7 (lid tightener)',
    tip: 'Raise and straighten the lower lid and add a small bulge beneath it; the upper lid barely moves. Do not lift the cheek — that belongs to CheekSquint.',
  },
  EyeWide: {
    desc: '{Side} eyelid widens beyond relaxed.',
    muscles: ['Levator palpebrae superioris', 'Superior tarsal (Müller) muscle'],
    au: 'AU5 (upper lid raiser)',
    tip: 'Lift the upper lid to show sclera above the iris; the fold under the brow compresses. The lower lid stays mostly static.',
  },
  EyeDilation: {
    desc: 'Dilates the {side} eye pupil.',
    muscles: ['Dilator pupillae'],
    au: '—',
    tip: 'Scale the pupil geometry (or texture) up radially. No skin changes.',
  },
  EyeConstrict: {
    desc: 'Constricts the {side} eye pupil.',
    muscles: ['Sphincter pupillae'],
    au: '—',
    tip: 'Scale the pupil down radially. No skin changes.',
  },

  // ---------------------------------------------------------------- brows
  BrowPinch: {
    desc: '{Side} eyebrow pinches in.',
    muscles: ['Corrugator supercilii'],
    au: 'AU4 (brow lowerer, medial component)',
    tip: 'Pull the inner brow toward the midline and slightly down, forming vertical glabellar furrows ("11 lines"). The outer brow stays.',
  },
  BrowLowerer: {
    desc: 'Outer {side} eyebrow pulls down.',
    muscles: ['Depressor supercilii', 'Procerus', 'Orbicularis oculi (orbital part, lateral)'],
    au: 'AU4 (brow lowerer)',
    tip: 'Lower the brow mass toward the eye so the upper lid gets hooded; add horizontal wrinkles across the nasal root (procerus).',
  },
  BrowInnerUp: {
    desc: 'Inner {side} eyebrow pulls up.',
    muscles: ['Frontalis (medial part)'],
    au: 'AU1 (inner brow raiser)',
    tip: 'Lift only the inner third of the brow for an oblique "worried" slant; forehead wrinkles concentrate centrally and stay short.',
  },
  BrowOuterUp: {
    desc: 'Outer {side} eyebrow pulls up.',
    muscles: ['Frontalis (lateral part)'],
    au: 'AU2 (outer brow raiser)',
    tip: 'Lift the outer brow; wrinkles concentrate laterally on the forehead and the upper-lid skin stretches.',
  },

  // ---------------------------------------------------------------- nose
  NoseSneer: {
    desc: '{Side} side face sneers.',
    muscles: ['Levator labii superioris alaeque nasi'],
    au: 'AU9 (nose wrinkler)',
    tip: 'Raise the nostril wing and the top of the nasolabial fold, wrinkling the side of the nasal bridge. The upper lip lifts a little as a side effect.',
  },
  NasalDilation: {
    desc: '{Side} side nose canal dilates.',
    muscles: ['Nasalis (alar part)', 'Dilator naris'],
    au: 'AU38 (nostril dilator)',
    tip: 'Flare the alar rim outward and round the nostril opening; keep the nose tip still.',
  },
  NasalConstrict: {
    desc: '{Side} side nose canal constricts.',
    muscles: ['Nasalis (transverse part)', 'Depressor septi nasi'],
    au: 'AU39 (nostril compressor)',
    tip: 'Pinch the alar wing toward the septum, narrowing the nostril slit.',
  },

  // ---------------------------------------------------------------- cheeks
  CheekSquint: {
    desc: 'Raises the {side} side cheek.',
    muscles: ['Orbicularis oculi (orbital part)'],
    au: 'AU6 (cheek raiser)',
    tip: 'Push the malar fat pad up toward the lower lid, creating a bulge under the eye and crow\'s feet at the outer corner. The lower lid narrows from below.',
  },
  CheekPuff: {
    desc: 'Puffs the {side} side cheek.',
    muscles: ['Buccinator (relaxed, inflated by air)'],
    au: 'AU34 (puff)',
    tip: 'Inflate the cheek between the mouth corner and the masseter as a smooth balloon; lips stay sealed and stretch slightly.',
  },
  CheekSuck: {
    desc: 'Sucks in the {side} side cheek.',
    muscles: ['Buccinator'],
    au: 'AU35 (cheek suck)',
    tip: 'Pull the cheek inward between the teeth, deepening the hollow below the cheekbone; lips pucker slightly.',
  },

  // ---------------------------------------------------------------- jaw
  JawOpen: {
    desc: 'Opens jawbone.',
    muscles: ['Digastric', 'Lateral pterygoid', 'Geniohyoid', 'Mylohyoid'],
    au: 'AU26 (jaw drop) / AU27 (mouth stretch)',
    tip: 'Rotate the mandible around the TMJ pivot just in front of the ear, not around the chin. The chin moves down and back, lips part, corners stretch; teeth and tongue must follow the jaw.',
  },
  MouthClosed: {
    desc: 'Closes mouth (in relation to JawOpen).',
    muscles: ['Orbicularis oris'],
    au: 'Corrective: lips sealed over AU26',
    tip: 'Sculpt on top of JawOpen at 100%: bring the lips together while the jaw stays open. Verify that JawOpen + MouthClosed seals the lips exactly; on its own this shape should look broken.',
  },
  Jaw: {
    desc: 'Pushes jawbone {side}.',
    muscles: ['Lateral pterygoid (contralateral)', 'Medial pterygoid'],
    au: 'AU30 (jaw sideways)',
    tip: 'Translate the mandible sideways (~1 cm) with a slight yaw; lower lip and chin follow, the upper lip stays.',
  },
  JawForward: {
    desc: 'Pushes jawbone forwards.',
    muscles: ['Lateral pterygoid (bilateral)', 'Medial pterygoid'],
    au: 'AU29 (jaw thrust)',
    tip: 'Slide the mandible forward into an underbite; chin and lower lip protrude, the jawline under the ear tightens.',
  },
  JawBackward: {
    desc: 'Pulls jawbone backwards.',
    muscles: ['Temporalis (posterior fibres)', 'Digastric'],
    au: '—',
    tip: 'Retract the mandible slightly (overbite look); the chin recedes and the soft tissue under it bunches.',
  },
  JawClench: {
    desc: 'Flexes jaw muscles.',
    muscles: ['Masseter', 'Temporalis'],
    au: 'AU31 (jaw clencher)',
    tip: 'Bulge the masseter at the jaw angle and the temporalis at the temple. The jaw itself does not move.',
  },
  JawMandibleRaise: {
    desc: 'Raises jawbone.',
    muscles: ['Masseter', 'Temporalis', 'Medial pterygoid'],
    au: '—',
    tip: 'Lift the whole mandible a few millimetres (overclosure); lips compress and the chin moves up.',
  },

  // ---------------------------------------------------------------- lips
  LipSuckUpper: {
    desc: 'Upper {side} lip part tucks in the mouth.',
    muscles: ['Orbicularis oris (marginal part)'],
    au: 'AU28 (lip suck)',
    tip: 'Roll the red of the upper lip inward over the teeth until mostly hidden; the skin above the lip stretches flat.',
  },
  LipSuckLower: {
    desc: 'Lower {side} lip part tucks in the mouth.',
    muscles: ['Orbicularis oris (marginal part)'],
    au: 'AU28 (lip suck)',
    tip: 'Roll the lower lip inward over the lower teeth; the chin skin stretches and the labiomental fold flattens.',
  },
  LipSuckCorner: {
    desc: '{Side} lip corner folds into the mouth.',
    muscles: ['Buccinator', 'Orbicularis oris'],
    au: 'AU28 (partial)',
    tip: 'Fold just the corner inward; the cheek next to it dimples slightly.',
  },
  LipFunnelUpper: {
    desc: 'Upper {side} lip part pushes into a funnel.',
    muscles: ['Orbicularis oris (peripheral part)', 'Incisivus labii superioris'],
    au: 'AU22 (lip funneler)',
    tip: 'Flare the lip forward and outward so the red faces forward, opening an "O" tunnel; corners move inward. Unlike Pucker, the lips part.',
  },
  LipFunnelLower: {
    desc: 'Lower {side} lip part pushes into a funnel.',
    muscles: ['Orbicularis oris (peripheral part)', 'Incisivus labii inferioris'],
    au: 'AU22 (lip funneler)',
    tip: 'Evert the lower lip forward and down into the funnel shape; keep it symmetric with the upper funnel so they combine cleanly.',
  },
  LipPuckerUpper: {
    desc: 'Upper {side} lip part pushes outward.',
    muscles: ['Orbicularis oris', 'Incisivus labii superioris'],
    au: 'AU18 (lip pucker)',
    tip: 'Push the lip forward and gather the corners toward the center into a kiss shape with fine radial wrinkles; the lips stay closed.',
  },
  LipPuckerLower: {
    desc: 'Lower {side} lip part pushes outward.',
    muscles: ['Orbicularis oris', 'Incisivus labii inferioris', 'Mentalis'],
    au: 'AU18 (lip pucker)',
    tip: 'Push the lower lip forward and toward the center; the chin skin follows slightly.',
  },

  // ---------------------------------------------------------------- mouth
  MouthUpperUp: {
    desc: 'Upper {side} part of the lip pulls up.',
    muscles: ['Levator labii superioris'],
    au: 'AU10 (upper lip raiser)',
    tip: 'Lift the upper lip lateral to the philtrum to expose the canine and deepen the nasolabial fold. The philtrum center moves less.',
  },
  MouthLowerDown: {
    desc: 'Lower {side} part of the lip pulls down.',
    muscles: ['Depressor labii inferioris'],
    au: 'AU16 (lower lip depressor)',
    tip: 'Pull the lower lip down and slightly outward, exposing the lower teeth; chin skin compresses below.',
  },
  MouthUpperDeepen: {
    desc: 'Upper {side} lip part pushes in the cheek.',
    muscles: ['Zygomaticus minor'],
    au: 'AU11 (nasolabial deepener)',
    tip: 'Deepen the middle of the nasolabial fold and pull the upper lip slightly up and out.',
  },
  MouthUpper: {
    desc: 'Moves upper lip {side}.',
    muscles: ['Orbicularis oris', 'Levator labii superioris / zygomaticus minor (one side)'],
    au: '— (ARKit mouthLeft / mouthRight, upper half)',
    tip: 'Slide the whole upper lip sideways along the teeth; the philtrum shifts and the opposite corner stretches.',
  },
  MouthLower: {
    desc: 'Moves lower lip {side}.',
    muscles: ['Orbicularis oris', 'Depressor anguli oris / risorius (one side)'],
    au: '— (ARKit mouthLeft / mouthRight, lower half)',
    tip: 'Slide the lower lip sideways along the teeth; chin skin follows a little.',
  },
  MouthCornerPull: {
    desc: '{Side} lip corner pulls diagonally up and out.',
    muscles: ['Zygomaticus major'],
    au: 'AU12 (lip corner puller)',
    tip: 'Pull the corner toward the cheekbone, deepen the nasolabial fold and push the cheek up slightly. This is the core smile shape.',
  },
  MouthCornerSlant: {
    desc: '{Side} corner lip slants up.',
    muscles: ['Levator anguli oris'],
    au: 'AU13 (sharp lip puller)',
    tip: 'Raise the corner more vertically than CornerPull, with less lateral motion; the lip line becomes a narrow upturned point.',
  },
  MouthFrown: {
    desc: '{Side} corner lip pulls down.',
    muscles: ['Depressor anguli oris (triangularis)'],
    au: 'AU15 (lip corner depressor)',
    tip: 'Pull the corner straight down; a soft bulge appears lateral to the chin and the lip line curves downward.',
  },
  MouthStretch: {
    desc: '{Side} corner lip pulls out and down.',
    muscles: ['Risorius', 'Platysma'],
    au: 'AU20 (lip stretcher)',
    tip: 'Stretch the corner laterally and slightly down, flattening the lips against the teeth; the neck may tense.',
  },
  MouthDimple: {
    desc: '{Side} lip corner is pulled backwards.',
    muscles: ['Buccinator'],
    au: 'AU14 (dimpler)',
    tip: 'Pull the corner straight back into the cheek to form a dimple; lips tighten against the teeth.',
  },
  MouthRaiserUpper: {
    desc: 'Raises and slightly pushes out the upper mouth.',
    muscles: ['Orbicularis oris', 'Mentalis (secondary)'],
    au: 'AU17 (upper component; ARKit mouthShrugUpper)',
    tip: 'Lift and slightly protrude the upper lip as the lower lip pushes against it; the philtrum shortens.',
  },
  MouthRaiserLower: {
    desc: 'Raises and slightly pushes out the lower mouth.',
    muscles: ['Mentalis'],
    au: 'AU17 (chin raiser)',
    tip: 'Push the chin boss up and the lower lip up and out; the chin skin gets an "orange peel" dimpling.',
  },
  MouthPress: {
    desc: '{Side} side lips press and flatten together vertically.',
    muscles: ['Orbicularis oris', 'Mentalis'],
    au: 'AU24 (lip presser)',
    tip: 'Compress the red of the lips into a thinner line without moving the corners much; preserve volume by bulging slightly above and below.',
  },
  MouthTightener: {
    desc: '{Side} side lips squeeze together horizontally.',
    muscles: ['Orbicularis oris'],
    au: 'AU23 (lip tightener)',
    tip: 'Narrow and roll the lips slightly inward along their length; the mouth width shrinks a little.',
  },

  // ---------------------------------------------------------------- throat & neck
  SoftPalateClose: {
    desc: 'Inner mouth throat closes.',
    muscles: ['Levator veli palatini', 'Tensor veli palatini'],
    au: '—',
    tip: 'Raise the soft palate to seal off the nasopharynx. Unused by all VRCFT interfaces.',
  },
  ThroatSwallow: {
    desc: "The Adam's apple visibly swallows.",
    muscles: ['Suprahyoid group', 'Thyrohyoid', 'Pharyngeal constrictors'],
    au: '—',
    tip: 'Move the laryngeal prominence up and slightly forward. Unused by all VRCFT interfaces.',
  },
  NeckFlex: {
    desc: '{Side} side neck visibly flexes.',
    muscles: ['Platysma', 'Sternocleidomastoid'],
    au: 'AU21 (neck tightener)',
    tip: 'Show platysma bands and the SCM ridge on one side. Unused by all VRCFT interfaces.',
  },

  // ---------------------------------------------------------------- VRCFT tongue parameters
  TongueOut: {
    region: 'tongue',
    desc: 'Tongue visibly sticks out of the mouth.',
    muscles: ['Genioglossus (posterior fibres)', 'Transverse & vertical intrinsics (narrow & lengthen)'],
    au: 'AU19 (tongue show)',
    tip: 'Push the tongue forward past the lips, narrowing and thinning it as it extends. Keep the root anchored at the hyoid.',
  },
  TongueUp: {
    region: 'tongue',
    desc: 'Tongue points up.',
    muscles: ['Superior longitudinal', 'Styloglossus', 'Palatoglossus'],
    au: '— (combine with AU19)',
    tip: 'Bend the front third upward; usually evaluated together with TongueOut, so check the shape at TongueOut = 1.',
  },
  TongueDown: {
    region: 'tongue',
    desc: 'Tongue points down.',
    muscles: ['Inferior longitudinal', 'Hyoglossus', 'Genioglossus'],
    au: '— (combine with AU19)',
    tip: 'Bend the tip toward the chin; check it with TongueOut = 1 so it does not intersect the lower lip.',
  },
  TongueRight: {
    region: 'tongue',
    desc: 'Tongue points right.',
    muscles: ['Genioglossus & styloglossus (one side)', 'Longitudinal intrinsics (one side)'],
    au: '—',
    tip: 'Swing the tip to the right; the body curves smoothly rather than hinging.',
  },
  TongueLeft: {
    region: 'tongue',
    desc: 'Tongue points left.',
    muscles: ['Genioglossus & styloglossus (one side)', 'Longitudinal intrinsics (one side)'],
    au: '—',
    tip: 'Mirror of TongueRight; keep both extremes symmetric.',
  },
  TongueRoll: {
    region: 'tongue',
    desc: 'Sides of the tongue funnel, creating a "hotdog" shape.',
    muscles: ['Transverse intrinsic', 'Superior longitudinal (lateral fibres)'],
    au: '—',
    tip: 'Curl both lateral edges upward toward the midline into a tube; the center line drops slightly. The Claire source set has no edge-curl shape, so the default mapping only approximates it with tongueNarrow — sculpt a dedicated shape for a true roll.',
  },
  TongueBendDown: {
    region: 'tongue',
    desc: 'Tongue arches up then down inside the mouth.',
    muscles: ['Inferior longitudinal', 'Genioglossus (anterior fibres)'],
    au: '—',
    tip: 'Raise the dorsum toward the palate while the tip presses down behind the lower teeth.',
  },
  TongueCurlUp: {
    region: 'tongue',
    desc: 'Tongue arches down then up inside the mouth.',
    muscles: ['Superior longitudinal'],
    au: '—',
    tip: 'Lower the dorsum and curl the tip up and back toward the palate (retroflex).',
  },
  TongueSquish: {
    region: 'tongue',
    desc: 'Tongue squishes together and thickens.',
    muscles: ['Transverse intrinsic'],
    au: '—',
    tip: 'Narrow the tongue and gain height to preserve volume.',
  },
  TongueFlat: {
    region: 'tongue',
    desc: 'Tongue flattens and thins out.',
    muscles: ['Vertical intrinsic'],
    au: '—',
    tip: 'Widen and thin the tongue so the edges touch the molars; preserve volume.',
  },
  TongueTwistRight: {
    region: 'tongue',
    desc: 'Tongue tip rotates clockwise, with the rest following gradually.',
    muscles: ['Asymmetric longitudinal & transverse intrinsics'],
    au: '—',
    tip: 'Rotate the tip around the tongue axis; the twist should fade out toward the root.',
  },
  TongueTwistLeft: {
    region: 'tongue',
    desc: 'Tongue tip rotates counter-clockwise, with the rest following gradually.',
    muscles: ['Asymmetric longitudinal & transverse intrinsics'],
    au: '—',
    tip: 'Mirror of TongueTwistRight.',
  },

  // ---------------------------------------------------------------- Claire tongue source shapes (exact names)
  tongueDown: { region: 'tongue', source: true, desc: 'Lowers the tongue body toward the floor of the mouth and thins it slightly.', muscles: ['Hyoglossus', 'Inferior longitudinal'], au: '—', tip: 'Used by TongueDown and TongueFlat in the default mapping.' },
  tongueIn: { region: 'tongue', source: true, desc: 'Retracts the tongue back toward the pharynx.', muscles: ['Styloglossus', 'Hyoglossus'], au: '—', tip: 'Not used by the default mapping; useful as a negative counterpart of TongueOut.' },
  tongueLeft: { region: 'tongue', source: true, desc: "Swings the whole tongue toward the character's left (+X).", muscles: ['Genioglossus & styloglossus (one side)'], au: '—', tip: 'Noticeably stronger than tongueRight in this asset, so the default mapping uses a lower weight.' },
  tongueRight: { region: 'tongue', source: true, desc: "Swings the whole tongue toward the character's right (−X).", muscles: ['Genioglossus & styloglossus (one side)'], au: '—', tip: 'Paired with tongueTipRight for TongueRight.' },
  tongueNarrow: { region: 'tongue', source: true, desc: 'Narrows the tongue and thickens it slightly.', muscles: ['Transverse intrinsic'], au: '—', tip: 'Base for TongueSquish and the approximation of TongueRoll.' },
  tongueWide: { region: 'tongue', source: true, desc: 'Widens the tongue and flattens it slightly.', muscles: ['Vertical intrinsic'], au: '—', tip: 'Base for TongueFlat.' },
  tongueRollUp: { region: 'tongue', source: true, desc: 'Curls the tip up and back, raising the front of the tongue.', muscles: ['Superior longitudinal'], au: '—', tip: 'Closest match for TongueCurlUp.' },
  tongueRollDown: { region: 'tongue', source: true, desc: 'Bunches the tongue back: the middle arches up while the tip retracts.', muscles: ['Inferior longitudinal', 'Genioglossus'], au: '—', tip: 'Closest match for TongueBendDown.' },
  tongueRollLeft: { region: 'tongue', source: true, desc: 'Twists the tongue around its long axis and thickens it (one direction).', muscles: ['Asymmetric intrinsics'], au: '—', tip: 'Used for TongueTwistLeft. Do not mix it with tongueRollRight: averaging two opposite rotations collapses the tip into a thin spike.' },
  tongueRollRight: { region: 'tongue', source: true, desc: 'Twists the tongue around its long axis and thickens it (other direction).', muscles: ['Asymmetric intrinsics'], au: '—', tip: 'Used for TongueTwistRight. Do not mix it with tongueRollLeft (the tip collapses).' },
  tongueStretch: { region: 'tongue', source: true, desc: 'Extends the tongue forward out of the mouth (~3 cm at the tip).', muscles: ['Genioglossus (posterior fibres)'], au: 'AU19 (tongue show)', tip: 'Drives TongueOut.' },
  tongueTipDown: { region: 'tongue', source: true, desc: 'Bends only the tip downward.', muscles: ['Inferior longitudinal'], au: '—', tip: 'Main component of TongueDown.' },
  tongueTipUp: { region: 'tongue', source: true, desc: 'Bends only the tip upward.', muscles: ['Superior longitudinal'], au: '—', tip: 'Main component of TongueUp.' },
  tongueTipLeft: { region: 'tongue', source: true, desc: "Bends only the tip toward the character's left.", muscles: ['Longitudinal intrinsics (one side)'], au: '—', tip: 'Secondary component of TongueLeft.' },
  tongueTipRight: { region: 'tongue', source: true, desc: "Bends only the tip toward the character's right.", muscles: ['Longitudinal intrinsics (one side)'], au: '—', tip: 'Secondary component of TongueRight.' },
  tongueUp: { region: 'tongue', source: true, desc: 'Raises the whole tongue body toward the palate.', muscles: ['Styloglossus', 'Palatoglossus'], au: '—', tip: 'Secondary component of TongueUp.' },
};

const SIDE_RE = /^(.*?)(Left|Right|_L|_R|\.L|\.R|_l|_r)$/;

export function splitSide(name) {
  const m = SIDE_RE.exec(name);
  if (!m || !m[1]) return { base: name, side: null };
  const s = m[2].toLowerCase();
  return { base: m[1], side: s.includes('l') ? 'left' : 'right' };
}

export function regionOf(name) {
  const n = name.toLowerCase();
  if (n.startsWith('tongue')) return 'tongue';
  if (n.startsWith('brow')) return 'brows';
  if (n.startsWith('eye')) return 'eyes';
  if (n.startsWith('cheek')) return 'cheeks';
  if (n.startsWith('nose') || n.startsWith('nasal')) return 'nose';
  if (n.startsWith('jaw') || n.startsWith('mouthclose')) return 'jaw';
  if (n.startsWith('lip') || n.startsWith('mouth')) return 'lips';
  return 'other';
}

function fill(text, side) {
  if (!text) return text;
  const s = side ?? '';
  const S = s ? s[0].toUpperCase() + s.slice(1) : '';
  return text.replaceAll('{side}', s).replaceAll('{Side}', S).replace(/\s{2,}/g, ' ').trim();
}

/** Anatomy info for a morph target name, or a generic stub. */
export function anatomyOf(name) {
  let entry = E[name];
  let side = null;
  if (!entry) {
    const sp = splitSide(name);
    entry = E[sp.base];
    side = sp.side;
  }
  const region = entry?.region ?? regionOf(name);
  if (!entry) {
    return { known: false, region, side: splitSide(name).side, desc: null, muscles: [], au: '—', tip: null };
  }
  return {
    known: true,
    region,
    side,
    source: !!entry.source,
    desc: fill(entry.desc, side),
    muscles: entry.muscles ?? [],
    au: entry.au ?? '—',
    tip: fill(entry.tip, side),
  };
}
