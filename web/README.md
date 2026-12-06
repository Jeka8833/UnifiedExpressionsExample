# Unified Expressions Example (web)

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
    { "id": "tongue", "name": "Tongue", "kind": "tongue", "file": "../output/blender/tongue_vrcft.glb", "units": "cm" }
  ]
}
```

| field         | meaning                                                                         |
|---------------|---------------------------------------------------------------------------------|
| `id`          | unique id                                                                       |
| `name`        | tab label                                                                       |
| `kind`        | `face`, `tongue` or `generic`. Face models are driven by the webcam. X-ray only works on face models |
| `file`        | GLB path, relative to `models.json`                                             |
| `units`       | label used for displacement values                                              |
| `description` | tooltip (optional)                                                              |
| `hidden`      | `true` = not a main tab, only listed under **Other variants** and loaded on demand (optional) |
| `badge`, `warning` | short label and longer warning shown for hidden variants (optional) |
| `mouthTarget` | `[x, y, z]` in model space, overrides the automatic anchor for the **Mouth** view (optional) |


Only the models listed in `models.json` can be viewed; local files cannot be opened.

**Other variants** (top bar) holds reference tongues that do not follow Unified Expressions: `tongue.glb` (raw NVIDIA shapes only) and `tongue_vrcft_nvidia.glb` (the 12 standard shapes plus the 16 NVIDIA source shapes). While one is open, the viewport shows a warning.

## Features

- **Shading:** clay, heatmap of `|Δ|` from neutral (turbo colormap), direction (RGB = XYZ, or one signed axis), matcap, normals. Heatmap and direction show a legend; **Sensitivity** sets the full-scale value, **Auto** fits it to the current maximum.
- **Overlays:** wireframe, neutral ghost, axis guides with grid, displacement vectors, translucent face (X-ray).
- **Camera:** Front / 3/4 / Side / Mouth presets, **Fit** (frames the *deformed* shape), orbit / pan / zoom, auto-rotate.
- **Blendshapes:** search, region filter (brows, eyes, cheeks, nose, lips, jaw, tongue), per-shape slider, solo and reset. The info card shows the VRCFT description, muscles, FACS AU, ARKit source, displacement stats and a sculpting tip.
- **Export:** pose JSON, a PNG screenshot, and the source GLBs.
- **Webcam:** MediaPipe Face Landmarker. ARKit scores are converted to Unified Expressions (same table as `src/blendshape_compiller/face/mappings.py`), with mirroring, smoothing, gain, head rotation and **Calibrate neutral** (stores the head pose and the resting blendshape scores).

## Keyboard

`1`–`4` views · `F` fit · `C H V M N` shading · `W G A D X` overlays · `↑ ↓` select · `S` solo · `0` reset · `/` search · `T` face ↔ tongue · `?` help

The **Info** menu in the top bar lists the controls and the licenses / credits of the third-party assets.
