# VRCFT composite blendshapes: exact formulas

Reference for agents and tools. It lists every output parameter that VRCFaceTracking (VRCFT) **computes** from
several module values, with the formula written **only in values a tracking module can set**.

- Source of truth: `VRCFaceTracking.Core/Params/Expressions/` in the VRCFaceTracking repository, commit `d5da2e3`.
- Which module sets which input: [`vrcft-modules.md`](vrcft-modules.md).
- If that code changes, the code wins: re-check this file against it.

## Rules

1. **The right-hand side contains module inputs only** (listed in "Module inputs"). No formula refers to another
   composite: intermediate VRCFT shapes such as `MouthSmileLeft`, `BrowDownLeft` or `MouthPout` are already expanded.
   Keep it that way when you edit this file or copy a formula.
2. **A composite cannot be set by a module.** `v2/MouthSmileLeft`, `v2/BrowDownLeft`, `v2/EyeClosedLeft`,
   `v2/SmileSad` and so on are outputs. To change one, change its inputs.
3. **The same word can be both an input and a legacy output.** In a Formula cell `JawOpen` is always the module input;
   in a Parameter cell of a legacy table it is the output. Never substitute one for the other (see "Name collisions").
4. Formulas are not clamped unless they say so. Do not add a clamp.

## Notation

- Parameter names are what follows `/avatar/parameters/`. `v2/...` is the current set; names without a prefix are legacy (v1).
- `Left` / `Right` are the tracked person's own sides.
- `max`, `min` and `pow(base, exponent)` are the usual functions; `clamp(x, a, b) = min(b, max(a, x))`;
  `select(c, a, b)` is `a` if `c` is true, otherwise `b`.
- **Range** is the exact output range when shapes and openness are in `[0, 1]` and gaze is in `[-1, 1]`.
  VRCFT does not clamp these inputs before evaluating the formulas.

## Module inputs

**Expression shapes** (88), `UnifiedExpressions` enum, C#: `Shapes[(int)UnifiedExpressions.X].Weight`. Each is also sent unchanged as `v2/<name>`.

```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight,
BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, NasalDilationRight,
NasalDilationLeft, NasalConstrictRight, NasalConstrictLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight,
CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, JawBackward, JawClench,
JawMandibleRaise, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft,
LipSuckCornerRight, LipSuckCornerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight,
LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft,
MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight,
NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight,
MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft,
MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft,
MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft,
TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp,
TongueSquish, TongueFlat, TongueTwistRight, TongueTwistLeft, SoftPalateClose, ThroatSwallow, NeckFlexRight,
NeckFlexLeft
```

**Eye values** are not expressions; modules write them to the `Eye` struct. Names used in this file:

| Name here | C# field | Unit |
|---|---|---|
| `EyeOpennessLeft`, `EyeOpennessRight` | `Eye.Left.Openness`, `Eye.Right.Openness` | 0 = closed, 1 = open |
| `GazeLeftX`, `GazeLeftY`, `GazeRightX`, `GazeRightY` | `Eye.Left.Gaze.x` / `.y`, `Eye.Right.Gaze.x` / `.y` | +x = right, +y = up |
| `PupilLeftMm`, `PupilRightMm` | `Eye.Left.PupilDiameter_MM`, `Eye.Right.PupilDiameter_MM` | mm |

`EyeClosedLeft` / `EyeClosedRight` are **not** inputs. This repository's face model has shapes with those names; drive them with
`1 - EyeOpennessLeft` and `1 - EyeOpennessRight`.

**Inputs that no known module sets.** A module may legally write these, but none of the 21 modules in `vrcft-modules.md` does, so in practice they stay 0:
`NasalDilationRight`, `NasalDilationLeft`, `NasalConstrictRight`, `NasalConstrictLeft`, `JawBackward`, `JawClench`, `JawMandibleRaise`, `LipSuckCornerRight`, `LipSuckCornerLeft`, `SoftPalateClose`, `ThroatSwallow`, `NeckFlexRight`, `NeckFlexLeft`.
Only `JawBackward` appears in a composite: with current modules `v2/JawZ` equals `JawForward` and never goes negative.

**Inputs used by no composite** (sent only as their own `v2/<name>`):
`NasalDilationRight`, `NasalDilationLeft`, `NasalConstrictRight`, `NasalConstrictLeft`, `JawClench`, `JawMandibleRaise`, `LipSuckCornerRight`, `LipSuckCornerLeft`, `MouthUpperDeepenRight`, `MouthUpperDeepenLeft`, `MouthRaiserUpper`, `TongueRoll`, `TongueTwistRight`, `TongueTwistLeft`, `SoftPalateClose`, `ThroatSwallow`, `NeckFlexRight`, `NeckFlexLeft`.

## v2 composites

### Simplified shapes

Source: `UnifiedSimpleExpressions.cs`. These eight are used inside other VRCFT formulas; below they are always expanded.

