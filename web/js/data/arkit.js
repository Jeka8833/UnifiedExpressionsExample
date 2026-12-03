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
