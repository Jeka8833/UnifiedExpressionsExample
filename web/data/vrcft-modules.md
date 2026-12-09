# Отслеживаемые blendshapes модулей VRCFT (vrcftstats.jeka8833.pp.ua)
Источник истины — только код: каждый модуль взят как релизный файл по ссылке «Download» из реестра и декомпилирован ilspycmd 9.1 (с VRCFaceTracking.Core/SDK для разрешения enum'ов). Для FoxyFace дополнительно использован исходник приложения. Перечислено то, что модуль **реально читает** (а не весь enum SDK). Индексы массивов сопоставлены с enum'ами из того же DLL.
Для каждого модуля: нативные входные данные (именами из кода модуля), итоговые Unified Expressions, которые модуль выставляет, и источники EyeClosedLeft / EyeClosedRight.

## EyeClosedLeft / EyeClosedRight — сводка

Это не Unified Expression: VRCFT вычисляет `v2/EyeClosedLeft = 1 − Eye.Left.Openness`, `v2/EyeClosedRight = 1 − Eye.Right.Openness` (`v2/EyeClosed` — среднее), см. VRCFaceTracking.Core/Params/Expressions/UnifiedExpressionsParameters.cs. Ниже — какие нативные значения модуль пишет в Openness.

| Модуль | Вариант | EyeClosedLeft ← | EyeClosedRight ← |
|---|---|---|---|
| ETVR Tracking Module | OSC v2, два глаза | EyeLidLeft | EyeLidRight |
| ETVR Tracking Module | OSC v2, один глаз | EyeLid | EyeLid |
| ETVR Tracking Module | OSC v1 | LeftEyeLidExpandedSqueeze | RightEyeLidExpandedSqueeze |
| PlayStation VR2 Module | — | left.blink, left.is_blink_valid | right.blink, right.is_blink_valid |
| SteamLink VRCFT Module | — | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| cympleFaceTracking | — | EyeLidCloseLeft | EyeLidCloseRight |
| ALVR Module | FaceFb / Face2Fb | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| ALVR Module | FacePico | EyeBlinkL, EyeSquintL | EyeBlinkR, EyeSquintR |
| ALVR Module | EyesHtc | LeftBlink, LeftSqueeze | RightBlink, RightSqueeze |
| LiveLink | — | EyeBlinkLeft, EyeSquintLeft | EyeBlinkRight, EyeSquintRight |
| ALXR Local | FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (по умолчанию) / NonLinearLidTightening / SmoothTransition | Eyes_Closed_L, Lid_Tightener_L | Eyes_Closed_R, Lid_Tightener_R |
| ALXR Local | FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression | Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L | Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R |
| ALXR Local | HTC (XrEyeExpressionHTC) | LeftBlink | RightBlink |
| ALXR Local | Pico / нет данных о выражениях | — | — |
| FoxyFace VRCFT Interface | модуль: EyeOpennessLeft/Right; приложение: MediaPipe | EyeBlinkLeft | EyeBlinkRight |
| Quest Pro OpenXR (VRCFT - Quest OpenXR) | — | EYES_CLOSED_L, LID_TIGHTENER_L | EYES_CLOSED_R, LID_TIGHTENER_R |
| Virtual Desktop | — | EyesClosedL, LidTightenerL | EyesClosedR, LidTightenerR |
| Babble (Baballonia VRCFT module) | — | LeftEyeLid | RightEyeLid |
| Pico 4 SAFT (Pico4SAFTExtTrackingModule) | — | EyeBlink_L | EyeBlink_R |
| ALXR Remote | FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (по умолчанию) / NonLinearLidTightening / SmoothTransition | Eyes_Closed_L, Lid_Tightener_L | Eyes_Closed_R, Lid_Tightener_R |
| ALXR Remote | FB / FB_V2 / Android, FBEyeOpennessMode = MultiExpression | Eyes_Closed_L, Eyes_Look_Down_L, Lid_Tightener_L, Upper_Lid_Raiser_L | Eyes_Closed_R, Eyes_Look_Down_R, Lid_Tightener_R, Upper_Lid_Raiser_R |
| ALXR Remote | HTC (XrEyeExpressionHTC) | LeftBlink | RightBlink |
| ALXR Remote | Pico / нет данных о выражениях | — | — |
| SRanipal (SRanipalExtTrackingModule) | — | verbose_data.left.eye_openness | verbose_data.right.eye_openness |
| Bigscreen Beyond (BeyondExtTrackingInterface) | — | LeftEyeClosedAmount | RightEyeClosedAmount |
| Pimax (VRCFTPimaxModule) | — | Blink | Blink |
| Varjo (VRCFTVarjoModule) | OpennessStrategy = RestrictedSpeed (по умолчанию) / Raw / Hybrid | leftEyeOpenness, leftStatus | rightEyeOpenness, rightStatus |
| Varjo (VRCFTVarjoModule) | OpennessStrategy = Bool / Stepped | leftStatus | rightStatus |
| Vive Streaming (ViveStreamingFaceTrackingModule) | — | LEFT_EYE_OPENNESS | RIGHT_EYE_OPENNESS |
| HP Omnicept (VRCFTOmniceptModule) | — | LeftEye.Openness, LeftEye.OpennessConfidence | RightEye.Openness, RightEye.OpennessConfidence |
| MeowFace (MeowFaceExtTrackingInterface) | — | eyeBlinkLeft, eyeSquintLeft | eyeBlinkRight, eyeSquintRight |
| iFacialMocap (VRC_iFacialMocap) | — | eyeBlink_R, eyeSquint_R | eyeBlink_L, eyeSquint_L |

## ETVR Tracking Module
- Версия в реестре: 0.0.5
- Проверено по: ETVRTrackingModule.dll (релиз 0.0.5)
- Только глаза, по OSC. Мимика не поддерживается (Supported = eye only).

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

Unified Expressions на выходе — 8:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowLowererRight, BrowLowererLeft, BrowOuterUpRight, BrowOuterUpLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

OSC v2, два глаза:
```
EyeClosedLeft  ← EyeLidLeft
EyeClosedRight ← EyeLidRight
Openness = OneEuro(EyeLid); эмуляция widen/squeeze: ± SmoothStep по порогам
```

OSC v2, один глаз:
```
EyeClosedLeft  ← EyeLid
EyeClosedRight ← EyeLid
Openness = то же, одно значение на оба глаза
```

OSC v1:
```
EyeClosedLeft  ← LeftEyeLidExpandedSqueeze
EyeClosedRight ← RightEyeLidExpandedSqueeze
Openness = OneEuro(x); при эмуляции widen и x ≥ порога → 0.8
```

Заметки:
- EyeX/EyeY/EyeLid — режим «одного глаза» (одно значение на оба глаза).
- EyeWide*/EyeSquint* эмулируются из открытости века только в V1; BrowLowerer*/BrowOuterUp* — эмуляция бровей из открытости века (опция ShouldEmulateEyebrows).

## PlayStation VR2 Module
- Версия в реестре: 0.0.4
- Проверено по: PSVR2Toolkit.VRCFT.dll (релиз v0.04, ссылка на .dll в реестре отдаёт 404, взят PSVR2Toolkit.VRCFT.zip из того же релиза)
- Только глаза, через PSVR2 Toolkit CAPI (hmd2_gaze_wearable_eye_t).

Per eye (left/right) — 5:
```
gaze_dir_norm.x
gaze_dir_norm.y
gaze_dir_norm.z
blink
pupil_dia_mm
```

Unified Expressions на выходе: нет (только Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← left.blink, left.is_blink_valid
EyeClosedRight ← right.blink, right.is_blink_valid
Openness = blink ? 0 : 1 (+ low-pass), только если is_blink_valid
```

Заметки:
- blink — булево значение, Openness = 0 или 1 (с low-pass фильтром).
- Blendshapes не выставляет.

## SteamLink VRCFT Module
- Версия в реестре: 1.0.6
- Проверено по: SteamLinkVRCFTModule.dll (LinkFTModule.zip, latest)
- OSC от SteamLink (/sl/eyeTrackedGazePoint и /sl/xrfb/facew/<имя>). Взгляд общий для обоих глаз, зрачок = константа 5 мм.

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

Unified Expressions на выходе — 64:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyesClosedL, LidTightenerL
EyeClosedRight ← EyesClosedR, LidTightenerR
Openness = 1 − clamp(C + C·T)
```

Заметки:
- Совпадает с черновиком.
- TongueCurlUp есть в словаре ueData, но ни один OSC-адрес на него не маппится — всегда 0, в список UE не включён.

## cympleFaceTracking
- Версия в реестре: v1.0 (DLL 1.5.2.0)
- Проверено по: CympleFaceTracking.dll (CympleFaceTracking.zip, релиз v1.0)
- UDP-пакет CympleFaceDataStructs; все 70 полей используются.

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

Unified Expressions на выходе — 68:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueFlat
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeLidCloseLeft
EyeClosedRight ← EyeLidCloseRight
Openness = 1 − x
```

Заметки:
- Совпадает с черновиком.

## ALVR Module
- Версия в реестре: 1.3.0
- Проверено по: ALVRModule.dll (ALVRModule.zip, релиз v1.3.0)
- UDP :41463, блоки с 8-байтным префиксом. Взгляд из кватернионов EyesQuat (по глазу) или CombQuat (общий); зрачок = константа 5 мм.

FaceFb\0\0 (63 значения) / Face2Fb\0 (70 значений) — FaceFb enum — 55:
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

Только Face2Fb — 1:
```
TongueOutFb
```

FacePico (72 значения) — FacePico enum — 44:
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

EyesHtc\0 (14 значений) — EyesHtc enum — 14:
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

LipHtc\0\0 (37 значений) — LipHtc enum — 29:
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

Unified Expressions на выходе — 69:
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

Заметки:
- FB: из 70 значений не читаются EyesLook* (8), TongueTipInterdental, TongueTipAlveolar, TongueFrontDorsalPalate, TongueMidDorsalPalate, TongueBackDorsalVelar, TongueRetreat.
- Pico: не читаются EyeLook* (8) и визем-шейпы.
- HTC lip: не читаются MouthUpperUpright/left, MouthLowerDownright/left (MouthUpperUp*/MouthLowerDown* в UE считаются из MouthUpperRight/Left и MouthLowerRight/Left) и 4 *Morph.
- HTC eyes: Left/Right Up/Down/In/Out используются для взгляда.

## LiveLink
- Версия в реестре: 1.2.0
- Проверено по: VRCFT-LiveLink.dll (релиз v1.2.0)
- Live Link Face (ARKit). Зрачок = константа 5 мм.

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

Unified Expressions на выходе — 60:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeBlinkLeft, EyeSquintLeft
EyeClosedRight ← EyeBlinkRight, EyeSquintRight
Openness = 1 − clamp(B + B·S)
```

Заметки:
- Имена — из Constants.cs модуля (порядок значений в пакете Live Link Face).
- EyeLookDown/In/Out/Up (L/R) и EyeRollLeft/Right парсятся, но нигде не используются — убраны из списка.

## ALXR Local
- Версия в реестре: 1.7.1
- Проверено по: ALXRLocalModule.dll (ALXRLocalModule.zip, релиз v1.7.1)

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

FB — только при UseEyeExpressionForGazePose (взгляд из шейпов) — 6:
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

Unified Expressions на выходе — 70:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (по умолчанию) / NonLinearLidTightening / SmoothTransition:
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

Pico / нет данных о выражениях:
```
EyeClosedLeft  ← —
EyeClosedRight ← —
Openness = Openness = 1 (константа)
```

Заметки:
- Взгляд: позы глаз из XR_FB_eye_tracking_social / XR_EXT_eye_gaze_interaction / XR_ANDROID_eye_tracking; зрачок = константа 5 мм.
- Eyes_Look_Down_L/R в FB/FB_V2 используются при расчёте открытости глаза (режим MultiExpression).
- FB_V2: Tongue_Retreat не читается; UpdateEyeDataFBV2 (взгляд из шейпов для FB_V2) в коде есть, но нигде не вызывается.
- Android: Eyes_Look_* используются для взгляда только при UseEyeExpressionForGazePose.
- HTC: не читаются XrEyeExpressionHTC Left/Right Down/Out/In/Up и 4 TongueMorph-шейпа из lip.
- ALXRFacialExpressionType.Pico распознаётся, но данные не обрабатываются (пустой case).

## FoxyFace VRCFT Interface
- Версия в реестре: 1.0.4.3
- Проверено по: FoxyFaceVRCFTInterface.dll (релиз 1.0.4.3) + исходники приложения FoxyFace (src/foxyface, current_release 1.0.6.1)
- Модуль — прозрачный прокси: принимает JSON {имя: значение}, имена = имена UnifiedExpressions + EyeX/EyeY/EyeOpenness/EyePupilDiameterMM (Left/Right) + HeadX/Y/Z/Pitch/Yaw/Roll. Реальный набор определяется приложением FoxyFace (GeneralBlendShapeEnum → VrcftPacketEncoderStream).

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

Unified Expressions на выходе — 71:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueSquish, TongueFlat, TongueTwistRight, TongueTwistLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

модуль: EyeOpennessLeft/Right; приложение: MediaPipe:
```
EyeClosedLeft  ← EyeBlinkLeft
EyeClosedRight ← EyeBlinkRight
Openness = EyeOpenness = 1 − EyeBlink (в приложении), модуль пишет как есть
```

Заметки:
- Пупил (EyePupilDiameterMM*) модулем поддерживается, но приложение его не отправляет.
- Одинаковые шейпы из MediaPipe и Babble объединяются (GeneralBlendShapeEnum, same_as).

## Quest Pro OpenXR (VRCFT - Quest OpenXR)
- Версия в реестре: 1.4.0
- Проверено по: VRCFT - Quest OpenXR.dll (QuestProLinkModule.zip, релиз 1.4.0)
- Взгляд из XR_FB_eye_tracking_social (позы глаз). Openness из EYES_CLOSED + LID_TIGHTENER.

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

Unified Expressions на выходе — 64:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EYES_CLOSED_L, LID_TIGHTENER_L
EyeClosedRight ← EYES_CLOSED_R, LID_TIGHTENER_R
Openness = 1 − clamp(C + (C·T)²)
```

Заметки:
- Не читаются: EYES_LOOK_* (8), TONGUE_TIP_INTERDENTAL, TONGUE_TIP_ALVEOLAR, TONGUE_FRONT_DORSAL_PALATE, TONGUE_MID_DORSAL_PALATE, TONGUE_BACK_DORSAL_VELAR, TONGUE_RETREAT.

## Virtual Desktop
- Версия в реестре: VirtualDesktop.VRCFaceTracking.zip (DLL 1.4)
- Проверено по: VirtualDesktop.FaceTracking.dll (закрытый код, декомпиляция)
- Shared memory FaceState: 70 весов. Взгляд из LeftEyePose/RightEyePose (ориентация), зрачок = константа 5 мм.

Общие (оба формата) — enum Expressions — 55:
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

Язык, Meta-формат (FaceFlags & 2 == 0) — 2:
```
TongueTipAlveolar
TongueOut
```

Язык, Android-формат (FaceFlags & 2 != 0), индексы 63–67 (в DLL имён нет, названия по назначению: идут в UE TongueOut/Left/Right/Up/Down) — 5:
```
Tongue_Out
Tongue_Left
Tongue_Right
Tongue_Up
Tongue_Down
```

Unified Expressions на выходе — 69:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyesClosedL, LidTightenerL
EyeClosedRight ← EyesClosedR, LidTightenerR
Openness = 1 − clamp(C + C·T), только при IsEyeFollowingBlendshapesValid
```

Заметки:
- Не читаются: EyesLook* (8), TongueTipInterdental, TongueFrontDorsalPalate, TongueMidDorsalPalate, TongueBackDorsalVelar, TongueRetreat.
- В Android-формате индексы 63–67 трактуются как Tongue Out/Left/Right/Up/Down (в enum Expressions у них «мета»-имена TongueTipInterdental..TongueBackDorsalVelar).

## Babble (Baballonia VRCFT module)
- Версия в реестре: 4.0.0
- Проверено по: VRCFaceTracking.Baballonia.dll (VRCFaceTracking.Baballonia.zip, релиз vrcft-module-4.0.0)
- OSC (и BFR Link — тот же Apply по тем же адресам). Глазные адреса принимаются в двух написаниях (LeftEyeX и leftEyeX и т.п.).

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

Unified Expressions на выходе — 61:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowLowererRight, BrowLowererLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueBendDown, TongueCurlUp, TongueSquish, TongueFlat, TongueTwistRight, TongueTwistLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEyeLid
EyeClosedRight ← RightEyeLid
Openness = как есть (также принимаются leftEyeLid / rightEyeLid)
```

Заметки:
- В черновике глазные имена были EyeLeftX/EyeLeftLid/... — в релизе 4.0.0 модуль слушает LeftEyeX/LeftEyeLid/... (см. список).
- *EyeBrow → только BrowLowerer*; *EyeDilation переводится в мм (2–8 мм).

## Pico 4 SAFT (Pico4SAFTExtTrackingModule)
- Версия в реестре: 1.6.1
- Проверено по: Pico4SAFTExtTrackingModule.dll (релиз 1.6.1)
- 52 ARKit-веса из PxrFTInfo (Legacy / Pico Connect). Взгляд и Openness считаются из EyeLook*/EyeBlink.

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

Unified Expressions на выходе — 58:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← EyeBlink_L
EyeClosedRight ← EyeBlink_R
Openness = scale(1 − EyeBlink)
```

Заметки:
- Визем-шейпы (PP, CH, o, O, I, u, RR, XX, aa, i, FF, U, TH, kk, SS, e, DD, E, nn, sil) не читаются — убраны.
- Gaze.y правого глаза в коде масштабируется параметром EyeXGazeLeft (вероятно, опечатка в модуле).

## ALXR Remote
- Версия в реестре: 1.7.1
- Проверено по: ALXRRemoteModule.dll (ALXRRemoteModule.zip, релиз v1.7.1)
- Тот же код обработки, что и в ALXR Local (namespace ALXR/LibALXR идентичны, вызывается ModuleUtils.UpdateData); отличается только транспорт (данные по сети от клиента).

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

FB — только при UseEyeExpressionForGazePose (взгляд из шейпов) — 6:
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

Unified Expressions на выходе — 70:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, MouthTightenerRight, MouthTightenerLeft, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll, TongueCurlUp
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

FB / FB_V2 / Android, FBEyeOpennessMode = LinearLidTightening (по умолчанию) / NonLinearLidTightening / SmoothTransition:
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

Pico / нет данных о выражениях:
```
EyeClosedLeft  ← —
EyeClosedRight ← —
Openness = Openness = 1 (константа)
```

Заметки:
- Взгляд: позы глаз из XR_FB_eye_tracking_social / XR_EXT_eye_gaze_interaction / XR_ANDROID_eye_tracking; зрачок = константа 5 мм.
- Eyes_Look_Down_L/R в FB/FB_V2 используются при расчёте открытости глаза (режим MultiExpression).
- FB_V2: Tongue_Retreat не читается; UpdateEyeDataFBV2 (взгляд из шейпов для FB_V2) в коде есть, но нигде не вызывается.
- Android: Eyes_Look_* используются для взгляда только при UseEyeExpressionForGazePose.
- HTC: не читаются XrEyeExpressionHTC Left/Right Down/Out/In/Up и 4 TongueMorph-шейпа из lip.
- ALXRFacialExpressionType.Pico распознаётся, но данные не обрабатываются (пустой case).

## SRanipal (SRanipalExtTrackingModule)
- Версия в реестре: 1.6
- Проверено по: SRanipalExtTrackingModule.dll (SRanipalTrackingModule.zip, релиз 1.6)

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

Unified Expressions на выходе — 63:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← verbose_data.left.eye_openness
EyeClosedRight ← verbose_data.right.eye_openness
Openness = как есть, при SINGLE_EYE_DATA_EYE_OPENNESS_VALIDITY
```

Заметки:
- Не Vive Pro Eye: взгляд = среднее двух глаз.
- eye_frown и старые EyeShape (Eye_Left_Right/Left/Up/Down и т.д.) не читаются — убраны.
- Lip: не читаются 4 TongueUp/Down Left/Right Morph.

## Bigscreen Beyond (BeyondExtTrackingInterface)
- Версия в реестре: 1.2.0
- Проверено по: net7.0/BeyondExtTrackingInterface.dll (Build.zip, релиз v1.2.0)
- Только глаза, shared memory SharedGazeData.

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

Unified Expressions на выходе: нет (только Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEyeClosedAmount
EyeClosedRight ← RightEyeClosedAmount
Openness = 1 − x
```

Заметки:
- CombinedX/Y/Z, Confidence, Timestamp присутствуют в структуре, но не используются.

## Pimax (VRCFTPimaxModule)
- Версия в реестре: 0.0.1
- Проверено по: VRCFTPimaxModule.dll (релиз v0.0.1)
- Только глаза, Pimax/aSeeVR EyeTracker.

Per eye — 3:
```
PupilCenterX
PupilCenterY
Blink
```

Unified Expressions на выходе: нет (только Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← Blink
EyeClosedRight ← Blink
Openness = бинарно 0/1: Blink (EyeExpression) левого/правого глаза + таймеры BlinkTime/WinkTime
```

Заметки:
- Openness бинарная (0/1) по Blink с таймерами моргания/подмигивания; Gaze.y общий для обоих глаз.

## Varjo (VRCFTVarjoModule)
- Версия в реестре: 4.1.0
- Проверено по: VRCFTVarjoModule.dll (VRCFTVarjoModule.zip, релиз 4.1.0)
- Только глаза, Varjo Native SDK.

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

Unified Expressions на выходе — 12:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

OpennessStrategy = RestrictedSpeed (по умолчанию) / Raw / Hybrid:
```
EyeClosedLeft  ← leftEyeOpenness, leftStatus
EyeClosedRight ← rightEyeOpenness, rightStatus
Openness = (x − squeezeThreshold) / range; ≤0.15 → 0 (squeeze), ≥0.9 → 1 (widen); статус ограничивает скорость/максимум
```

OpennessStrategy = Bool / Stepped:
```
EyeClosedLeft  ← leftStatus
EyeClosedRight ← rightStatus
Openness = Bool: status ≥ Compensated ? 1 : 0; Stepped: status / 3
```

Заметки:
- EyeWide*/EyeSquint* и брови (BrowInnerUp/OuterUp = widen, BrowPinch/Lowerer = squeeze) вычисляются из eyeOpenness по порогам — отдельных blendshapes Varjo не даёт.

## Vive Streaming (ViveStreamingFaceTrackingModule)
- Версия в реестре: 1.7
- Проверено по: ViveStreamingFaceTrackingModule.dll (VRCFT_VSFT_Module_v1.7.zip)
- Строка CSV от Vive Streaming. Длина 37 — взгляд+выражения глаз+зрачки, 23 — взгляд+зрачки (зрачки в индексах 21/22), 21 — только взгляд.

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

Unified Expressions на выходе — 63:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, CheekSuckRight, CheekSuckLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut, TongueUp, TongueDown, TongueRight, TongueLeft, TongueRoll
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LEFT_EYE_OPENNESS
EyeClosedRight ← RIGHT_EYE_OPENNESS
Openness = как есть
```

Заметки:
- Не читаются: COMBINE_EYE_*, *_EYE_ORIGIN_*, *_EYE_DIRECTION_Z, LEFT/RIGHT_BLINK, LEFT/RIGHT_DOWN/UP/IN/OUT, 4 Tongue_*_Morph.

## HP Omnicept (VRCFTOmniceptModule)
- Версия в реестре: 1.4.0
- Проверено по: VRCFTOmniceptModule.dll (релиз v1.4.0)
- Только глаза, HP Omnicept Glia EyeTracking.

LeftEye / RightEye — 4:
```
Gaze.X
Gaze.Y
Openness
PupilDilation
```

Unified Expressions на выходе: нет (только Eye: Gaze / Openness / PupilDiameter).

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← LeftEye.Openness, LeftEye.OpennessConfidence
EyeClosedRight ← RightEye.Openness, RightEye.OpennessConfidence
Openness = сглаженное Openness, если OpennessConfidence ≥ 0.25
```

Заметки:
- Значения применяются только при Confidence ≥ 0.25 (Gaze.Confidence, OpennessConfidence, PupilDilationConfidence).

## MeowFace (MeowFaceExtTrackingInterface)
- Версия в реестре: 1.3
- Проверено по: MeowFaceExtTrackingInterface.dll (MeowFaceExtTrackingInterface.zip, релиз v1.3)
- JSON от MeowFace: массив BlendShapes (49) читается по индексу; EyeLeft/EyeRight (вектор) → взгляд.

Eye — 2:
```
EyeLeft
EyeRight
```

BlendShapes (используемые индексы) — 33:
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

Unified Expressions на выходе — 54:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, JawOpen, JawRight, JawLeft, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, MouthUpperDeepenRight, MouthUpperDeepenLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthCornerSlantRight, MouthCornerSlantLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← eyeBlinkLeft, eyeSquintLeft
EyeClosedRight ← eyeBlinkRight, eyeSquintRight
Openness = 1 − min(1, B + B^0.33 · S^1.25)
```

Заметки:
- Не читаются: eyeLookOut/Down/Up/In (L/R), head* (Right/Up/RollRight/Down/RollLeft/Left), cheekPuff, browInnerUp; Rotation/Position тоже не используются.
- В коде модуля имя по умолчанию для индекса 30 записано как «browOuterUoLeft» (опечатка); чтение идёт по индексу, поэтому на работу не влияет.

## iFacialMocap (VRC_iFacialMocap)
- Версия в реестре: 1.1.0
- Проверено по: VRC_iFacialMocap.dll (VRC_iFacialMocap.zip, релиз v1.1.0-release)
- UDP от iFacialMocap (sendDataVersion=v2). Зрачок = константа 5 мм.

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

Unified Expressions на выходе — 56:
```
EyeSquintRight, EyeSquintLeft, EyeWideRight, EyeWideLeft, BrowPinchRight, BrowPinchLeft, BrowLowererRight, BrowLowererLeft, BrowInnerUpRight, BrowInnerUpLeft, BrowOuterUpRight, BrowOuterUpLeft, CheekSquintRight, CheekSquintLeft, CheekPuffRight, CheekPuffLeft, JawOpen, JawRight, JawLeft, JawForward, MouthClosed, LipSuckUpperRight, LipSuckUpperLeft, LipSuckLowerRight, LipSuckLowerLeft, LipFunnelUpperRight, LipFunnelUpperLeft, LipFunnelLowerRight, LipFunnelLowerLeft, LipPuckerUpperRight, LipPuckerUpperLeft, LipPuckerLowerRight, LipPuckerLowerLeft, MouthUpperUpRight, MouthUpperUpLeft, NoseSneerRight, NoseSneerLeft, MouthLowerDownRight, MouthLowerDownLeft, MouthUpperRight, MouthUpperLeft, MouthLowerRight, MouthLowerLeft, MouthCornerPullRight, MouthCornerPullLeft, MouthFrownRight, MouthFrownLeft, MouthStretchRight, MouthStretchLeft, MouthDimpleRight, MouthDimpleLeft, MouthRaiserUpper, MouthRaiserLower, MouthPressRight, MouthPressLeft, TongueOut
```

EyeClosedLeft / EyeClosedRight (= 1 − Eye.Openness):

```
EyeClosedLeft  ← eyeBlink_R, eyeSquint_R
EyeClosedRight ← eyeBlink_L, eyeSquint_L
Openness = 1 − clamp(B + B·S); стороны зеркалены
```

Заметки:
- leftEye/rightEye — углы (x,y) → Gaze; =head — 6 значений (pitch, yaw, roll, posX, posY, posZ).
- Openness левого глаза в коде считается из eyeBlink_R/eyeSquint_R, правого — из eyeBlink_L/eyeSquint_L (зеркалирование).