| Parameter | Formula | Range |
|---|---|---|
| `v2/BrowUpLeft` | `0.6 * BrowOuterUpLeft + 0.4 * BrowInnerUpLeft` | [0, 1] |
| `v2/BrowUpRight` | `0.6 * BrowOuterUpRight + 0.4 * BrowInnerUpRight` | [0, 1] |
| `v2/BrowDownLeft` | `0.75 * BrowLowererLeft + 0.25 * BrowPinchLeft` | [0, 1] |
| `v2/BrowDownRight` | `0.75 * BrowLowererRight + 0.25 * BrowPinchRight` | [0, 1] |
| `v2/MouthSmileLeft` | `0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft` | [0, 1] |
| `v2/MouthSmileRight` | `0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight` | [0, 1] |
| `v2/MouthSadLeft` | `max(MouthFrownLeft, MouthStretchLeft)` | [0, 1] |
| `v2/MouthSadRight` | `max(MouthFrownRight, MouthStretchRight)` | [0, 1] |

### Eyes

Source for this and the following v2 tables: `UnifiedExpressionsParameters.cs`. `v2/EyeWide`, `v2/EyeSquint` and `v2/EyesSquint` use the maximum, not the average.

| Parameter | Formula | Range |
|---|---|---|
| `v2/EyeX` | `(GazeLeftX + GazeRightX) / 2` | [-1, 1] |
| `v2/EyeY` | `(GazeLeftY + GazeRightY) / 2` | [-1, 1] |
| `v2/EyeLeftX` | `GazeLeftX` | [-1, 1] |
| `v2/EyeLeftY` | `GazeLeftY` | [-1, 1] |
| `v2/EyeRightX` | `GazeRightX` | [-1, 1] |
| `v2/EyeRightY` | `GazeRightY` | [-1, 1] |
| `v2/EyeOpenLeft` | `EyeOpennessLeft` | [0, 1] |
| `v2/EyeOpenRight` | `EyeOpennessRight` | [0, 1] |
| `v2/EyeOpen` | `(EyeOpennessLeft + EyeOpennessRight) / 2` | [0, 1] |
| `v2/EyeClosedLeft` | `1 - EyeOpennessLeft` | [0, 1] |
| `v2/EyeClosedRight` | `1 - EyeOpennessRight` | [0, 1] |
| `v2/EyeClosed` | `1 - (EyeOpennessLeft + EyeOpennessRight) / 2` | [0, 1] |
| `v2/EyeWide` | `max(EyeWideLeft, EyeWideRight)` | [0, 1] |
| `v2/EyeLidLeft` | `0.75 * EyeOpennessLeft + 0.25 * EyeWideLeft` | [0, 1] |
| `v2/EyeLidRight` | `0.75 * EyeOpennessRight + 0.25 * EyeWideRight` | [0, 1] |
| `v2/EyeLid` | `0.375 * (EyeOpennessLeft + EyeOpennessRight) + 0.125 * (EyeWideLeft + EyeWideRight)` | [0, 1] |
| `v2/EyeSquint` | `max(EyeSquintLeft, EyeSquintRight)` | [0, 1] |
| `v2/EyesSquint` | `max(EyeSquintLeft, EyeSquintRight)` | [0, 1] |

### Pupils

`v2/PupilDiameter*` are the diameter in centimetres (mm * 0.1), not normalized.

| Parameter | Formula |
|---|---|
| `v2/PupilDiameterLeft` | `0.1 * PupilLeftMm` |
| `v2/PupilDiameterRight` | `0.1 * PupilRightMm` |
| `v2/PupilDiameter` | `0.05 * (PupilLeftMm + PupilRightMm)` |

`v2/PupilDilation` (and legacy `EyesDilation`, same value) depends on history. It is the average diameter normalized by the
smallest and largest averages seen so far:

```
state: lo = 999, hi = 0, prevLeft = 0, prevRight = 0

d = (PupilLeftMm + PupilRightMm) / 2
if PupilLeftMm != prevLeft or PupilRightMm != prevRight:
    if d > hi:      hi = d
    else if d < lo: lo = d          # "else": one sample never updates both
    prevLeft, prevRight = PupilLeftMm, PupilRightMm
PupilDilation = 0.5 if hi == lo == d else (d - lo) / (hi - lo)
```

Without pupil data (both diameters 0) the result is 1, not 0.5, because `(0 - 999) / (0 - 999) = 1`.
A module can also overwrite `lo` and `hi` itself (`Eye._minDilation`, `Eye._maxDilation`).

### Brows

`v2/BrowExpression*`: -1 = angry, +1 = worried. Its raise part weights inner and outer 0.5 / 0.5, unlike `v2/BrowUp*` (0.4 / 0.6).

| Parameter | Formula | Range |
|---|---|---|
| `v2/BrowUp` | `0.3 * (BrowOuterUpLeft + BrowOuterUpRight) + 0.2 * (BrowInnerUpLeft + BrowInnerUpRight)` | [0, 1] |
| `v2/BrowDown` | `0.375 * (BrowLowererLeft + BrowLowererRight) + 0.125 * (BrowPinchLeft + BrowPinchRight)` | [0, 1] |
| `v2/BrowInnerUp` | `(BrowInnerUpLeft + BrowInnerUpRight) / 2` | [0, 1] |
| `v2/BrowOuterUp` | `(BrowOuterUpLeft + BrowOuterUpRight) / 2` | [0, 1] |
| `v2/BrowExpressionLeft` | `min(1, (BrowInnerUpLeft + BrowOuterUpLeft) / 2) - (0.75 * BrowLowererLeft + 0.25 * BrowPinchLeft)` | [-1, 1] |
| `v2/BrowExpressionRight` | `min(1, (BrowInnerUpRight + BrowOuterUpRight) / 2) - (0.75 * BrowLowererRight + 0.25 * BrowPinchRight)` | [-1, 1] |
| `v2/BrowExpression` | `(min(1, (BrowInnerUpLeft + BrowOuterUpLeft) / 2) + min(1, (BrowInnerUpRight + BrowOuterUpRight) / 2)) / 2 - 0.375 * (BrowLowererLeft + BrowLowererRight) - 0.125 * (BrowPinchLeft + BrowPinchRight)` | [-1, 1] |

