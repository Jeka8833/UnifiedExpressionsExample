# Unified Expressions Example (web)

Interactive 3D inspector for the face and tongue blendshapes produced by this repository
(`output/blender/*.glb`). Built with [Vite](https://vite.dev); three.js and MediaPipe come from npm
and are bundled, nothing is loaded from a CDN except the MediaPipe face model
(`face_landmarker.task` on `storage.googleapis.com`, fetched only when the webcam is started).

## Quick start

Requires Node.js 20.19+ (22 recommended). All commands run in `web/`:

```bash
npm install
npm run dev       # dev server with HMR, http://localhost:5173
npm run build     # production build -> web/dist/
npm run preview   # serve web/dist/ at http://localhost:4173
```

Webcam tracking needs a secure context: `localhost` or HTTPS.

## Layout

```
web/
├── index.html               entry page (SEO meta, About dialog, <noscript>)
├── models.json              model list; paths are models/<name>.glb
├── js/, css/                app source (ES modules, bundled by Vite)
├── public/                  copied to dist/ as-is: _headers, 404.html, favicon, og-image.png
├── tools/vite-plugin-site.js  copies GLB + MediaPipe WASM, versions models.json, SEO files
├── vite.config.js
└── wrangler.toml            Cloudflare Pages project (for `wrangler pages deploy`)
```

The Vite root is `web/` so the Python project at the repository root stays untouched; the GLBs are
read from `../output/blender/` (they are committed, because building them needs Blender and `/data/`).

### What `tools/vite-plugin-site.js` does

| file in `dist/`                     | source                                          | dev server        |
|-------------------------------------|-------------------------------------------------|-------------------|
| `models/*.glb`                      | `../output/blender/*.glb`                       | served from source |
| `mediapipe/<version>/wasm/*`        | `node_modules/@mediapipe/tasks-vision/wasm/`    | served from source |
| `models.json`                       | `models.json`, each `file` gets `?v=<sha256>`   | served as-is      |
| `robots.txt`, `sitemap.xml`         | generated from `SITE_URL`                       | –                 |
| canonical, `og:url`, `og:image`, JSON-LD | injected into `index.html` from `SITE_URL` | same              |

A small plugin was preferred over `vite-plugin-static-copy`: it needs no extra dependency, serves the
files in dev without copying them, adds the content hash to the GLB URLs, and fails the build when
`models.json` points to a GLB that does not exist.

### Caching (`public/_headers`)

- `/`, `/index.html`, `/models.json`: `max-age=0, must-revalidate` (always revalidated).
- `/assets/*` (hashed JS/CSS), `/models/*`, `/mediapipe/*`: `max-age=31536000, immutable`.
  The app loads GLBs as `models/<name>.glb?v=<hash>`, so a regenerated model gets a new URL.
  A direct link to `/models/<name>.glb` without `?v=` may stay cached in a browser for up to a year.

## SEO and `SITE_URL`

`SITE_URL` is the absolute public URL of the site, without a trailing slash, e.g.
`https://unified-expressions.pages.dev`. It is the only place the domain is configured. Set it in
`web/.env.local` (see `.env.example`) or as a Cloudflare Pages variable. Without it the build still
works, but `canonical`, `og:url`, `og:image`, `twitter:image` and `sitemap.xml` are left out.

`public/og-image.png` (1200×630) is a screenshot of the inspector. To refresh it, run `npm run build`
and `npm run preview`, then:

```bash
chrome --headless=new --window-size=1200,630 --hide-scrollbars --use-angle=swiftshader   --enable-unsafe-swiftshader --virtual-time-budget=20000 --screenshot=public/og-image.png http://localhost:4173/
```

## Deploy to Cloudflare Pages

### Git integration

Workers & Pages → Create → Pages → Connect to Git, then:

| setting                | value             |
|------------------------|-------------------|
| Framework preset       | None (or Vite)    |
| Root directory         | `web`             |
| Build command          | `npm run build`   |
| Build output directory | `dist`            |
| Environment variables  | `SITE_URL` = your production URL (Production); optional `NODE_VERSION` = `22` (`web/.node-version` already pins it) |

The whole repository is cloned, so `../output/blender/*.glb` is available during the build.

### Manual deploy with Wrangler

```bash
npm run build
npx wrangler pages deploy dist              # project name from wrangler.toml
# or: npx wrangler pages deploy dist --project-name <name>
```

`npm run deploy` runs both steps. Set `SITE_URL` in `.env.local` before building. Change `name` in
`wrangler.toml` to your Pages project name; Wrangler asks you to log in on the first run.

Limits: Cloudflare Pages allows 25 MiB per file and 20,000 files. The largest files are the MediaPipe
WASM (~9.4 MB) and `face_decomposed.glb` (~5.6 MB).

## Models (`models.json`)

```json
{
  "models": [
    { "id": "face",   "name": "Face",   "kind": "face",   "file": "models/face_decomposed.glb", "units": "cm" },
    { "id": "tongue", "name": "Tongue", "kind": "tongue", "file": "models/tongue_vrcft.glb", "units": "cm" }
  ]
}
```

`models/<name>.glb` maps to `output/blender/<name>.glb`. To add a model, put the GLB into
`output/blender/` and add an entry here.

| field         | meaning                                                                         |
|---------------|---------------------------------------------------------------------------------|
| `id`          | unique id                                                                       |
| `name`        | tab label                                                                       |
| `kind`        | `face`, `tongue` or `generic`. Face models are driven by the webcam. X-ray only works on face models |
| `file`        | GLB path, relative to `models.json` (`models/<name>.glb`)                      |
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
