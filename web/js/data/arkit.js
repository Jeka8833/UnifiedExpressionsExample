// ARKit (MediaPipe Face Landmarker category names) -> Unified Expressions base shapes.
// Mirrors src/blendshape_compiller/face/mappings.py (split groups + one-to-one mappings).

export const ARKIT_TO_UE = {
  browDownLeft: ['BrowPinchLeft', 'BrowLowererLeft'],
  browDownRight: ['BrowPinchRight', 'BrowLowererRight'],
  browInnerUp: ['BrowInnerUpLeft', 'BrowInnerUpRight'],
  browOuterUpLeft: ['BrowOuterUpLeft'],
  browOuterUpRight: ['BrowOuterUpRight'],

  cheekPuff: ['CheekPuffLeft', 'CheekPuffRight'],
  cheekSquintLeft: ['CheekSquintLeft'],
  cheekSquintRight: ['CheekSquintRight'],

  eyeBlinkLeft: ['EyeClosedLeft'],
  eyeBlinkRight: ['EyeClosedRight'],
  eyeLookDownLeft: ['EyeLookDownLeft'],
  eyeLookDownRight: ['EyeLookDownRight'],
  eyeLookInLeft: ['EyeLookInLeft'],
  eyeLookInRight: ['EyeLookInRight'],
  eyeLookOutLeft: ['EyeLookOutLeft'],
  eyeLookOutRight: ['EyeLookOutRight'],
  eyeLookUpLeft: ['EyeLookUpLeft'],
  eyeLookUpRight: ['EyeLookUpRight'],
  eyeSquintLeft: ['EyeSquintLeft'],
  eyeSquintRight: ['EyeSquintRight'],
  eyeWideLeft: ['EyeWideLeft'],
  eyeWideRight: ['EyeWideRight'],

  jawForward: ['JawForward'],
  jawLeft: ['JawLeft'],
  jawRight: ['JawRight'],
  jawOpen: ['JawOpen'],

  mouthClose: ['MouthClosed'],
  mouthFunnel: ['LipFunnelUpperLeft', 'LipFunnelUpperRight', 'LipFunnelLowerLeft', 'LipFunnelLowerRight'],
  mouthPucker: ['LipPuckerUpperLeft', 'LipPuckerUpperRight', 'LipPuckerLowerLeft', 'LipPuckerLowerRight'],
  mouthRollUpper: ['LipSuckUpperLeft', 'LipSuckUpperRight'],
  mouthRollLower: ['LipSuckLowerLeft', 'LipSuckLowerRight'],
  mouthLeft: ['MouthUpperLeft', 'MouthLowerLeft'],
  mouthRight: ['MouthUpperRight', 'MouthLowerRight'],
  mouthSmileLeft: ['MouthCornerPullLeft'],
  mouthSmileRight: ['MouthCornerPullRight'],
  mouthFrownLeft: ['MouthFrownLeft'],
  mouthFrownRight: ['MouthFrownRight'],
  mouthStretchLeft: ['MouthStretchLeft'],
  mouthStretchRight: ['MouthStretchRight'],
  mouthDimpleLeft: ['MouthDimpleLeft'],
  mouthDimpleRight: ['MouthDimpleRight'],
  mouthUpperUpLeft: ['MouthUpperUpLeft'],
  mouthUpperUpRight: ['MouthUpperUpRight'],
  mouthLowerDownLeft: ['MouthLowerDownLeft'],
  mouthLowerDownRight: ['MouthLowerDownRight'],
  mouthPressLeft: ['MouthPressLeft'],
  mouthPressRight: ['MouthPressRight'],
  mouthShrugUpper: ['MouthRaiserUpper'],
  mouthShrugLower: ['MouthRaiserLower'],

  noseSneerLeft: ['NoseSneerLeft'],
  noseSneerRight: ['NoseSneerRight'],
};

/** Unified Expressions name -> list of ARKit sources (for the info card). */
export const UE_TO_ARKIT = (() => {
  const out = {};
  for (const [ak, ues] of Object.entries(ARKIT_TO_UE)) {
    for (const ue of ues) (out[ue] ??= []).push(ak);
  }
  return out;
})();

export function swapLeftRight(name) {
  return name.replace(/Left|Right/g, (m) => (m === 'Left' ? 'Right' : 'Left'));
}