### Jaw and cheeks

| Parameter | Formula | Range |
|---|---|---|
| `v2/JawX` | `JawRight - JawLeft` | [-1, 1] |
| `v2/JawZ` | `JawForward - JawBackward` | [-1, 1] |
| `v2/CheekSquint` | `(CheekSquintLeft + CheekSquintRight) / 2` | [0, 1] |
| `v2/CheekPuffSuckLeft` | `CheekPuffLeft - CheekSuckLeft` | [-1, 1] |
| `v2/CheekPuffSuckRight` | `CheekPuffRight - CheekSuckRight` | [-1, 1] |
| `v2/CheekPuffSuck` | `(CheekPuffLeft + CheekPuffRight - CheekSuckLeft - CheekSuckRight) / 2` | [-1, 1] |
| `v2/CheekSuck` | `(CheekSuckLeft + CheekSuckRight) / 2` | [0, 1] |

### Lips

| Parameter | Formula | Range |
|---|---|---|
| `v2/LipSuckUpper` | `(LipSuckUpperLeft + LipSuckUpperRight) / 2` | [0, 1] |
| `v2/LipSuckLower` | `(LipSuckLowerLeft + LipSuckLowerRight) / 2` | [0, 1] |
| `v2/LipSuck` | `(LipSuckUpperLeft + LipSuckUpperRight + LipSuckLowerLeft + LipSuckLowerRight) / 4` | [0, 1] |
| `v2/LipFunnelUpper` | `(LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [0, 1] |
| `v2/LipFunnelLower` | `(LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [0, 1] |
| `v2/LipFunnel` | `(LipFunnelUpperLeft + LipFunnelUpperRight + LipFunnelLowerLeft + LipFunnelLowerRight) / 4` | [0, 1] |
| `v2/LipPuckerUpper` | `(LipPuckerUpperLeft + LipPuckerUpperRight) / 2` | [0, 1] |
| `v2/LipPuckerLower` | `(LipPuckerLowerLeft + LipPuckerLowerRight) / 2` | [0, 1] |
| `v2/LipPuckerLeft` | `(LipPuckerUpperLeft + LipPuckerLowerLeft) / 2` | [0, 1] |
| `v2/LipPuckerRight` | `(LipPuckerUpperRight + LipPuckerLowerRight) / 2` | [0, 1] |
| `v2/LipPucker` | `(LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [0, 1] |
| `v2/LipSuckFunnelUpper` | `(LipSuckUpperLeft + LipSuckUpperRight - LipFunnelUpperLeft - LipFunnelUpperRight) / 2` | [-1, 1] |
| `v2/LipSuckFunnelUpperLeft` | `LipSuckUpperLeft - LipFunnelUpperLeft` | [-1, 1] |
| `v2/LipSuckFunnelUpperRight` | `LipSuckUpperRight - LipFunnelUpperRight` | [-1, 1] |
| `v2/LipSuckFunnelLower` | `(LipSuckLowerLeft + LipSuckLowerRight - LipFunnelLowerLeft - LipFunnelLowerRight) / 2` | [-1, 1] |
| `v2/LipSuckFunnelLowerLeft` | `LipSuckLowerLeft - LipFunnelLowerLeft` | [-1, 1] |
| `v2/LipSuckFunnelLowerRight` | `LipSuckLowerRight - LipFunnelLowerRight` | [-1, 1] |

### Mouth and nose

| Parameter | Formula | Range |
|---|---|---|
| `v2/MouthUpperX` | `MouthUpperRight - MouthUpperLeft` | [-1, 1] |
| `v2/MouthLowerX` | `MouthLowerRight - MouthLowerLeft` | [-1, 1] |
| `v2/MouthX` | `(MouthUpperRight + MouthLowerRight - MouthUpperLeft - MouthLowerLeft) / 2` | [-1, 1] |
| `v2/MouthUpperUp` | `(MouthUpperUpLeft + MouthUpperUpRight) / 2` | [0, 1] |
| `v2/MouthLowerDown` | `(MouthLowerDownLeft + MouthLowerDownRight) / 2` | [0, 1] |
| `v2/MouthOpen` | `(MouthUpperUpLeft + MouthUpperUpRight + MouthLowerDownLeft + MouthLowerDownRight) / 4` | [0, 1] |
| `v2/MouthStretch` | `(MouthStretchLeft + MouthStretchRight) / 2` | [0, 1] |
| `v2/MouthTightener` | `(MouthTightenerLeft + MouthTightenerRight) / 2` | [0, 1] |
| `v2/MouthPress` | `(MouthPressLeft + MouthPressRight) / 2` | [0, 1] |
| `v2/MouthDimple` | `(MouthDimpleLeft + MouthDimpleRight) / 2` | [0, 1] |
| `v2/NoseSneer` | `(NoseSneerLeft + NoseSneerRight) / 2` | [0, 1] |
| `v2/MouthTightenerStretch` | `(MouthTightenerLeft + MouthTightenerRight - MouthStretchLeft - MouthStretchRight) / 2` | [-1, 1] |
| `v2/MouthTightenerStretchLeft` | `MouthTightenerLeft - MouthStretchLeft` | [-1, 1] |
| `v2/MouthTightenerStretchRight` | `MouthTightenerRight - MouthStretchRight` | [-1, 1] |

### Lip corners

`SmileFrown` subtracts only the frown; `SmileSad` subtracts the larger of frown and stretch, per side.

| Parameter | Formula | Range |
|---|---|---|
| `v2/MouthCornerYLeft` | `MouthCornerSlantLeft - MouthFrownLeft` | [-1, 1] |
| `v2/MouthCornerYRight` | `MouthCornerSlantRight - MouthFrownRight` | [-1, 1] |
| `v2/MouthCornerY` | `(MouthCornerSlantLeft + MouthCornerSlantRight - MouthFrownLeft - MouthFrownRight) / 2` | [-1, 1] |
| `v2/SmileFrownLeft` | `0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft - MouthFrownLeft` | [-1, 1] |
| `v2/SmileFrownRight` | `0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight - MouthFrownRight` | [-1, 1] |
| `v2/SmileFrown` | `0.4 * (MouthCornerPullLeft + MouthCornerPullRight) + 0.1 * (MouthCornerSlantLeft + MouthCornerSlantRight) - (MouthFrownLeft + MouthFrownRight) / 2` | [-1, 1] |
| `v2/SmileSadLeft` | `0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft - max(MouthFrownLeft, MouthStretchLeft)` | [-1, 1] |
| `v2/SmileSadRight` | `0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight - max(MouthFrownRight, MouthStretchRight)` | [-1, 1] |
| `v2/SmileSad` | `0.4 * (MouthCornerPullLeft + MouthCornerPullRight) + 0.1 * (MouthCornerSlantLeft + MouthCornerSlantRight) - (max(MouthFrownLeft, MouthStretchLeft) + max(MouthFrownRight, MouthStretchRight)) / 2` | [-1, 1] |

### Tongue

| Parameter | Formula | Range |
|---|---|---|
| `v2/TongueX` | `TongueRight - TongueLeft` | [-1, 1] |
| `v2/TongueY` | `TongueUp - TongueDown` | [-1, 1] |
| `v2/TongueArchY` | `TongueCurlUp - TongueBendDown` | [-1, 1] |
| `v2/TongueShape` | `TongueFlat - TongueSquish` | [-1, 1] |

## Legacy (v1) lip composites

Emulation of the SRanipal lip shapes. Sources: `Legacy/Lip/UnifiedSRanMapper.cs`, `LipShapeMerger.cs`, `LipShapeConversion.cs`.
Deprecated in VRCFT: use v2 for new avatars.

### SRanipal shapes

In `MouthSadLeft` / `MouthSadRight` the frown is averaged over **both** sides, while stretch, smile and dimple are per side.

| Parameter | Formula | Range |
|---|---|---|
| `JawOpen` | `clamp(JawOpen - MouthClosed, 0, 1)` | [0, 1] |
| `MouthApeShape` | `MouthClosed` | [0, 1] |
| `MouthUpperOverturn` | `(LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [0, 1] |
| `MouthLowerOverturn` | `(LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [0, 1] |
| `MouthPout` | `(LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [0, 1] |
| `MouthSmileLeft` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft)` | [0, 1] |
| `MouthSmileRight` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)` | [0, 1] |
| `MouthSadLeft` | `max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchLeft) - max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft))` | [0, 1] |
| `MouthSadRight` | `max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchRight) - max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight))` | [0, 1] |
| `CheekSuck` | `(CheekSuckLeft + CheekSuckRight) / 2` | [0, 1] |
| `MouthUpperUpLeft` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft)` | [0, 2] |
| `MouthUpperUpRight` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)` | [0, 2] |
| `MouthLowerDownLeft` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft)` | [0, 2] |
| `MouthLowerDownRight` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)` | [0, 2] |
| `MouthUpperInside` | `max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2)` | [0, 1] |
| `MouthLowerInside` | `max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2)` | [0, 1] |
| `MouthLowerOverlay` | `MouthRaiserLower` | [0, 1] |
| `TongueLongStep1` | `min(1, 2 * TongueOut)` | [0, 1] |
| `TongueLongStep2` | `clamp(2 * TongueOut - 1, 0, 1)` | [0, 1] |

