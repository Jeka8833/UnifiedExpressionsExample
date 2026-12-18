# Unified Expressions Example

Reference face and tongue meshes for the
[Unified Expressions](https://docs.vrcft.io/docs/tutorial-avatars/tutorial-avatars-extras/unified-blendshapes)
blendshape standard of [VRCFaceTracking](https://github.com/benaclejames/VRCFaceTracking) (VRCFT).
Every standard shape is stored as a separate blendshape, so avatar creators and tool authors can see
and measure exactly how each shape is supposed to move.

> [!NOTE]
> This repository was made entirely with AI: the code, the model-building pipeline, the website and the
> documentation.

<a href="https://ue-example.jeka8833.pp.ua"><img src="docs/images/inspector-face.webp" alt="Face model in the online inspector: smile pose with the displacement heatmap" width="100%"></a>

- **Face**: the [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) face, head and neck (ICT geometries
  #0 and #1: vertices `[0:11247]`, polygons `[0:11143]`), with its ARKit shapes
  decomposed into the **65 Unified Expressions base shapes** (brows, eyes, cheeks, nose, lips, mouth,
  jaw), split into left and right sides where the standard does.
- **Tongue**: the NVIDIA Audio2Face-3D Claire tongue with the **12 Unified Expressions tongue shapes**
  (`TongueOut`, `TongueUp`, `TongueDown`, `TongueLeft`, `TongueRight`, `TongueRoll`, `TongueBendDown`,
  `TongueCurlUp`, `TongueSquish`, `TongueFlat`, `TongueTwistLeft`, `TongueTwistRight`).

## Online inspector

**<https://ue-example.jeka8833.pp.ua>**

The compiled models can be viewed in the browser, no installation needed: per-shape sliders with the
VRCFT description, muscles and FACS action unit of each shape, displacement heatmaps and vectors, the
ARKit → Unified Expressions correspondence, and a webcam mode that drives the model with your own face
(MediaPipe), and a **Module coverage** table showing which Unified Expressions each VRCFaceTracking
tracking module sets. The source of the site is in [`web/`](web/) (see [`web/README.md`](web/README.md)).

The face shown there is `face_custom.glb`: the 65 decomposed shapes plus 20 extra shapes, marked with
**≈** in the shape list. They may contain errors and are not guaranteed to be anatomically correct:

- 12 shapes were transferred from another head model (see below);
- 8 shapes (`JawMandibleRaise`, `LipSuckCornerLeft/Right`, `MouthCornerSlantLeft/Right`,
  `MouthTightenerLeft/Right`, `ThroatSwallow`) were made by Claude Code (AI), so they may be inaccurate.

`face.glb` holds only the 65 decomposed shapes.

Face shapes combine freely. The heatmap shows how far each vertex moves from the neutral mesh:

<table>
  <tr>
    <td align="center"><img src="docs/images/pose-smile.webp" alt="Smile" width="200"><br><sub>Smile</sub></td>
    <td align="center"><img src="docs/images/pose-frown.webp" alt="Frown" width="200"><br><sub>Frown</sub></td>
    <td align="center"><img src="docs/images/pose-pucker.webp" alt="Pucker" width="200"><br><sub>Pucker</sub></td>
    <td align="center"><img src="docs/images/pose-wink.webp" alt="Wink" width="200"><br><sub>Wink</sub></td>
  </tr>
</table>

Tongue shapes are different: most of them come in opposite pairs, and the two shapes of a pair must
not be active at the same time. In VRCFT each pair is driven by one signed parameter, so only one side
of a pair is ever non-zero:

| Opposite pairs (never combined) |
|---|
| `TongueUp` ↔ `TongueDown` |
| `TongueLeft` ↔ `TongueRight` |
| `TongueCurlUp` ↔ `TongueBendDown` |
| `TongueTwistLeft` ↔ `TongueTwistRight` |

`TongueOut`, `TongueRoll`, `TongueSquish` and `TongueFlat` have no opposite. Shapes from different pairs can be mixed, as in the
screenshot below.

<a href="https://ue-example.jeka8833.pp.ua"><img src="docs/images/inspector-tongue.webp" alt="Tongue model in the online inspector: TongueOut, TongueCurlUp and TongueTwistLeft" width="100%"></a>

## How the face shapes are split

ICT-FaceKit ships 57 ARKit-style expression shapes, but Unified Expressions is finer: some ARKit
shapes cover several Unified Expressions shapes. 45 of the 65 face shapes map one-to-one (`eyeBlink_L` →
`EyeClosedLeft`, `jawOpen` → `JawOpen`, …). The other 20 are cut out of 8 ARKit shapes:

| ARKit source | Unified Expressions parts | Split by |
|---|---|---|
| `mouthFunnel`, `mouthPucker` | `Lip{Funnel,Pucker}{Upper,Lower}{Left,Right}` (4 each) | left/right × upper/lower lip |
| `mouthRollUpper`, `mouthRollLower` | `LipSuck{Upper,Lower}{Left,Right}` | left/right |
| `mouthLeft`, `mouthRight` | `Mouth{Upper,Lower}{Left,Right}` | upper/lower lip |
| `browDown_L`, `browDown_R` | `BrowPinch{Left,Right}` + `BrowLowerer{Left,Right}` | inner/outer part of the brow |

Each part keeps its own region of the source shape with a soft border, and all parts together at
weight 1 give exactly the original ARKit shape.

The images below use the same heatmap scale within each row. "Left" is the avatar's left, which is on
the right side of the image.

<table>
  <tr>
    <td align="center"><img src="docs/images/splits/split-pucker-source.webp" alt="ARKit mouthPucker" width="150"><br><sub>ARKit <code>mouthPucker</code><br>= sum of the parts</sub></td>
    <td align="center"><img src="docs/images/splits/split-pucker-LipPuckerUpperLeft.webp" alt="LipPuckerUpperLeft" width="150"><br><sub>LipPuckerUpperLeft</sub></td>
    <td align="center"><img src="docs/images/splits/split-pucker-LipPuckerUpperRight.webp" alt="LipPuckerUpperRight" width="150"><br><sub>LipPuckerUpperRight</sub></td>
    <td align="center"><img src="docs/images/splits/split-pucker-LipPuckerLowerLeft.webp" alt="LipPuckerLowerLeft" width="150"><br><sub>LipPuckerLowerLeft</sub></td>
    <td align="center"><img src="docs/images/splits/split-pucker-LipPuckerLowerRight.webp" alt="LipPuckerLowerRight" width="150"><br><sub>LipPuckerLowerRight</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/splits/split-rollupper-source.webp" alt="ARKit mouthRollUpper" width="150"><br><sub>ARKit <code>mouthRollUpper</code></sub></td>
    <td align="center"><img src="docs/images/splits/split-rollupper-LipSuckUpperLeft.webp" alt="LipSuckUpperLeft" width="150"><br><sub>LipSuckUpperLeft</sub></td>
    <td align="center"><img src="docs/images/splits/split-rollupper-LipSuckUpperRight.webp" alt="LipSuckUpperRight" width="150"><br><sub>LipSuckUpperRight</sub></td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/splits/split-mouthleft-source.webp" alt="ARKit mouthLeft" width="150"><br><sub>ARKit <code>mouthLeft</code></sub></td>
    <td align="center"><img src="docs/images/splits/split-mouthleft-MouthUpperLeft.webp" alt="MouthUpperLeft" width="150"><br><sub>MouthUpperLeft</sub></td>
    <td align="center"><img src="docs/images/splits/split-mouthleft-MouthLowerLeft.webp" alt="MouthLowerLeft" width="150"><br><sub>MouthLowerLeft</sub></td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/splits/split-browdown-source.webp" alt="ARKit browDown_L" width="150"><br><sub>ARKit <code>browDownLeft</code></sub></td>
    <td align="center"><img src="docs/images/splits/split-browdown-BrowPinchLeft.webp" alt="BrowPinchLeft" width="150"><br><sub>BrowPinchLeft</sub></td>
    <td align="center"><img src="docs/images/splits/split-browdown-BrowLowererLeft.webp" alt="BrowLowererLeft" width="150"><br><sub>BrowLowererLeft</sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

## What is in `output/`

All results are committed, so you can use them without running anything.

| Folder | Contents | Use it for |
|---|---|---|
| [`output/face/decomposed/`](output/face/decomposed/) | `generic_neutral_mesh.obj` + one full-mesh `.obj` per Unified Expressions face shape (65), plus the material `.mtl` | Importing the face shapes into any 3D tool; every OBJ has the same topology and vertex order as the neutral mesh |
| [`output/tongue/obj/`](output/tongue/obj/) | `neutral.obj` + the 16 raw Claire tongue shapes with NVIDIA naming (`tongueUp`, `tongueRollLeft`, …) | The original NVIDIA tongue shapes as plain meshes |
| [`output/blender/`](output/blender/) | `.glb` files: neutral mesh + every shape as a glTF morph target | Blender, game engines, three.js; these are the files shown on the website |
| [`output/svd/`](output/svd/) | One `.npz` per `.glb`: the SVD of the morph-target matrix | Numerical work: fitting shape weights, comparing poses, analysing the shape space (format below) |

The `.glb` files in `output/blender/`:

| File | Shapes | Notes |
|---|---|---|
| `face.glb` | 65 | Unified Expressions face |
| `face_custom.glb` | 85 | The 65 face shapes + 12 extra shapes transferred from another head model with `facekit transfer` (below) + 8 shapes made by Claude Code (may be inaccurate) |
| `tongue_vrcft.glb` | 12 | **Unified Expressions tongue**, the main tongue model |
| `tongue.glb` | 16 | Raw NVIDIA Claire shapes, *not* Unified Expressions (reference only) |
| `tongue_vrcft_nvidia.glb` | 28 | 16 raw NVIDIA shapes + the 12 Unified Expressions shapes (reference only) |

Units are centimetres. `tongue_vrcft.glb` and `tongue_vrcft_nvidia.glb` were baked by hand from the
NVIDIA shapes and are **not** regenerated by `facekit run`; the pipeline only reads them for the SVD step.
`face_custom.glb` is not regenerated by `facekit run` either: it comes from `facekit transfer`, with the
Claude Code shapes added afterwards.

## Format of `output/svd/*.npz`

Each file is a plain NumPy archive (no pickle) built from the morph targets of the `.glb` with the
same name. The morph-target position deltas are stacked into a matrix

```
A  (N x K),  N = 3 * vertices,  K = number of shapes
column k = delta of shape k, flattened as x0, y0, z0, x1, y1, z1, ...
```

using the vertex order and coordinate system of the `.glb`, and decomposed with a thin SVD
`A ≈ U · diag(S) · Vt`. Singular values below `rcond * S[0]` are dropped.

| Key | dtype | Shape | Meaning |
|---|---|---|---|
| `U` | float64 | `(N, rank)` | Left singular vectors: orthonormal basis of the displacement space |
| `S` | float64 | `(rank,)` | Singular values, descending |
| `Vt` | float64 | `(rank, K)` | Right singular vectors (transposed) |
| `SVt` | float64 | `(rank, K)` | `diag(S) · Vt`, precomputed |
| `names` | unicode | `(K,)` | Shape name of each column of `A` (same order as the morph targets in the `.glb`) |
| `rank` | int64 | scalar | Number of kept singular values |
| `rcond` | float64 | scalar | Relative truncation threshold used (default `1e-10`) |
| `pinv` | float64 | `(K, N)` | *Optional* (`--pinv`): pseudo-inverse `V · diag(1/S) · Uᵀ` |
| `A` | float64 | `(N, K)` | *Optional* (`--save-matrix`): the input matrix itself |

The committed files have full rank (`rank == K`):

| File | Vertices | N | K = rank |
|---|---|---|---|
| `face.npz` | 11657 | 34971 | 65 |
| `face_custom.npz` | 11657 | 34971 | 85 |
| `tongue.npz` | 5602 | 16806 | 16 |
| `tongue_vrcft.npz` | 5602 | 16806 | 12 |
| `tongue_vrcft_nvidia.npz` | 5602 | 16806 | 28 |

Typical uses:

```python
import numpy as np

d = np.load("output/svd/face.npz")
U, S, Vt, SVt, names = d["U"], d["S"], d["Vt"], d["SVt"], d["names"]

# Mesh displacement (N,) for a vector of shape weights w (K,)
w = np.zeros(len(names)); w[list(names).index("JawOpen")] = 1.0
delta = U @ (SVt @ w)                      # == A @ w
vertices_offset = delta.reshape(-1, 3)    # (vertices, 3)

# Least-squares shape weights that best reproduce a displacement (N,)
w_fit = Vt.T @ ((U.T @ delta) / S)         # == pinv @ delta

# Distance between two poses in vertex space, computed in only K dimensions:
# ||A @ x - A @ y|| == ||SVt @ x - SVt @ y||
x = w * 0.5
dist = np.linalg.norm(SVt @ (w - x))
```

## Reproducing the results

Requirements: Python 3.10+ and `git` (optional, used for a sparse checkout of ICT-FaceKit).
Blender is **not** required. The upstream assets (about 500 MB) are downloaded into `data/raw/`,
which is git-ignored.

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    Linux/macOS: source .venv/bin/activate
pip install -e ".[dev]"

facekit run
```

`facekit run` executes the whole pipeline:

1. **fetch**: downloads ICT-FaceKit, the NVIDIA Maya-ACE Claire scene (`.ma`, for the tongue
   topology) and `bs_tongue.npz` from Hugging Face;
2. **face**: decomposes the ARKit shapes into Unified Expressions → `output/face/decomposed/`, then
   verifies the result against the source;
3. **tongue**: extracts the Claire tongue shapes → `output/tongue/obj/`;
4. **glb**: exports the OBJs to `output/blender/*.glb`;
5. **svd**: converts every `.glb` in `output/blender/` to `output/svd/*.npz`.

Individual steps:

```bash
facekit fetch --only face|maya|tongue   # download only some assets
facekit face decompose                  # face OBJs only
facekit face verify
facekit tongue extract                  # tongue OBJs only
facekit glb                             # re-export OBJ -> GLB
facekit svd                             # GLB -> NPZ
facekit svd --backend mpmath --digits 30 --pinv   # high-precision SVD, also store pinv
facekit run --skip-fetch --skip-tongue  # flags to skip parts of the pipeline
facekit --help                          # all commands and options
```

Run the tests with `pytest`. To run the website locally, see [`web/README.md`](web/README.md)
(`cd web && npm install && npm run dev`).

### Transferring shapes from another model

`facekit transfer` moves blendshapes from any mesh to another one with a different topology, for
example expressions of another head model onto the ICT face:

```bash
facekit transfer path/to/Source_Neutral.obj output/face/decomposed/generic_neutral_mesh.obj \
  --shape-glob "Source_*.obj" --strip-prefix Source_ \
  --rename CheekSuck_L=CheekSuckLeft --rename CheekSuck_R=CheekSuckRight \
  -o output/transfer/shapes --output-glb output/blender/face_custom.glb \
  --base-glb output/blender/face.glb
```

The first argument is the source neutral; every source shape must have the same vertex order. The
target can be an `.obj` (the OBJs keep its UVs and groups) or a `.glb` (`--output-glb` writes a copy
with the new shapes added as morph targets). With an `.obj` target, `--base-glb` names the GLB
exported from that OBJ: the shapes are computed on the float64 OBJ and written to the copy of that
GLB with a single float32 rounding, so prefer this over a `.glb` target, whose positions are already
float32. The target is fitted onto the source surface (similarity
ICP, then non-rigid ICP), each target vertex is bound to the nearest source triangle, and the source
deltas are sampled there and brought back into target space. Both models must face the same way
(`--forward`, default `+z`) and use similar units (`--init-scale` otherwise); for very different
proportions, pass `--landmarks pairs.json` with `[source_vertex, target_vertex]` index pairs.

## Licenses

The code of this repository is released under the [MIT License](LICENSE), © 2026 Jeka8833.

The 3D models in `output/` are derived from the third-party assets below and are distributed under
the MIT License of this project (see the note below the table):

| Asset | Used for | License |
|---|---|---|
| [VRCFaceTracking](https://github.com/benaclejames/VRCFaceTracking) | Unified Expressions blendshape standard | [Apache License 2.0](https://github.com/benaclejames/VRCFaceTracking/blob/master/LICENSE), © benaclejames |
| [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) | Face mesh and blendshapes | MIT License, © 2020 USC Institute for Creative Technologies |
| [NVIDIA Maya-ACE](https://github.com/NVIDIA/Maya-ACE/tree/release/2.0) | Claire ARKit sample scene (tongue topology) | [MIT License](https://raw.githubusercontent.com/NVIDIA/Maya-ACE/release/2.0/LICENSE.txt), © 2024 NVIDIA Corporation |
| [NVIDIA Audio2Face-3D v2.3.1 Claire](https://huggingface.co/nvidia/Audio2Face-3D-v2.3.1-Claire) | Tongue blendshapes (`bs_tongue.npz`) | [NVIDIA Open Model License](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/) |
| [three.js](https://threejs.org/) · [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | Website: 3D rendering and webcam face tracking | MIT · Apache License 2.0 |

> **Note on the 3D models.** Technically, all 3D models in `output/` (OBJ, GLB and NPZ) are
> distributed under the MIT License of this project. The face is derived from MIT-licensed
> ICT-FaceKit. The tongue shapes are derived from `bs_tongue.npz` of NVIDIA Audio2Face-3D Claire,
> which is published under the NVIDIA Open Model License. That license does not forbid
> redistribution. It lets the author of a derivative work offer that work under their own license
> terms, provided the use of the original material still complies with the NVIDIA license. When you
> redistribute the models, keep the copyright notices of the assets above. For the tongue shapes,
> also include a copy of the NVIDIA Open Model License and a notice that the source data is licensed
> by NVIDIA Corporation under that license.

Thanks to the [VRCFaceTracking documentation](https://github.com/VRCFaceTracking/docs) team for the
Unified Expressions blendshape descriptions used on the website. Their documentation does not state a
license; all rights remain with its authors.