// ---------------------------------------------------------------------------- ARKit 52 shape set
// The official ARKit blendshape set (ARFaceAnchor.BlendShapeLocation), in Apple's documentation order.
// "ARKit 52" mode of the inspector builds each of them as the sum of the Unified Expressions shapes it
// was split into (the decomposition splits a shape into masked parts that add back up to it).

export const ARKIT_DOCS_URL = 'https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation';

export const ARKIT_52 = [
  'eyeBlinkLeft', 'eyeLookDownLeft', 'eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookUpLeft', 'eyeSquintLeft', 'eyeWideLeft',
  'eyeBlinkRight', 'eyeLookDownRight', 'eyeLookInRight', 'eyeLookOutRight', 'eyeLookUpRight', 'eyeSquintRight', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawRight', 'jawOpen',
  'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight',
  'mouthDimpleLeft', 'mouthDimpleRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthPressLeft', 'mouthPressRight', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthUpperUpLeft', 'mouthUpperUpRight',
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'noseSneerLeft', 'noseSneerRight',
  'tongueOut',
];

/** ARKit shape -> Unified Expressions shapes it is built from (the webcam mapping plus the tongue). */
export const ARKIT_SOURCES = { ...ARKIT_TO_UE, tongueOut: ['TongueOut'] };

for (const n of ARKIT_52) if (!ARKIT_SOURCES[n]) throw new Error(`ARKit shape without sources: ${n}`);

/** "ARKit 52" shape set for MorphRig: shapes in ARKIT_52 order, each the sum of its sources. */
export const ARKIT_SHAPE_SET = { id: 'arkit', order: ARKIT_52, sources: ARKIT_SOURCES };

// Short descriptions, keyed by the name without Left/Right ({side} -> "left"/"right").
const ARKIT_DESC = {
  eyeBlink: 'Closes the {side} eyelid.',
  eyeLookDown: 'The {side} eye looks down; the eyelids follow it.',
  eyeLookIn: 'The {side} eye looks toward the nose.',
  eyeLookOut: 'The {side} eye looks away from the nose.',
  eyeLookUp: 'The {side} eye looks up; the eyelids follow it.',
  eyeSquint: 'Tightens the {side} lower eyelid and the skin around the eye.',
  eyeWide: 'Opens the {side} eye wider than relaxed.',
  jawForward: 'Pushes the jaw forward.',
  jawLeft: 'Moves the jaw to the left.',
  jawRight: 'Moves the jaw to the right.',
  jawOpen: 'Opens the jaw (lower lip and chin follow).',
  mouthClose: 'Closes the lips while the jaw stays open. Only meaningful on top of jawOpen.',
  mouthFunnel: 'Both lips form an open "O" shape, pushed forward.',
  mouthPucker: 'Both lips contract and push forward into a closed pucker (kiss).',
  mouthLeft: 'Both lips move to the left.',
  mouthRight: 'Both lips move to the right.',
  mouthSmile: 'Pulls the {side} mouth corner up and back (smile).',
  mouthFrown: 'Pulls the {side} mouth corner down.',
  mouthDimple: 'Pulls the {side} mouth corner straight back.',
  mouthStretch: 'Stretches the {side} mouth corner sideways and down.',
  mouthRollLower: 'Rolls the lower lip in over the teeth.',
  mouthRollUpper: 'Rolls the upper lip in over the teeth.',
  mouthShrugLower: 'Pushes the lower lip and chin up (chin raiser).',
  mouthShrugUpper: 'Pushes the upper lip up and forward.',
  mouthPress: 'Presses the {side} half of the lips together.',
  mouthLowerDown: 'Pulls the {side} half of the lower lip down.',
  mouthUpperUp: 'Raises the {side} half of the upper lip.',
  browDown: 'Lowers the {side} brow and pulls it toward the nose.',
  browInnerUp: 'Raises the inner part of both brows.',
  browOuterUp: 'Raises the outer part of the {side} brow.',
  cheekPuff: 'Puffs both cheeks out.',
  cheekSquint: 'Raises the {side} cheek and squeezes the skin under the eye.',
  noseSneer: 'Raises the {side} side of the nose (sneer).',
  tongueOut: 'Sticks the tongue out.',
};

export function arkitDescription(name) {
  const m = /^(.*?)(Left|Right)?$/.exec(name);
  const text = ARKIT_DESC[name] ?? ARKIT_DESC[m[1]];
  return text ? text.replaceAll('{side}', (m[2] ?? '').toLowerCase()).replace(/\s{2,}/g, ' ') : null;
}