Sent unchanged from the input of the same name: `JawRight`, `JawLeft`, `JawForward`, `MouthUpperRight`, `MouthUpperLeft`, `MouthLowerRight`, `MouthLowerLeft`, `CheekPuffRight`, `CheekPuffLeft`, `TongueUp`, `TongueDown`, `TongueLeft`, `TongueRight`, `TongueRoll`.

Always 0: `TongueUpLeftMorph`, `TongueUpRightMorph`, `TongueDownLeftMorph`, `TongueDownRightMorph`, `Max`.

### Merged shapes

Every merged shape is "positive minus negative". Groups of shapes are averaged, except these, which use the maximum of each group:
`MouthX`, `PuffSuck`, `MouthUpperUpInside`, `MouthLowerDownInside`, `PuffLeftOverturn`, `PuffRightOverturn`, `PuffOverturn`.

#### Directions, smile, tongue, cheeks

| Parameter | Formula | Range |
|---|---|---|
| `JawX` | `JawRight - JawLeft` | [-1, 1] |
| `MouthUpper` | `MouthUpperRight - MouthUpperLeft` | [-1, 1] |
| `MouthLower` | `MouthLowerRight - MouthLowerLeft` | [-1, 1] |
| `MouthX` | `max(MouthUpperRight, MouthLowerRight) - max(MouthUpperLeft, MouthLowerLeft)` | [-1, 1] |
| `SmileSadLeft` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchLeft) - max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft))` | [-1, 1] |
| `SmileSadRight` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchRight) - max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight))` | [-1, 1] |
| `SmileSad` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - (max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchLeft) - max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft)) + max(0, max((MouthFrownLeft + MouthFrownRight) / 2, MouthStretchRight) - max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight))) / 2` | [-1, 1] |
| `TongueX` | `TongueRight - TongueLeft` | [-1, 1] |
| `TongueY` | `TongueUp - TongueDown` | [-1, 1] |
| `TongueSteps` | `min(1, 2 * TongueOut - 1)` | [-1, 1] |
| `PuffSuckLeft` | `CheekPuffLeft - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 1] |
| `PuffSuckRight` | `CheekPuffRight - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 1] |
| `PuffSuck` | `max(CheekPuffLeft, CheekPuffRight) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 1] |

