# Blendshape Inspector (web)

Interactive 3D inspector for the face and tongue blendshapes produced by this repository
(`output/blender/*.glb`). Static site, no build step and no install: three.js and MediaPipe
are loaded from the jsDelivr CDN.

## Run

Browsers refuse to load GLB/JSON from `file://`, so serve the **repository root**:

```bash
python -m http.server 8000
# open http://localhost:8000/web/
```

Webcam tracking needs a secure context: `localhost` or HTTPS.

## Models (`models.json`)

```json
{
  "models": [
    { "id": "face",   "name": "Face",   "kind": "face",   "file": "../output/blender/face_decomposed.glb", "units": "cm" },
    { "id": "tongue", "name": "Tongue", "kind": "tongue", "file": "../output/blender/tongue.glb",          "units": "cm" }
  ]
}
```

| field         | meaning                                                                         |
|---------------|---------------------------------------------------------------------------------|
| `id`          | unique id                                                                       |
| `name`        | tab label                                                                       |
| `kind`        | `face`, `tongue` or `generic`. Tongue models receive the VRCFT mapping; face models are driven by the webcam. X-ray only works on face models |
| `file`        | GLB path, relative to `models.json`                                             |
| `units`       | label used for displacement values                                              |
| `description` | tooltip (optional)                                                              |
| `mouthTarget` | `[x, y, z]` in model space, overrides the automatic anchor for the **Mouth** view (optional) |

You can also drop any `.glb` onto the viewport, or use **Open GLB…**, to inspect a local file.

## Features

- **Shading:** clay, heatmap of `|Δ|` from neutral (turbo colormap), direction (RGB = XYZ, or one signed axis), matcap, normals. Heatmap and direction show a legend; **Sensitivity** sets the full-scale value, **Auto** fits it to the current maximum.
- **Overlays:** wireframe, neutral ghost, axis guides with grid, displacement vectors, translucent face (X-ray).
- **Camera:** Front / 3/4 / Side / Mouth presets, **Fit** (frames the *deformed* shape), orbit / pan / zoom, auto-rotate.
- **Blendshapes:** search, region filter (brows, eyes, cheeks, nose, lips, jaw, tongue), per-shape slider, solo and reset. The info card shows the VRCFT description, muscles, FACS AU, ARKit source, displacement stats and a sculpting tip.
- **Tongue mapping:** 12 VRCFT parameters, each a list of `target × weight` links into the 16 source shapes. Edits are auto-saved in `localStorage`; reset, import and export as JSON. Default: `data/tongue_mapping.default.json`.
- **Export:** pose JSON, a Blender script that bakes the 12 VRCFT tongue shape keys (`Basis + Σ weight·(source − Basis)`), mapping JSON, a PNG screenshot, and the source GLBs.
- **Webcam:** MediaPipe Face Landmarker. ARKit scores are converted to Unified Expressions (same table as `src/blendshape_compiller/face/mappings.py`), with mirroring, smoothing, gain, head rotation and **Calibrate neutral** (stores the head pose and the resting blendshape scores).

## Mapping JSON format

```json
{
  "format": "vrcft-tongue-mapping",
  "version": 1,
  "parameters": [
    { "name": "TongueOut", "links": [ { "target": "tongueStretch", "weight": 1.0 } ] }
  ]
}
```

Import also accepts a plain object: `{ "TongueOut": [ { "target": "...", "weight": 1 } ] }`.

## Keyboard

`1`–`4` views · `F` fit · `C H V M N` shading · `W G A D X` overlays · `↑ ↓` select · `S` solo · `0` reset · `/` search · `T` face ↔ tongue · `?` help
