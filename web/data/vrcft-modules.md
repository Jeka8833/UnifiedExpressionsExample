# Blendshapes tracked by VRCFT modules (vrcftstats.jeka8833.pp.ua)
The code is the only source of truth: each module was taken as the release file behind the registry's "Download" link and decompiled with ilspycmd 9.1 (with VRCFaceTracking.Core/SDK to resolve enums). For FoxyFace, the application source was used as well. The lists contain what the module **actually reads** (not the whole SDK enum). Array indices were matched to the enums from the same DLL.
For each module: the native inputs (using the names from the module's code), the resulting Unified Expressions the module sets, and the sources of EyeClosedLeft / EyeClosedRight.

## EyeClosedLeft / EyeClosedRight — summary

These are not Unified Expressions: VRCFT computes `v2/EyeClosedLeft = 1 − Eye.Left.Openness` and `v2/EyeClosedRight = 1 − Eye.Right.Openness` (`v2/EyeClosed` is the average), see VRCFaceTracking.Core/Params/Expressions/UnifiedExpressionsParameters.cs. The table below shows which native values each module writes to Openness.

| Module | Variant | EyeClosedLeft ← | EyeClosedRight ← |
|---|---|---|---|
| ETVR Tracking Module | OSC v2, two eyes | EyeLidLeft | EyeLidRight |
| ETVR Tracking Module | OSC v2, single eye | EyeLid | EyeLid |
| ETVR Tracking Module | OSC v1 | LeftEyeLidExpandedSqueeze | RightEyeLidExpandedSqueeze |
| PlayStation VR2 Module | — | left.blink, left.is_blink_valid | right.blink, right.is_blink_valid |
| SteamLink VRCFT Module | — | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| cympleFaceTracking | — | EyeLidCloseLeft | EyeLidCloseRight |
| ALVR Module | FaceFb / Face2Fb | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| ALVR Module | FacePico | EyeBlinkL, EyeSquintL | EyeBlinkR, EyeSquintR |
| ALVR Module | EyesHtc | LeftBlink, LeftSqueeze | RightBlink, RightSqueeze |
| LiveLink | — | EyeBlinkLeft, EyeSquintLeft | EyeBlinkRight, EyeSquintRight |
| ALXR Local | FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (default) / NonLinearLidTightening / SmoothTransition | Eyes_Closed_L, Lid_Tightener_L | Eyes_Closed_R, Lid_Tightener_R |
| ALXR Local | FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression | Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L | Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R |
| ALXR Local | HTC (XrEyeExpressionHTC) | LeftBlink | RightBlink |
| ALXR Local | Pico / no expression data | — | — |
| FoxyFace VRCFT Interface | module: EyeOpennessLeft/Right; app: MediaPipe | EyeBlinkLeft | EyeBlinkRight |
| Quest Pro OpenXR (VRCFT - Quest OpenXR) | — | EYES_CLOSED_L, LID_TIGHTENER_L | EYES_CLOSED_R, LID_TIGHTENER_R |
| Virtual Desktop | — | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| Babble (Baballonia VRCFT module) | — | LeftEyeLid | RightEyeLid |
| Pico 4 SAFT (Pico4SAFTExtTrackingModule) | — | EyeBlink_L | EyeBlink_R |
| ALXR Remote | FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (default) / NonLinearLidTightening / SmoothTransition | Eyes_Closed_L, Lid_Tightener_L | Eyes_Closed_R, Lid_Tightener_R |
| ALXR Remote | FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression | Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L | Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R |
| ALXR Remote | HTC (XrEyeExpressionHTC) | LeftBlink | RightBlink |
| ALXR Remote | Pico / no expression data | — | — |
| SRanipal (SRanipalExtTrackingModule) | — | verbose_data.left.eye_openness | verbose_data.right.eye_openness |
| Bigscreen Beyond (BeyondExtTrackingInterface) | — | LeftEyeClosedAmount | RightEyeClosedAmount |
| Pimax (VRCFTPimaxModule) | — | Blink | Blink |
| Varjo (VRCFTVarjoModule) | OpennessStrategy = RestrictedSpeed (default) / Raw / Hybrid | leftEyeOpenness, leftStatus | rightEyeOpenness, rightStatus |
| Varjo (VRCFTVarjoModule) | OpennessStrategy = Bool / Stepped | leftStatus | rightStatus |
| Vive Streaming (ViveStreamingFaceTrackingModule) | — | LEFT_EYE_OPENNESS | RIGHT_EYE_OPENNESS |
| HP Omnicept (VRCFTOmniceptModule) | — | LeftEye.Openness, LeftEye.OpennessConfidence | RightEye.Openness, RightEye.OpennessConfidence |
| MeowFace (MeowFaceExtTrackingInterface) | — | eyeBlinkLeft, eyeSquintLeft | eyeBlinkRight, eyeSquintRight |
| iFacialMocap (VRC_iFacialMocap) | — | eyeBlink_R, eyeSquint_R | eyeBlink_L, eyeSquint_L |

## ETVR Tracking Module
- Registry version: 0.0.5
- Verified against: ETVRTrackingModule.dll (release 0.0.5)
- Eyes only, over OSC. Facial expressions are not supported (Supported = eye only).

OSC v2 (V2Mapper) — 10:
```
EyeX
EyeY
EyeLid
EyeLeftX
EyeLeftY
EyeRightX
EyeRightY
EyeLidLeft
EyeLidRight
PupilDilation
```

OSC v1 (V1Mapper) — 6:
```
LeftEyeX
RightEyeX
EyesY
LeftEyeLidExpandedSqueeze
RightEyeLidExpandedSqueeze
EyesDilation
```

Unified Expressions output — 8:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowLowererRight, BrowLowererLeft, BrowOuterUpRight, BrowOuterUpLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

OSC v2, two eyes:
```
EyeClosedLeft  ← EyeLidLeft
EyeClosedRight ← EyeLidRight
Openness = OneEuro(EyeLid); widen/squeeze emulation: ± SmoothStep by thresholds
```

OSC v2, single eye:
```
EyeClosedLeft  ← EyeLid
EyeClosedRight ← EyeLid
Openness = same, one value for both eyes
```

OSC v1:
```
EyeClosedLeft  ← LeftEyeLidExpandedSqueeze
EyeClosedRight ← RightEyeLidExpandedSqueeze
Openness = OneEuro(x); with widen emulation and x ≥ threshold → 0.8
```

Notes:
- EyeX/EyeY/EyeLid: "single eye" mode (one value for both eyes).
- EyeWide*/EyeSquint* are emulated from eyelid openness only in V1; BrowLowerer*/BrowOuterUp* are eyebrows emulated from eyelid openness (ShouldEmulateEyebrows option).

## PlayStation VR2 Module
- Registry version: 0.0.4
- Verified against: PSVR2Toolkit.VRCFT.dll (release v0.04; the registry's .dll link returns 404, so PSVR2Toolkit.VRCFT.zip from the same release was used)
- Eyes only, via the PSVR2 Toolkit CAPI (hmd2_gaze_wearable_eye_t).

Per eye (left/right) — 5:
```
gaze_dir_norm.x
gaze_dir_norm.y
gaze_dir_norm.z
blink
pupil_dia_mm
```

Unified Expressions output: none (only Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← left.blink, left.is_blink_valid
EyeClosedRight ← right.blink, right.is_blink_valid
Openness = blink ? 0 : 1 (+ low-pass), only if is_blink_valid
```

Notes:
- blink is a boolean, so Openness = 0 or 1 (with a low-pass filter).
- Does not set any blendshapes.

## SteamLink VRCFT Module
- Registry version: 1.0.6
- Verified against: SteamLinkVRCFTModule.dll (LinkFTModule.zip, latest)
- OSC from SteamLink (/sl/eyeTrackedGazePoint and /sl/xrfb/facew/<name>). Gaze is shared by both eyes, pupil = constant 5 mm.

OSC — 57:
```
eyeTrackedGazePoint
EyesClosedL
EyesClosedR
UpperLidRaiserL
UpperLidRaiserR
LidTightenerL
LidTightenerR
InnerBrowRaiserL
InnerBrowRaiserR
OuterBrowRaiserL
OuterBrowRaiserR
BrowLowererL
BrowLowererR
JawDrop
JawSidewaysLeft
JawSidewaysRight
JawThrust
MouthLeft
MouthRight
ChinRaiserT
ChinRaiserB
DimplerL
DimplerR
LipsToward
LipCornerPullerL
LipCornerPullerR
LipCornerDepressorL
LipCornerDepressorR
LowerLipDepressorL
LowerLipDepressorR
UpperLipRaiserL
UpperLipRaiserR
LipTightenerL
LipTightenerR
LipPressorL
LipPressorR
LipStretcherL
LipStretcherR
LipPuckerL
LipPuckerR
LipFunnelerLB
LipFunnelerLT
LipFunnelerRB
LipFunnelerRT
LipSuckLB
LipSuckLT
LipSuckRB
LipSuckRT
CheekPuffL
CheekPuffR
CheekSuckL
CheekSuckR
CheekRaiserL
CheekRaiserR
NoseWrinklerL
NoseWrinklerR
TongueOut
```

Unified Expressions output — 64:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyesClosedL, LidTightenerL
EyeClosedRight ← EyesClosedR, LidTightenerR
Openness = 1 − clamp(C + C·T)
```

Notes:
- TongueCurlUp is in the ueData dictionary, but no OSC address maps to it, so it is always 0 and is not included in the UE list.

## cympleFaceTracking
- Registry version: v1.0 (DLL 1.5.2.0)
- Verified against: CympleFaceTracking.dll (CympleFaceTracking.zip, release v1.0)
- CympleFaceDataStructs UDP packet; all 70 fields are used.

Eye — 12:
```
EyePitch_L
EyePitch_R
EyeYaw_L
EyeYaw_R
Eye_Pupil_Left
Eye_Pupil_Right
EyeLidCloseLeft
EyeLidCloseRight
EyeSquintLeft
EyeSquintRight
EyeWideLeft
EyeWideRight
```

Face — 58:
```
BrowLowererLeft
BrowLowererRight
BrowInnerUpLeft
BrowInnerUpRight
BrowOuterUpLeft
BrowOuterUpRight
BrowPinchLeft
BrowPinchRight
NoseSneerLeft
NoseSneerRight
CheekSquintLeft
CheekSquintRight
CheekPuffLeft
CheekPuffRight
CheekSuckLeft
CheekSuckRight
JawLeft
JawRight
JawFwd
JawOpen
MouthClosed
MouthUpperShiftLeft
MouthUpperShiftRight
MouthLowerShiftLeft
MouthLowerShiftRight
LipSuckUL
LipSuckUR
LipSuckDL
LipSuckDR
MouthFunnelUL
MouthFunnelUR
MouthFunnelDL
MouthFunnelDR
MouthPuckerUpper
MouthPuckerLower
LipRaiseUL
LipRaiseUR
LipDepressDL
LipDepressDR
MouthSmileLeft
MouthSmileRight
MouthDimpleLeft
MouthDimpleRight
MouthFrownLeft
MouthFrownRight
MouthStretchLeft
MouthStretchRight
MouthShrugUpper
MouthShrugLower
TongueOut
TongueLeft
TongueRight
TongueUp
TongueDown
TongueCurlUp
TongueBendDown
TongueFlat
TongueRoll
```

Unified Expressions output — 68:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueFlat
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeLidCloseLeft
EyeClosedRight ← EyeLidCloseRight
Openness = 1 − x
```

## ALVR Module
- Registry version: 1.3.0
- Verified against: ALVRModule.dll (ALVRModule.zip, release v1.3.0)
- UDP :41463, blocks with an 8-byte prefix. Gaze comes from the EyesQuat (per eye) or CombQuat (combined) quaternions; pupil = constant 5 mm.

FaceFb\0\0 (63 values) / Face2Fb\0 (70 values) — FaceFb enum — 55:
```
BrowLowererL
BrowLowererR
CheekPuffL
CheekPuffR
CheekRaiserL
CheekRaiserR
CheekSuckL
CheekSuckR
ChinRaiserB
ChinRaiserT
DimplerL
DimplerR
EyesClosedL
EyesClosedR
InnerBrowRaiserL
InnerBrowRaiserR
JawDrop
JawSidewaysLeft
JawSidewaysRight
JawThrust
LidTightenerL
LidTightenerR
LipCornerDepressorL
LipCornerDepressorR
LipCornerPullerL
LipCornerPullerR
LipFunnelerLB
LipFunnelerLT
LipFunnelerRB
LipFunnelerRT
LipPressorL
LipPressorR
LipPuckerL
LipPuckerR
LipStretcherL
LipStretcherR
LipSuckLB
LipSuckLT
LipSuckRB
LipSuckRT
LipTightenerL
LipTightenerR
LipsToward
LowerLipDepressorL
LowerLipDepressorR
MouthLeft
MouthRight
NoseWrinklerL
NoseWrinklerR
OuterBrowRaiserL
OuterBrowRaiserR
UpperLidRaiserL
UpperLidRaiserR
UpperLipRaiserL
UpperLipRaiserR
```

Face2Fb only — 1:
```
TongueOutFb
```

FacePico (72 values) — FacePico enum — 44:
```
EyeBlinkL
EyeBlinkR
EyeSquintL
EyeSquintR
EyeWideL
EyeWideR
BrowDownL
BrowDownR
BrowInnerUp
BrowOuterUpL
BrowOuterUpR
CheekPuff
CheekSquintL
CheekSquintR
NoseSneerL
NoseSneerR
JawShapeOpen
JawShapeLeft
JawShapeRight
JawShapeForward
MouthClose
MouthFunnel
MouthPucker
MouthLeft
MouthRight
MouthRollUpper
MouthRollLower
MouthShrugUpper
MouthShrugLower
MouthSmileL
MouthSmileR
MouthFrownL
MouthFrownR
MouthDimpleL
MouthDimpleR
MouthUpperUpL
MouthUpperUpR
MouthLowerDownL
MouthLowerDownR
MouthPressL
MouthPressR
MouthStretchL
MouthStretchR
TongueShapeOut
```

EyesHtc\0 (14 values) — EyesHtc enum — 14:
```
LeftBlink
LeftWide
RightBlink
RightWide
LeftSqueeze
RightSqueeze
LeftDown
RightDown
LeftOut
RightIn
LeftIn
RightOut
LeftUp
RightUp
```

LipHtc\0\0 (37 values) — LipHtc enum — 29:
```
JawRight
JawLeft
JawForward
JawOpen
MouthApeShape
MouthUpperRight
MouthUpperLeft
MouthLowerRight
MouthLowerLeft
MouthUpperOverturn
MouthLowerOverturn
MouthPout
MouthSmileRight
MouthSmileLeft
MouthSadRight
MouthSadLeft
CheekPuffRight
CheekPuffLeft
CheekSuck
MouthUpperInside
MouthLowerInside
MouthLowerOverlay
TongueLongstep1
TongueLeft
TongueRight
TongueUp
TongueDown
TongueRoll
TongueLongstep2
```

Unified Expressions output — 69:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

FaceFb / Face2Fb:
```
EyeClosedLeft  ← EyesClosedL, LidTightenerL
EyeClosedRight ← EyesClosedR, LidTightenerR
Openness = 1 − clamp(C + C·T)
```

FacePico:
```
EyeClosedLeft  ← EyeBlinkL, EyeSquintL
EyeClosedRight ← EyeBlinkR, EyeSquintR
Openness = 1 − clamp(B + B·S)
```

EyesHtc:
```
EyeClosedLeft  ← LeftBlink, LeftSqueeze
EyeClosedRight ← RightBlink, RightSqueeze
Openness = 1 − clamp(B + B·S)
```

Notes:
- FB: of the 70 values, EyesLook* (8), TongueTipInterdental, TongueTipAlveolar, TongueFrontDorsalPalate, TongueMidDorsalPalate, TongueBackDorsalVelar and TongueRetreat are not read.
- Pico: EyeLook* (8) and the viseme shapes are not read.
- HTC lip: MouthUpperUpright/left, MouthLowerDownright/left (MouthUpperUp*/MouthLowerDown* in UE are computed from MouthUpperRight/Left and MouthLowerRight/Left) and the 4 *Morph values are not read.
- HTC eyes: Left/Right Up/Down/In/Out are used for gaze.

## LiveLink
- Registry version: 1.2.0
- Verified against: VRCFT-LiveLink.dll (release v1.2.0)
- Live Link Face (ARKit). Pupil = constant 5 mm.

Eyes — 10:
```
EyeBlinkLeft
EyeBlinkRight
EyeSquintLeft
EyeSquintRight
EyeWideLeft
EyeWideRight
EyeYawLeft
EyePitchLeft
EyeYawRight
EyePitchRight
```

Brow — 5:
```
BrowDownLeft
BrowDownRight
BrowInnerUp
BrowOuterUpLeft
BrowOuterUpRight
```

Lower face — 33:
```
JawForward
JawLeft
JawRight
JawOpen
MouthClose
MouthFunnel
MouthPucker
MouthLeft
MouthRight
MouthSmileLeft
MouthSmileRight
MouthFrownLeft
MouthFrownRight
MouthDimpleLeft
MouthDimpleRight
MouthStretchLeft
MouthStretchRight
MouthRollLower
MouthRollUpper
MouthShrugLower
MouthShrugUpper
MouthPressLeft
MouthPressRight
MouthLowerDownLeft
MouthLowerDownRight
MouthUpperUpLeft
MouthUpperUpRight
CheekPuff
CheekSquintLeft
CheekSquintRight
NoseSneerLeft
NoseSneerRight
TongueOut
```

Head — 3:
```
HeadYaw
HeadPitch
HeadRoll
```

Unified Expressions output — 60:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeBlinkLeft, EyeSquintLeft
EyeClosedRight ← EyeBlinkRight, EyeSquintRight
Openness = 1 − clamp(B + B·S)
```

Notes:
- Names are from the module's Constants.cs (the order of values in the Live Link Face packet).
- EyeLookDown/In/Out/Up (L/R) and EyeRollLeft/Right are parsed but never used, so they were removed from the list.

## ALXR Local
- Registry version: 1.7.1
- Verified against: ALXRLocalModule.dll (ALXRLocalModule.zip, release v1.7.1)

FB (XR_FB_face_tracking, 63) — FBExpression — 57:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Eyes_Look_Down_L
Eyes_Look_Down_R
```

FB — only with UseEyeExpressionForGazePose (gaze from shapes) — 6:
```
Eyes_Look_Left_L
Eyes_Look_Left_R
Eyes_Look_Right_L
Eyes_Look_Right_R
Eyes_Look_Up_L
Eyes_Look_Up_R
```

FB_V2 (XR_FB_face_tracking2, 70) — FBExpression2 — 63:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Eyes_Look_Down_L
Eyes_Look_Down_R
Tongue_Tip_interdental
Tongue_Tip_alveolar
Tongue_Front_Dorsal_Palate
Tongue_mid_Dorsal_Palate
Tongue_Back_Dorsal_velar
Tongue_Out
```

Android (XR_ANDROID_face_tracking, 68) — XrFaceParameterIndicesANDROID — 68:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Eyes_Look_Down_L
Eyes_Look_Down_R
Eyes_Look_Left_L
Eyes_Look_Left_R
Eyes_Look_Right_L
Eyes_Look_Right_R
Eyes_Look_Up_L
Eyes_Look_Up_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Tongue_Out
Tongue_Left
Tongue_Right
Tongue_Up
Tongue_Down
```

HTC eye (XR_HTC_facial_tracking) — XrEyeExpressionHTC — 6:
```
LeftBlink
LeftWide
RightBlink
RightWide
LeftSqueeze
RightSqueeze
```

HTC lip — XrLipExpressionHTC — 33:
```
JawRight
JawLeft
JawForward
JawOpen
MouthApeShape
MouthUpperRight
MouthUpperLeft
MouthLowerRight
MouthLowerLeft
MouthUpperOverturn
MouthLowerOverturn
MouthPout
MouthSmileRight
MouthSmileLeft
MouthSadRight
MouthSadLeft
CheekPuffRight
CheekPuffLeft
CheekSuck
MouthUpperUpRight
MouthUpperUpLeft
MouthLowerDownRight
MouthLowerDownLeft
MouthUpperInside
MouthLowerInside
MouthLowerOverlay
TongueLongStep1
TongueLeft
TongueRight
TongueUp
TongueDown
TongueRoll
TongueLongStep2
```

Unified Expressions output — 70:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (default) / NonLinearLidTightening / SmoothTransition:
```
EyeClosedLeft  ← Eyes_Closed_L, Lid_Tightener_L
EyeClosedRight ← Eyes_Closed_R, Lid_Tightener_R
Openness = Linear: 1 − clamp(C + C·T); NonLinear: 1 − clamp(C + C·(2T / 2^(2T))); Smooth: sigmoid(1 − min(1, C + 0.5T))
```

FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression:
```
EyeClosedLeft  ← Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L
EyeClosedRight ← Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R
Openness = x = min(1, C + 0.5·LookDown + 0.5·T); o = clamp(1.1 − x·EyeLid); o += max(0, UpperLidRaiser·EyeWiden − 3(1 − o))
```

HTC (XrEyeExpressionHTC):
```
EyeClosedLeft  ← LeftBlink
EyeClosedRight ← RightBlink
Openness = 1 − Blink
```

Pico / no expression data:
```
EyeClosedLeft  ← —
EyeClosedRight ← —
Openness = Openness = 1 (constant)
```

Notes:
- Gaze: eye poses from XR_FB_eye_tracking_social / XR_EXT_eye_gaze_interaction / XR_ANDROID_eye_tracking; pupil = constant 5 mm.
- Eyes_Look_Down_L/R in FB/FB_V2 are used when computing eye openness (MultiExpression mode).
- FB_V2: Tongue_Retreat is not read; UpdateEyeDataFBV2 (gaze from shapes for FB_V2) exists in the code but is never called.
- Android: Eyes_Look_* are used for gaze only with UseEyeExpressionForGazePose.
- HTC: XrEyeExpressionHTC Left/Right Down/Out/In/Up and the 4 TongueMorph lip shapes are not read.
- ALXRFacialExpressionType.Pico is recognized, but its data is not processed (empty case).

## FoxyFace VRCFT Interface
- Registry version: 1.0.4.3
- Verified against: FoxyFaceVRCFTInterface.dll (release 1.0.4.3) + FoxyFace application source (src/foxyface, current_release 1.0.6.1)
- The module is a transparent proxy: it accepts JSON {name: value}, where names = UnifiedExpressions names + EyeX/EyeY/EyeOpenness/EyePupilDiameterMM (Left/Right) + HeadX/Y/Z/Pitch/Yaw/Roll. The actual set is determined by the FoxyFace application (GeneralBlendShapeEnum → VrcftPacketEncoderStream).

MediaPipe Face Landmarker — 53:
```
BrowDownLeft
BrowDownRight
BrowInnerUp
BrowOuterUpLeft
BrowOuterUpRight
CheekPuff
CheekSquintLeft
CheekSquintRight
EyeBlinkLeft
EyeBlinkRight
EyeSquintLeft
EyeSquintRight
EyeWideLeft
EyeWideRight
JawForward
JawLeft
JawOpen
JawRight
MouthClose
MouthDimpleLeft
MouthDimpleRight
MouthFrownLeft
MouthFrownRight
MouthFunnel
MouthLeft
MouthLowerDownLeft
MouthLowerDownRight
MouthPressLeft
MouthPressRight
MouthPucker
MouthRight
MouthRollLower
MouthRollUpper
MouthShrugLower
MouthShrugUpper
MouthSmileLeft
MouthSmileRight
MouthStretchLeft
MouthStretchRight
MouthUpperUpLeft
MouthUpperUpRight
NoseSneerLeft
NoseSneerRight
EyeXLeft
EyeXRight
EyeYLeft
EyeYRight
HeadX
HeadY
HeadZ
HeadPitch
HeadYaw
HeadRoll
```

Babble model — 45:
```
CheekPuffLeft
CheekPuffRight
CheekSuckLeft
CheekSuckRight
JawOpen
JawForward
JawLeft
JawRight
NoseSneerLeft
NoseSneerRight
MouthFunnel
MouthPucker
MouthLeft
MouthRight
MouthRollUpper
MouthRollLower
MouthRaiserUpper
MouthRaiserLower
MouthClosed
MouthSmileLeft
MouthSmileRight
MouthFrownLeft
MouthFrownRight
MouthDimpleLeft
MouthDimpleRight
MouthUpperUpLeft
MouthUpperUpRight
MouthLowerDownLeft
MouthLowerDownRight
MouthPressLeft
MouthPressRight
MouthStretchLeft
MouthStretchRight
TongueOut
TongueUp
TongueDown
TongueLeft
TongueRight
TongueRoll
TongueBendDown
TongueCurlUp
TongueSquish
TongueFlat
TongueTwistLeft
TongueTwistRight
```

MediaPipe Tongue (tongue_detector.onnx) — 1:
```
TongueOut
```

Unified Expressions output — 71:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueSquish, TongueFlat, TongueTwistRight, TongueTwistLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

module: EyeOpennessLeft/Right; app: MediaPipe:
```
EyeClosedLeft  ← EyeBlinkLeft
EyeClosedRight ← EyeBlinkRight
Openness = EyeOpenness = 1 − EyeBlink (in the app), the module writes it as is
```

Notes:
- Pupil (EyePupilDiameterMM*) is supported by the module, but the app does not send it.
- Identical shapes from MediaPipe and Babble are merged (GeneralBlendShapeEnum, same_as).

## Quest Pro OpenXR (VRCFT - Quest OpenXR)
- Registry version: 1.4.0
- Verified against: VRCFT - Quest OpenXR.dll (QuestProLinkModule.zip, release 1.4.0)
- Gaze from XR_FB_eye_tracking_social (eye poses). Openness from EYES_CLOSED + LID_TIGHTENER.

ExpressionFB (XR_FB_face_tracking, 70) — 56:
```
BROW_LOWERER_L
BROW_LOWERER_R
CHEEK_PUFF_L
CHEEK_PUFF_R
CHEEK_RAISER_L
CHEEK_RAISER_R
CHEEK_SUCK_L
CHEEK_SUCK_R
CHIN_RAISER_B
CHIN_RAISER_T
DIMPLER_L
DIMPLER_R
EYES_CLOSED_L
EYES_CLOSED_R
INNER_BROW_RAISER_L
INNER_BROW_RAISER_R
JAW_DROP
JAW_SIDEWAYS_LEFT
JAW_SIDEWAYS_RIGHT
JAW_THRUST
LID_TIGHTENER_L
LID_TIGHTENER_R
LIP_CORNER_DEPRESSOR_L
LIP_CORNER_DEPRESSOR_R
LIP_CORNER_PULLER_L
LIP_CORNER_PULLER_R
LIP_FUNNELER_LB
LIP_FUNNELER_LT
LIP_FUNNELER_RB
LIP_FUNNELER_RT
LIP_PRESSOR_L
LIP_PRESSOR_R
LIP_PUCKER_L
LIP_PUCKER_R
LIP_STRETCHER_L
LIP_STRETCHER_R
LIP_SUCK_LB
LIP_SUCK_LT
LIP_SUCK_RB
LIP_SUCK_RT
LIP_TIGHTENER_L
LIP_TIGHTENER_R
LIPS_TOWARD
LOWER_LIP_DEPRESSOR_L
LOWER_LIP_DEPRESSOR_R
MOUTH_LEFT
MOUTH_RIGHT
NOSE_WRINKLER_L
NOSE_WRINKLER_R
OUTER_BROW_RAISER_L
OUTER_BROW_RAISER_R
UPPER_LID_RAISER_L
UPPER_LID_RAISER_R
UPPER_LIP_RAISER_L
UPPER_LIP_RAISER_R
TONGUE_OUT
```

Unified Expressions output — 64:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EYES_CLOSED_L, LID_TIGHTENER_L
EyeClosedRight ← EYES_CLOSED_R, LID_TIGHTENER_R
Openness = 1 − clamp(C + (C·T)²)
```

Notes:
- Not read: EYES_LOOK_* (8), TONGUE_TIP_INTERDENTAL, TONGUE_TIP_ALVEOLAR, TONGUE_FRONT_DORSAL_PALATE, TONGUE_MID_DORSAL_PALATE, TONGUE_BACK_DORSAL_VELAR, TONGUE_RETREAT.

## Virtual Desktop
- Registry version: VirtualDesktop.VRCFaceTracking.zip (DLL 1.4)
- Verified against: VirtualDesktop.FaceTracking.dll (closed source, decompiled)
- FaceState shared memory: 70 weights. Gaze from LeftEyePose/RightEyePose (orientation), pupil = constant 5 mm.

Common (both formats) — Expressions enum — 55:
```
BrowLowererL
BrowLowererR
CheekPuffL
CheekPuffR
CheekRaiserL
CheekRaiserR
CheekSuckL
CheekSuckR
ChinRaiserB
ChinRaiserT
DimplerL
DimplerR
EyesClosedL
EyesClosedR
InnerBrowRaiserL
InnerBrowRaiserR
JawDrop
JawSidewaysLeft
JawSidewaysRight
JawThrust
LidTightenerL
LidTightenerR
LipCornerDepressorL
LipCornerDepressorR
LipCornerPullerL
LipCornerPullerR
LipFunnelerLb
LipFunnelerLt
LipFunnelerRb
LipFunnelerRt
LipPressorL
LipPressorR
LipPuckerL
LipPuckerR
LipStretcherL
LipStretcherR
LipSuckLb
LipSuckLt
LipSuckRb
LipSuckRt
LipTightenerL
LipTightenerR
LipsToward
LowerLipDepressorL
LowerLipDepressorR
MouthLeft
MouthRight
NoseWrinklerL
NoseWrinklerR
OuterBrowRaiserL
OuterBrowRaiserR
UpperLidRaiserL
UpperLidRaiserR
UpperLipRaiserL
UpperLipRaiserR
```

Tongue, Meta format (FaceFlags & 2 == 0) — 2:
```
TongueTipAlveolar
TongueOut
```

Tongue, Android format (FaceFlags & 2 != 0), indices 63–67 (the DLL has no names for them; named here by purpose: they feed UE TongueOut/Left/Right/Up/Down) — 5:
```
Tongue_Out
Tongue_Left
Tongue_Right
Tongue_Up
Tongue_Down
```

Unified Expressions output — 69:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyesClosedL, LidTightenerL
EyeClosedRight ← EyesClosedR, LidTightenerR
Openness = 1 − clamp(C + C·T), only when IsEyeFollowingBlendshapesValid
```

Notes:
- Not read: EyesLook* (8), TongueTipInterdental, TongueFrontDorsalPalate, TongueMidDorsalPalate, TongueBackDorsalVelar, TongueRetreat.
- In the Android format, indices 63–67 are interpreted as Tongue Out/Left/Right/Up/Down (in the Expressions enum they have the "Meta" names TongueTipInterdental..TongueBackDorsalVelar).

## Babble (Baballonia VRCFT module)
- Registry version: 4.0.0
- Verified against: VRCFaceTracking.Baballonia.dll (VRCFaceTracking.Baballonia.zip, release vrcft-module-4.0.0)
- OSC (and BFR Link: the same Apply on the same addresses). Eye addresses are accepted in two spellings (LeftEyeX and leftEyeX, etc.).

Face — 45:
```
cheekPuffLeft
cheekPuffRight
cheekSuckLeft
cheekSuckRight
jawOpen
jawForward
jawLeft
jawRight
noseSneerLeft
noseSneerRight
mouthFunnel
mouthPucker
mouthLeft
mouthRight
mouthRollUpper
mouthRollLower
mouthShrugUpper
mouthShrugLower
mouthClose
mouthSmileLeft
mouthSmileRight
mouthFrownLeft
mouthFrownRight
mouthDimpleLeft
mouthDimpleRight
mouthUpperUpLeft
mouthUpperUpRight
mouthLowerDownLeft
mouthLowerDownRight
mouthPressLeft
mouthPressRight
mouthStretchLeft
mouthStretchRight
tongueOut
tongueUp
tongueDown
tongueLeft
tongueRight
tongueRoll
tongueBendDown
tongueCurlUp
tongueSquish
tongueFlat
tongueTwistLeft
tongueTwistRight
```

Eye — 21:
```
LeftEyeX
LeftEyeY
RightEyeX
RightEyeY
LeftEyeLid
RightEyeLid
LeftEyeWiden
RightEyeWiden
LeftEyeSquint
RightEyeSquint
LeftEyeBrow
RightEyeBrow
LeftEyeDilation
RightEyeDilation
LeftEyePupilDiameter
RightEyePupilDiameter
CombinedEyeWiden
CombinedEyeSquint
CombinedEyeBrow
CombinedEyeDilation
CombinedEyePupilDiameter
```

Unified Expressions output — 61:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowLowererRight, BrowLowererLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueSquish, TongueFlat, TongueTwistRight, TongueTwistLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEyeLid
EyeClosedRight ← RightEyeLid
Openness = as is (leftEyeLid / rightEyeLid are also accepted)
```

Notes:
- In the draft, the eye names were EyeLeftX/EyeLeftLid/...; in release 4.0.0 the module listens to LeftEyeX/LeftEyeLid/... (see the list).
- *EyeBrow → only BrowLowerer*; *EyeDilation is converted to mm (2–8 mm).

## Pico 4 SAFT (Pico4SAFTExtTrackingModule)
- Registry version: 1.6.1
- Verified against: Pico4SAFTExtTrackingModule.dll (release 1.6.1)
- 52 ARKit weights from PxrFTInfo (Legacy / Pico Connect). Gaze and Openness are computed from EyeLook*/EyeBlink.

BlendShapeIndex (0–51) — 52:
```
EyeLookDown_L
NoseSneer_L
EyeLookIn_L
BrowInnerUp
BrowDown_R
MouthClose
MouthLowerDown_R
JawOpen
MouthUpperUp_R
MouthShrugUpper
MouthFunnel
EyeLookIn_R
EyeLookDown_R
NoseSneer_R
MouthRollUpper
JawRight
BrowDown_L
MouthShrugLower
MouthRollLower
MouthSmile_L
MouthPress_L
MouthSmile_R
MouthPress_R
MouthDimple_R
MouthLeft
JawForward
EyeSquint_L
MouthFrown_L
EyeBlink_L
CheekSquint_L
BrowOuterUp_L
EyeLookUp_L
JawLeft
MouthStretch_L
MouthPucker
EyeLookUp_R
BrowOuterUp_R
CheekSquint_R
EyeBlink_R
MouthUpperUp_L
MouthFrown_R
EyeSquint_R
MouthStretch_R
CheekPuff
EyeLookOut_L
EyeLookOut_R
EyeWide_R
EyeWide_L
MouthRight
MouthDimple_L
MouthLowerDown_L
TongueOut
```

Unified Expressions output — 58:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeBlink_L
EyeClosedRight ← EyeBlink_R
Openness = scale(1 − EyeBlink)
```

Notes:
- The viseme shapes (PP, CH, o, O, I, u, RR, XX, aa, i, FF, U, TH, kk, SS, e, DD, E, nn, sil) are not read, so they were removed.
- In the code, the right eye's Gaze.y is scaled by the EyeXGazeLeft parameter (probably a typo in the module).

## ALXR Remote
- Registry version: 1.7.1
- Verified against: ALXRRemoteModule.dll (ALXRRemoteModule.zip, release v1.7.1)
- Same processing code as in ALXR Local (the ALXR/LibALXR namespaces are identical, ModuleUtils.UpdateData is called); only the transport differs (data comes over the network from the client).

FB (XR_FB_face_tracking, 63) — FBExpression — 57:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Eyes_Look_Down_L
Eyes_Look_Down_R
```

FB — only with UseEyeExpressionForGazePose (gaze from shapes) — 6:
```
Eyes_Look_Left_L
Eyes_Look_Left_R
Eyes_Look_Right_L
Eyes_Look_Right_R
Eyes_Look_Up_L
Eyes_Look_Up_R
```

FB_V2 (XR_FB_face_tracking2, 70) — FBExpression2 — 63:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Eyes_Look_Down_L
Eyes_Look_Down_R
Tongue_Tip_interdental
Tongue_Tip_alveolar
Tongue_Front_Dorsal_Palate
Tongue_mid_Dorsal_Palate
Tongue_Back_Dorsal_velar
Tongue_Out
```

Android (XR_ANDROID_face_tracking, 68) — XrFaceParameterIndicesANDROID — 68:
```
Brow_Lowerer_L
Brow_Lowerer_R
Cheek_Puff_L
Cheek_Puff_R
Cheek_Raiser_L
Cheek_Raiser_R
Cheek_Suck_L
Cheek_Suck_R
Chin_Raiser_B
Chin_Raiser_T
Dimpler_L
Dimpler_R
Eyes_Closed_L
Eyes_Closed_R
Eyes_Look_Down_L
Eyes_Look_Down_R
Eyes_Look_Left_L
Eyes_Look_Left_R
Eyes_Look_Right_L
Eyes_Look_Right_R
Eyes_Look_Up_L
Eyes_Look_Up_R
Inner_Brow_Raiser_L
Inner_Brow_Raiser_R
Jaw_Drop
Jaw_Sideways_Left
Jaw_Sideways_Right
Jaw_Thrust
Lid_Tightener_L
Lid_Tightener_R
Lip_Corner_Depressor_L
Lip_Corner_Depressor_R
Lip_Corner_Puller_L
Lip_Corner_Puller_R
Lip_Funneler_LB
Lip_Funneler_LT
Lip_Funneler_RB
Lip_Funneler_RT
Lip_Pressor_L
Lip_Pressor_R
Lip_Pucker_L
Lip_Pucker_R
Lip_Stretcher_L
Lip_Stretcher_R
Lip_Suck_LB
Lip_Suck_LT
Lip_Suck_RB
Lip_Suck_RT
Lip_Tightener_L
Lip_Tightener_R
Lips_Toward
Lower_Lip_Depressor_L
Lower_Lip_Depressor_R
Mouth_Left
Mouth_Right
Nose_Wrinkler_L
Nose_Wrinkler_R
Outer_Brow_Raiser_L
Outer_Brow_Raiser_R
Upper_Lid_Raiser_L
Upper_Lid_Raiser_R
Upper_Lip_Raiser_L
Upper_Lip_Raiser_R
Tongue_Out
Tongue_Left
Tongue_Right
Tongue_Up
Tongue_Down
```

HTC eye (XR_HTC_facial_tracking) — XrEyeExpressionHTC — 6:
```
LeftBlink
LeftWide
RightBlink
RightWide
LeftSqueeze
RightSqueeze
```

HTC lip — XrLipExpressionHTC — 33:
```
JawRight
JawLeft
JawForward
JawOpen
MouthApeShape
MouthUpperRight
MouthUpperLeft
MouthLowerRight
MouthLowerLeft
MouthUpperOverturn
MouthLowerOverturn
MouthPout
MouthSmileRight
MouthSmileLeft
MouthSadRight
MouthSadLeft
CheekPuffRight
CheekPuffLeft
CheekSuck
MouthUpperUpRight
MouthUpperUpLeft
MouthLowerDownRight
MouthLowerDownLeft
MouthUpperInside
MouthLowerInside
MouthLowerOverlay
TongueLongStep1
TongueLeft
TongueRight
TongueUp
TongueDown
TongueRoll
TongueLongStep2
```

Unified Expressions output — 70:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (default) / NonLinearLidTightening / SmoothTransition:
```
EyeClosedLeft  ← Eyes_Closed_L, Lid_Tightener_L
EyeClosedRight ← Eyes_Closed_R, Lid_Tightener_R
Openness = Linear: 1 − clamp(C + C·T); NonLinear: 1 − clamp(C + C·(2T / 2^(2T))); Smooth: sigmoid(1 − min(1, C + 0.5T))
```

FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression:
```
EyeClosedLeft  ← Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L
EyeClosedRight ← Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R
Openness = x = min(1, C + 0.5·LookDown + 0.5·T); o = clamp(1.1 − x·EyeLid); o += max(0, UpperLidRaiser·EyeWiden − 3(1 − o))
```

HTC (XrEyeExpressionHTC):
```
EyeClosedLeft  ← LeftBlink
EyeClosedRight ← RightBlink
Openness = 1 − Blink
```

Pico / no expression data:
```
EyeClosedLeft  ← —
EyeClosedRight ← —
Openness = Openness = 1 (constant)
```

Notes:
- Gaze: eye poses from XR_FB_eye_tracking_social / XR_EXT_eye_gaze_interaction / XR_ANDROID_eye_tracking; pupil = constant 5 mm.
- Eyes_Look_Down_L/R in FB/FB_V2 are used when computing eye openness (MultiExpression mode).
- FB_V2: Tongue_Retreat is not read; UpdateEyeDataFBV2 (gaze from shapes for FB_V2) exists in the code but is never called.
- Android: Eyes_Look_* are used for gaze only with UseEyeExpressionForGazePose.
- HTC: XrEyeExpressionHTC Left/Right Down/Out/In/Up and the 4 TongueMorph lip shapes are not read.
- ALXRFacialExpressionType.Pico is recognized, but its data is not processed (empty case).

## SRanipal (SRanipalExtTrackingModule)
- Registry version: 1.6
- Verified against: SRanipalExtTrackingModule.dll (SRanipalTrackingModule.zip, release 1.6)

Eye: verbose_data.left/right — 3:
```
eye_openness
pupil_diameter_mm
gaze_direction_normalized
```

Eye: expression_data.left/right — 2:
```
eye_wide
eye_squeeze
```

Lip: LipShape_v2 (prediction_data.blend_shape_weight) — 33:
```
JawRight
JawLeft
JawForward
JawOpen
MouthApeShape
MouthUpperRight
MouthUpperLeft
MouthLowerRight
MouthLowerLeft
MouthUpperOverturn
MouthLowerOverturn
MouthPout
MouthSmileRight
MouthSmileLeft
MouthSadRight
MouthSadLeft
CheekPuffRight
CheekPuffLeft
CheekSuck
MouthUpperUpRight
MouthUpperUpLeft
MouthLowerDownRight
MouthLowerDownLeft
MouthUpperInside
MouthLowerInside
MouthLowerOverlay
TongueLongStep1
TongueLeft
TongueRight
TongueUp
TongueDown
TongueRoll
TongueLongStep2
```

Unified Expressions output — 63:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← verbose_data.left.eye_openness
EyeClosedRight ← verbose_data.right.eye_openness
Openness = as is, when SINGLE_EYE_DATA_EYE_OPENNESS_VALIDITY
```

Notes:
- Not Vive Pro Eye: gaze = average of the two eyes.
- eye_frown and the old EyeShape values (Eye_Left_Right/Left/Up/Down, etc.) are not read, so they were removed.
- Lip: the 4 TongueUp/Down Left/Right Morph values are not read.

## Bigscreen Beyond (BeyondExtTrackingInterface)
- Registry version: 1.2.0
- Verified against: net7.0/BeyondExtTrackingInterface.dll (Build.zip, release v1.2.0)
- Eyes only, SharedGazeData shared memory.

SharedGazeData — 10:
```
LeftEyeX
LeftEyeY
LeftEyeZ
RightEyeX
RightEyeY
RightEyeZ
LeftEyeClosedAmount
RightEyeClosedAmount
LeftEyePupilDiameterMm
RightEyePupilDiameterMm
```

Unified Expressions output: none (only Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEyeClosedAmount
EyeClosedRight ← RightEyeClosedAmount
Openness = 1 − x
```

Notes:
- CombinedX/Y/Z, Confidence and Timestamp are present in the structure but not used.

## Pimax (VRCFTPimaxModule)
- Registry version: 0.0.1
- Verified against: VRCFTPimaxModule.dll (release v0.0.1)
- Eyes only, Pimax/aSeeVR EyeTracker.

Per eye — 3:
```
PupilCenterX
PupilCenterY
Blink
```

Unified Expressions output: none (only Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← Blink
EyeClosedRight ← Blink
Openness = binary 0/1: Blink (EyeExpression) of the left/right eye + BlinkTime/WinkTime timers
```

Notes:
- Openness is binary (0/1), based on Blink with blink/wink timers; Gaze.y is shared by both eyes.

## Varjo (VRCFTVarjoModule)
- Registry version: 4.1.0
- Verified against: VRCFTVarjoModule.dll (VRCFTVarjoModule.zip, release 4.1.0)
- Eyes only, Varjo Native SDK.

GazeData — 6:
```
leftEye.forward.x
leftEye.forward.y
rightEye.forward.x
rightEye.forward.y
leftStatus
rightStatus
```

EyeMeasurements — 4:
```
leftPupilDiameterInMM
rightPupilDiameterInMM
leftEyeOpenness
rightEyeOpenness
```

Unified Expressions output — 12:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

OpennessStrategy = RestrictedSpeed (default) / Raw / Hybrid:
```
EyeClosedLeft  ← leftEyeOpenness, leftStatus
EyeClosedRight ← rightEyeOpenness, rightStatus
Openness = (x − squeezeThreshold) / range; ≤0.15 → 0 (squeeze), ≥0.9 → 1 (widen); status limits the speed/maximum
```

OpennessStrategy = Bool / Stepped:
```
EyeClosedLeft  ← leftStatus
EyeClosedRight ← rightStatus
Openness = Bool: status ≥ Compensated ? 1 : 0; Stepped: status / 3
```

Notes:
- EyeWide*/EyeSquint* and the eyebrows (BrowInnerUp/OuterUp = widen, BrowPinch/Lowerer = squeeze) are computed from eyeOpenness by thresholds; Varjo provides no separate blendshapes.

## Vive Streaming (ViveStreamingFaceTrackingModule)
- Registry version: 1.7
- Verified against: ViveStreamingFaceTrackingModule.dll (VRCFT_VSFT_Module_v1.7.zip)
- CSV string from Vive Streaming. Length 37: gaze + eye expressions + pupils; 23: gaze + pupils (pupils at indices 21/22); 21: gaze only.

Eye — EyeDataIndex — 12:
```
LEFT_EYE_DIRECTION_X
LEFT_EYE_DIRECTION_Y
RIGHT_EYE_DIRECTION_X
RIGHT_EYE_DIRECTION_Y
LEFT_EYE_OPENNESS
RIGHT_EYE_OPENNESS
LEFT_WIDE
RIGHT_WIDE
LEFT_SQUEEZE
RIGHT_SQUEEZE
LEFT_PUPIL_DIAMETER
RIGHT_PUPIL_DIAMETER
```

Lip — LipDataIndex — 33:
```
Jaw_Right
Jaw_Left
Jaw_Forward
Jaw_Open
Mouth_Ape_Shape
Mouth_Upper_Right
Mouth_Upper_Left
Mouth_Lower_Right
Mouth_Lower_Left
Mouth_Upper_Overturn
Mouth_Lower_Overturn
Mouth_Pout
Mouth_Smile_Right
Mouth_Smile_Left
Mouth_Sad_Right
Mouth_Sad_Left
Cheek_Puff_Right
Cheek_Puff_Left
Cheek_Suck
Mouth_Upper_Upright
Mouth_Upper_Upleft
Mouth_Lower_Downright
Mouth_Lower_Downleft
Mouth_Upper_Inside
Mouth_Lower_Inside
Mouth_Lower_Overlay
Tongue_Longstep1
Tongue_Left
Tongue_Right
Tongue_Up
Tongue_Down
Tongue_Roll
Tongue_Longstep2
```

Unified Expressions output — 63:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LEFT_EYE_OPENNESS
EyeClosedRight ← RIGHT_EYE_OPENNESS
Openness = as is
```

Notes:
- Not read: COMBINE_EYE_*, *_EYE_ORIGIN_*, *_EYE_DIRECTION_Z, LEFT/RIGHT_BLINK, LEFT/RIGHT_DOWN/UP/IN/OUT, 4 Tongue_*_Morph.

## HP Omnicept (VRCFTOmniceptModule)
- Registry version: 1.4.0
- Verified against: VRCFTOmniceptModule.dll (release v1.4.0)
- Eyes only, HP Omnicept Glia EyeTracking.

LeftEye / RightEye — 4:
```
Gaze.X
Gaze.Y
Openness
PupilDilation
```

Unified Expressions output: none (only Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEye.Openness, LeftEye.OpennessConfidence
EyeClosedRight ← RightEye.Openness, RightEye.OpennessConfidence
Openness = smoothed Openness, if OpennessConfidence ≥ 0.25
```

Notes:
- Values are applied only when Confidence ≥ 0.25 (Gaze.Confidence, OpennessConfidence, PupilDilationConfidence).

## MeowFace (MeowFaceExtTrackingInterface)
- Registry version: 1.3
- Verified against: MeowFaceExtTrackingInterface.dll (MeowFaceExtTrackingInterface.zip, release v1.3)
- JSON from MeowFace: the BlendShapes array (49) is read by index; EyeLeft/EyeRight (vector) → gaze.

Eye — 2:
```
EyeLeft
EyeRight
```

BlendShapes (indices used) — 33:
```
jawOpen
noseSneerLeft
noseSneerRight
mouthLeft
mouthRollLower
browOuterUpRight
mouthUpperUpLeft
browInnerUpRight
jawLeft
browInnerUpLeft
mouthUpperUpRight
mouthRight
browDownRight
eyeWideRight
browDownLeft
mouthShrugUpper
mouthRollUpper
eyeWideLeft
browOuterUpLeft
tongueOut
eyeSquintLeft
jawRight
mouthLowerDownRight
mouthLowerDownLeft
eyeSquintRight
mouthFrownLeft
mouthFrownRight
mouthSmileRight
eyeBlinkLeft
mouthPucker
eyeBlinkRight
mouthSmileLeft
mouthFunnel
```

Unified Expressions output — 54:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, JawOpen, JawRight, JawLeft, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← eyeBlinkLeft, eyeSquintLeft
EyeClosedRight ← eyeBlinkRight, eyeSquintRight
Openness = 1 − min(1, B + B^0.33 · S^1.25)
```

Notes:
- Not read: eyeLookOut/Down/Up/In (L/R), head* (Right/Up/RollRight/Down/RollLeft/Left), cheekPuff, browInnerUp; Rotation/Position are not used either.
- In the module's code, the default name for index 30 is written as "browOuterUoLeft" (a typo); values are read by index, so this has no effect.

## iFacialMocap (VRC_iFacialMocap)
- Registry version: 1.1.0
- Verified against: VRC_iFacialMocap.dll (VRC_iFacialMocap.zip, release v1.1.0-release)
- UDP from iFacialMocap (sendDataVersion=v2). Pupil = constant 5 mm.

Blendshapes — 45:
```
eyeBlink_L
eyeBlink_R
eyeSquint_L
eyeSquint_R
eyeWide_L
eyeWide_R
browInnerUp_L
browInnerUp_R
browDown_L
browDown_R
browOuterUp_L
browOuterUp_R
noseSneer_L
noseSneer_R
cheekPuff
cheekSquint_L
cheekSquint_R
jawOpen
jawLeft
jawRight
jawForward
mouthClose
mouthPucker
mouthFunnel
mouthRollUpper
mouthRollLower
mouthShrugUpper
mouthShrugLower
mouthLeft
mouthRight
mouthUpperUp_L
mouthUpperUp_R
mouthLowerDown_L
mouthLowerDown_R
mouthSmile_L
mouthSmile_R
mouthDimple_L
mouthDimple_R
mouthFrown_L
mouthFrown_R
mouthPress_L
mouthPress_R
mouthStretch_L
mouthStretch_R
tongueOut
```

Eyes / head — 3:
```
leftEye
rightEye
=head
```

Unified Expressions output — 56:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← eyeBlink_R, eyeSquint_R
EyeClosedRight ← eyeBlink_L, eyeSquint_L
Openness = 1 − clamp(B + B·S); sides are mirrored
```

Notes:
- leftEye/rightEye: angles (x,y) → Gaze; =head: 6 values (pitch, yaw, roll, posX, posY, posZ).
- In the code, the left eye's Openness is computed from eyeBlink_R/eyeSquint_R and the right eye's from eyeBlink_L/eyeSquint_L (mirroring).