#### JawOpen

| Parameter | Formula | Range |
|---|---|---|
| `JawOpenApe` | `clamp(JawOpen - MouthClosed, 0, 1) - MouthClosed` | [-1, 1] |
| `JawOpenPuff` | `clamp(JawOpen - MouthClosed, 0, 1) - (CheekPuffLeft + CheekPuffRight) / 2` | [-1, 1] |
| `JawOpenPuffLeft` | `clamp(JawOpen - MouthClosed, 0, 1) - CheekPuffLeft` | [-1, 1] |
| `JawOpenPuffRight` | `clamp(JawOpen - MouthClosed, 0, 1) - CheekPuffRight` | [-1, 1] |
| `JawOpenSuck` | `clamp(JawOpen - MouthClosed, 0, 1) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 1] |
| `JawOpenForward` | `clamp(JawOpen - MouthClosed, 0, 1) - JawForward` | [-1, 1] |
| `JawOpenOverlay` | `clamp(JawOpen - MouthClosed, 0, 1) - MouthRaiserLower` | [-1, 1] |

#### MouthUpperUp

| Parameter | Formula | Range |
|---|---|---|
| `MouthUpperUpLeftUpperInside` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2)` | [-1, 2] |
| `MouthUpperUpLeftPuffLeft` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - CheekPuffLeft` | [-1, 2] |
| `MouthUpperUpLeftApe` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - MouthClosed` | [-1, 2] |
| `MouthUpperUpLeftPout` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthUpperUpLeftOverlay` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - MouthRaiserLower` | [-1, 2] |
| `MouthUpperUpLeftSuck` | `max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |
| `MouthUpperUpRightUpperInside` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2)` | [-1, 2] |
| `MouthUpperUpRightPuffRight` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - CheekPuffRight` | [-1, 2] |
| `MouthUpperUpRightApe` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - MouthClosed` | [-1, 2] |
| `MouthUpperUpRightPout` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthUpperUpRightOverlay` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - MouthRaiserLower` | [-1, 2] |
| `MouthUpperUpRightSuck` | `max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |
| `MouthUpperUpUpperInside` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2)` | [-1, 2] |
| `MouthUpperUpInside` | `max(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft), max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) - max(max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2), max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2))` | [-1, 2] |
| `MouthUpperUpPuff` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - (CheekPuffLeft + CheekPuffRight) / 2` | [-1, 2] |
| `MouthUpperUpPuffLeft` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - CheekPuffLeft` | [-1, 2] |
| `MouthUpperUpPuffRight` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - CheekPuffRight` | [-1, 2] |
| `MouthUpperUpApe` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - MouthClosed` | [-1, 2] |
| `MouthUpperUpPout` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthUpperUpOverlay` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - MouthRaiserLower` | [-1, 2] |
| `MouthUpperUpSuck` | `(max(0, MouthUpperUpLeft + (1 - LipPuckerUpperLeft) * LipFunnelUpperLeft) + max(0, MouthUpperUpRight + (1 - LipPuckerUpperRight) * LipFunnelUpperRight)) / 2 - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |

#### MouthLowerDown

| Parameter | Formula | Range |
|---|---|---|
| `MouthLowerDownLeftLowerInside` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2)` | [-1, 2] |
| `MouthLowerDownLeftPuffLeft` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - CheekPuffLeft` | [-1, 2] |
| `MouthLowerDownLeftApe` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - MouthClosed` | [-1, 2] |
| `MouthLowerDownLeftPout` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthLowerDownLeftOverlay` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - MouthRaiserLower` | [-1, 2] |
| `MouthLowerDownLeftSuck` | `max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |
| `MouthLowerDownRightLowerInside` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2)` | [-1, 2] |
| `MouthLowerDownRightPuffRight` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - CheekPuffRight` | [-1, 2] |
| `MouthLowerDownRightApe` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - MouthClosed` | [-1, 2] |
| `MouthLowerDownRightPout` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthLowerDownRightOverlay` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - MouthRaiserLower` | [-1, 2] |
| `MouthLowerDownRightSuck` | `max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight) - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |
| `MouthLowerDownLowerInside` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2)` | [-1, 2] |
| `MouthLowerDownInside` | `max(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft), max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) - max(max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2), max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2))` | [-1, 2] |
| `MouthLowerDownPuff` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - (CheekPuffLeft + CheekPuffRight) / 2` | [-1, 2] |
| `MouthLowerDownPuffLeft` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - CheekPuffLeft` | [-1, 2] |
| `MouthLowerDownPuffRight` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - CheekPuffRight` | [-1, 2] |
| `MouthLowerDownApe` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - MouthClosed` | [-1, 2] |
| `MouthLowerDownPout` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 2] |
| `MouthLowerDownOverlay` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - MouthRaiserLower` | [-1, 2] |
| `MouthLowerDownSuck` | `(max(0, MouthLowerDownLeft + (1 - LipPuckerLowerLeft) * LipFunnelLowerLeft) + max(0, MouthLowerDownRight + (1 - LipPuckerLowerRight) * LipFunnelLowerRight)) / 2 - (CheekSuckLeft + CheekSuckRight) / 2` | [-1, 2] |

#### Inside / Overturn

| Parameter | Formula | Range |
|---|---|---|
| `MouthUpperInsideOverturn` | `max(0, (LipSuckUpperLeft + LipSuckUpperRight) / 2) - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `MouthLowerInsideOverturn` | `max(0, (LipSuckLowerLeft + LipSuckLowerRight) / 2) - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |

#### Smile

| Parameter | Formula | Range |
|---|---|---|
| `SmileLeftUpperOverturn` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `SmileLeftLowerOverturn` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `SmileLeftOverturn` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - ((LipFunnelUpperLeft + LipFunnelUpperRight) / 2 + (LipFunnelLowerLeft + LipFunnelLowerRight) / 2) / 2` | [-1, 1] |
| `SmileLeftApe` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - MouthClosed` | [-1, 1] |
| `SmileLeftOverlay` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - MouthRaiserLower` | [-1, 1] |
| `SmileLeftPout` | `max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 1] |
| `SmileRightUpperOverturn` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `SmileRightLowerOverturn` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `SmileRightOverturn` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - ((LipFunnelUpperLeft + LipFunnelUpperRight) / 2 + (LipFunnelLowerLeft + LipFunnelLowerRight) / 2) / 2` | [-1, 1] |
| `SmileRightApe` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - MouthClosed` | [-1, 1] |
| `SmileRightOverlay` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - MouthRaiserLower` | [-1, 1] |
| `SmileRightPout` | `max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight) - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 1] |
| `SmileUpperOverturn` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `SmileLowerOverturn` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `SmileOverturn` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - ((LipFunnelUpperLeft + LipFunnelUpperRight) / 2 + (LipFunnelLowerLeft + LipFunnelLowerRight) / 2) / 2` | [-1, 1] |
| `SmileApe` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - MouthClosed` | [-1, 1] |
| `SmileOverlay` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - MouthRaiserLower` | [-1, 1] |
| `SmilePout` | `(max(0.8 * MouthCornerPullLeft + 0.2 * MouthCornerSlantLeft, MouthDimpleLeft) + max(0.8 * MouthCornerPullRight + 0.2 * MouthCornerSlantRight, MouthDimpleRight)) / 2 - (LipPuckerUpperLeft + LipPuckerUpperRight + LipPuckerLowerLeft + LipPuckerLowerRight) / 4` | [-1, 1] |

#### Puff

| Parameter | Formula | Range |
|---|---|---|
| `PuffLeftUpperOverturn` | `CheekPuffLeft - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `PuffLeftLowerOverturn` | `CheekPuffLeft - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `PuffLeftOverturn` | `CheekPuffLeft - max((LipFunnelUpperLeft + LipFunnelUpperRight) / 2, (LipFunnelLowerLeft + LipFunnelLowerRight) / 2)` | [-1, 1] |
| `PuffRightUpperOverturn` | `CheekPuffRight - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `PuffRightLowerOverturn` | `CheekPuffRight - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `PuffRightOverturn` | `CheekPuffRight - max((LipFunnelUpperLeft + LipFunnelUpperRight) / 2, (LipFunnelLowerLeft + LipFunnelLowerRight) / 2)` | [-1, 1] |
| `PuffUpperOverturn` | `(CheekPuffLeft + CheekPuffRight) / 2 - (LipFunnelUpperLeft + LipFunnelUpperRight) / 2` | [-1, 1] |
| `PuffLowerOverturn` | `(CheekPuffLeft + CheekPuffRight) / 2 - (LipFunnelLowerLeft + LipFunnelLowerRight) / 2` | [-1, 1] |
| `PuffOverturn` | `max(CheekPuffLeft, CheekPuffRight) - max((LipFunnelUpperLeft + LipFunnelUpperRight) / 2, (LipFunnelLowerLeft + LipFunnelLowerRight) / 2)` | [-1, 1] |

## Legacy (v1) eye composites

Source: `Legacy/Eye/EyeTrackingParams.cs`.

### Float values

`EyesDilation` is described under "Pupils". For the bool form of these parameters see "How values are sent".

| Parameter | Formula | Range |
|---|---|---|
| `EyesX` | `(GazeLeftX + GazeRightX) / 2` | [-1, 1] |
| `EyesY` | `(GazeLeftY + GazeRightY) / 2` | [-1, 1] |
| `EyeWiden` | `(EyeWideLeft + EyeWideRight) / 2` | [0, 1] |
| `EyesSqueeze` | `(EyeSquintLeft + EyeSquintRight) / 2` | [0, 1] |
| `CombinedEyeLid` | `(EyeOpennessLeft + EyeOpennessRight) / 2` | [0, 1] |
| `LeftEyeLidExpanded` | `0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft` | [0, 1] |
| `RightEyeLidExpanded` | `0.2 * EyeWideRight + 0.8 * EyeOpennessRight` | [0, 1] |
| `EyeLidExpanded` | `0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight)` | [0, 1] |
| `LeftEyeLidExpandedSqueeze` | `0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft - (1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft` | [-1, 1] |
| `RightEyeLidExpandedSqueeze` | `0.2 * EyeWideRight + 0.8 * EyeOpennessRight - (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight` | [-1, 1] |
| `EyeLidExpandedSqueeze` | `0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight) - ((1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft + (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight) / 2` | [-1, 1] |
| `BrowsInnerUp` | `max(BrowInnerUpLeft, BrowInnerUpRight)` | [0, 1] |
| `BrowsOuterUp` | `max(BrowOuterUpLeft, BrowOuterUpRight)` | [0, 1] |
| `BrowDownLeft` | `(BrowPinchLeft + BrowLowererLeft) / 2` | [0, 1] |
| `BrowDownRight` | `(BrowPinchRight + BrowLowererRight) / 2` | [0, 1] |
| `BrowsDown` | `max((BrowPinchLeft + BrowLowererLeft) / 2, (BrowPinchRight + BrowLowererRight) / 2)` | [0, 1] |
| `EyesSquint` | `(EyeSquintLeft + EyeSquintRight) / 2` | [0, 1] |
| `CheeksSquint` | `(CheekSquintLeft + CheekSquintRight) / 2` | [0, 1] |
| `MouthDimple` | `(MouthDimpleLeft + MouthDimpleRight) / 2` | [0, 1] |
| `MouthPress` | `(MouthPressLeft + MouthPressRight) / 2` | [0, 1] |
| `MouthStretch` | `(MouthStretchLeft + MouthStretchRight) / 2` | [0, 1] |
| `MouthTightener` | `(MouthTightenerLeft + MouthTightenerRight) / 2` | [0, 1] |
| `NoseSneer` | `(NoseSneerLeft + NoseSneerRight) / 2` | [0, 1] |

`EyesPupilDiameter` = `(PupilLeftMm + PupilRightMm) / 2`, in mm (10 times `v2/PupilDiameter`).

Renamed inputs, not composites:

| Parameter | Input |
|---|---|
| `LeftEyeX` | `GazeLeftX` |
| `LeftEyeY` | `GazeLeftY` |
| `RightEyeX` | `GazeRightX` |
| `RightEyeY` | `GazeRightY` |
| `LeftEyeWiden` | `EyeWideLeft` |
| `RightEyeWiden` | `EyeWideRight` |
| `LeftEyeSqueeze` | `EyeSquintLeft` |
| `RightEyeSqueeze` | `EyeSquintRight` |
| `LeftEyeLid` | `EyeOpennessLeft` |
| `RightEyeLid` | `EyeOpennessRight` |

### Values used only by the binary form

For these names the binary parameters (`<name>1`, `<name>2`, `<name>4`, ...) encode a **different** value than the float parameter.
`CombinedEyeLidExpanded` and `CombinedEyeLidExpandedSqueeze` exist only in binary form; their float counterparts are called
`EyeLidExpanded` and `EyeLidExpandedSqueeze`.

| Parameter | Formula |
|---|---|
| `LeftEyeLidExpanded` | `select(0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft > 0.8, EyeWideLeft, EyeOpennessLeft)` |
| `RightEyeLidExpanded` | `select(0.2 * EyeWideRight + 0.8 * EyeOpennessRight > 0.8, EyeWideRight, EyeOpennessRight)` |
| `CombinedEyeLidExpanded` | `select((EyeWideLeft + EyeWideRight) / 2 > 0, (EyeWideLeft + EyeWideRight) / 2, (EyeOpennessLeft + EyeOpennessRight) / 2)` |
| `LeftEyeLidExpandedSqueeze` | `select(0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft - (1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft > 0.8, EyeWideLeft, select(0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft - (1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft >= 0, EyeOpennessLeft, (1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft))` |
| `RightEyeLidExpandedSqueeze` | `select(0.2 * EyeWideRight + 0.8 * EyeOpennessRight - (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight > 0.8, EyeWideRight, select(0.2 * EyeWideRight + 0.8 * EyeOpennessRight - (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight >= 0, EyeOpennessRight, (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight))` |
| `CombinedEyeLidExpandedSqueeze` | `select(0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight) - ((1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft + (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight) / 2 > 0.8, (EyeWideLeft + EyeWideRight) / 2, select(0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight) - ((1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft + (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight) / 2 >= 0, (EyeOpennessLeft + EyeOpennessRight) / 2, ((1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft + (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight) / 2))` |

### Bool toggles

Squeeze toggles are true exactly when the matching `...EyeLidExpandedSqueeze` binary value is in its squeeze branch. The left and right widen toggles
match the widen branch of `LeftEyeLidExpanded` / `RightEyeLidExpanded`; the `Combined...` values and the `...Squeeze` values use other widen conditions.

| Parameter | Formula |
|---|---|
| `LeftEyeWidenToggle` | `0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft > 0.8` |
| `RightEyeWidenToggle` | `0.2 * EyeWideRight + 0.8 * EyeOpennessRight > 0.8` |
| `EyesWidenToggle` | `0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight) > 0.8` |
| `LeftEyeSqueezeToggle` | `0.2 * EyeWideLeft + 0.8 * EyeOpennessLeft - (1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft < 0` |
| `RightEyeSqueezeToggle` | `0.2 * EyeWideRight + 0.8 * EyeOpennessRight - (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight < 0` |
| `EyesSqueezeToggle` | `0.1 * (EyeWideLeft + EyeWideRight) + 0.4 * (EyeOpennessLeft + EyeOpennessRight) - ((1 - pow(EyeOpennessLeft, 0.15)) * EyeSquintLeft + (1 - pow(EyeOpennessRight, 0.15)) * EyeSquintRight) / 2 < 0` |

## Native VRChat eye tracking

Source: `NativeParameters.cs`. Sent to these OSC addresses (no `/avatar/parameters/` prefix) only if the avatar has no matching eye parameters of its own.
Angles are in degrees; `atan` returns radians.

| Address | Value |
|---|---|
| `/tracking/eye/EyesClosedAmount` | `1 - (EyeOpennessLeft + EyeOpennessRight) / 2` |
| `/tracking/eye/LeftRightPitchYaw` | `-atan(GazeLeftY) * 180 / pi`, `atan(GazeLeftX) * 180 / pi`, `-atan(GazeRightY) * 180 / pi`, `atan(GazeRightX) * 180 / pi` |

## Name collisions

A legacy output that shares its name with a module input but has a different value:
`JawOpen`, `MouthUpperUpLeft`, `MouthUpperUpRight`, `MouthLowerDownLeft`, `MouthLowerDownRight`.

A legacy output and a v2 output with the same name but different formulas, in addition to the five above:

| Name | v2 | Legacy |
|---|---|---|
| `BrowDownLeft`, `BrowDownRight` | 0.75 lowerer + 0.25 pinch | plain average |
| `EyesSquint` | maximum of the sides | average of the sides |
| `MouthSmileLeft`, `MouthSmileRight` | corner pull and slant | maximum of that and the dimple |
| `MouthSadLeft`, `MouthSadRight` | maximum of frown and stretch of that side | uses the average frown of both sides and subtracts the smile |
| `SmileSadLeft`, `SmileSadRight`, `SmileSad` | smile - sad, v2 definitions | smile - sad, legacy definitions |
| `MouthX` | difference of averages | difference of maximums |

## How values are sent

- **Float**: the formula value as is.
- **Bool** with the plain name is `value < threshold`, so it is true when the value is **low**. This is what the code does
  (`ParamContainers.cs`, class `EParam`). The threshold is 0 for `v2/<input>`, the eight simplified shapes and all legacy lip
  parameters; it is 0.5 for all other v2 composites and the legacy eye parameters. The toggles above are plain conditions.
- **Binary** (`<name>1`, `<name>2`, `<name>4`, ...) with N bits on the avatar: bits of `floor(abs(value) * 2^N)`, all ones if
  `abs(value) > 0.99999`. The sign goes to `<name>Negative`; without that parameter negative values are sent as 0.
- `EyeTrackingActive`, `ExpressionTrackingActive` and `LipTrackingActive` are module status flags, and `v2/Head/*` are unchanged head
  inputs. They are not composites.

## What happens before the formulas

The inputs are the values **after** VRCFT's optional mutators (`Params/Data/Mutation/`: calibration, adjustment, filter, correctors), not always
the raw module output. With mutators enabled, the "Unified Correctors" mutator by default changes these inputs first, and the
formulas then use the corrected values:

```
MouthClosed       <- min(MouthClosed, JawOpen)
LipSuckLowerLeft  <- LipSuckLowerLeft  * (1 - MouthLowerDownLeft)     # same for Right
LipSuckUpperLeft  <- LipSuckUpperLeft  * (1 - MouthUpperUpLeft)       # same for Right
```

Do not merge this step into the composite formulas.
