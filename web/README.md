# Unified Expressions Example (web)

Interactive 3D inspector for the face and tongue blendshapes produced by this repository
(`output/blender/*.glb`). Built with [Vite](https://vite.dev); three.js and MediaPipe come from npm
and are bundled, nothing is loaded from a CDN except the MediaPipe face model
(`face_landmarker.task` on `storage.googleapis.com`, fetched only when the webcam is started).

> [!NOTE]
> Like the rest of this repository, the website was made entirely with AI.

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
└── wrangler.toml            Cloudflare Worker with static assets (for `wrangler deploy`)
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

`SITE_URL` is the absolute public URL of the site, without a trailing slash. It is the only place
the domain is configured: `web/.env` (committed) sets `SITE_URL=https://ue-example.jeka8833.pp.ua`.
A `SITE_URL` from the environment (e.g. a Cloudflare build variable) or from `web/.env.local`
overrides it. Without any value the build still works, but `canonical`, `og:url`, `og:image`,
`twitter:image` and `sitemap.xml` are left out.

`public/og-image.png` (1200×630) is a screenshot of the inspector. To refresh it, run `npm run build`
and `npm run preview`, then:

```bash
chrome --headless=new --window-size=1200,630 --hide-scrollbars --use-angle=swiftshader   --enable-unsafe-swiftshader --virtual-time-budget=20000 --screenshot=public/og-image.png http://localhost:4173/
```

## Deploy to Cloudflare

The site is deployed as a **Worker with static assets** (no Worker script): `wrangler.toml` points
`[assets]` at `./dist`, `public/_headers` sets the cache headers and `404.html` is served for unknown
paths. The same `dist/` can also be uploaded to a Pages project (see the end of this section).

### Git integration (Workers Builds)

Workers & Pages → Create → Import a repository, then in the Worker's Settings → Build:

| setting                | value                                    |
|------------------------|------------------------------------------|
| Root directory         | `web`                                    |
| Build command          | `npm run build`                          |
| Deploy command         | `npx wrangler deploy`                    |
| Build variables        | none needed; `SITE_URL` comes from `web/.env` (a build variable overrides it) |

- The Worker's name in the dashboard must match `name` in `wrangler.toml` (`unifiedexpressionsexample`).
- Live site: https://ue-example.jeka8833.pp.ua (custom domain set in the dashboard). The `*.workers.dev`
  URL and preview URLs stay enabled (`workers_dev`, `preview_urls` in `wrangler.toml`); their pages
  carry a canonical link to the custom domain.
- To override `SITE_URL`, set it under *Build → Variables and secrets* (Vite reads it at build time),
  not under the Worker's runtime variables.
- Node.js 22 comes from `web/.node-version`. The whole repository is cloned, so
  `../output/blender/*.glb` is available during the build.
- Wrangler is a pinned devDependency, so the deploy step does not download it every time.

### Manual deploy

```bash
npm run deploy        # = npm run build && wrangler deploy
```

Wrangler asks you to log in on the first run.
`npx wrangler dev` serves `dist/` locally with the same runtime, `_headers` and 404 handling.

### Cloudflare Pages (alternative)

For a Pages project use build command `npm run build`, output directory `dist`, root directory `web`
and no deploy command, or upload manually with `npx wrangler pages deploy dist --project-name <name>`.
Wrangler then prints a note that `wrangler.toml` is not a Pages config and ignores it; `_headers`
and `404.html` work the same way.

Limits (Workers static assets and Pages): 25 MiB per file, 20,000 files on the free plan. The
largest files are the MediaPipe WASM (~9.4 MB) and `face_custom.glb` (~12 MB, ~3.9 MB compressed).

## Models (`models.json`)

```json
{
  "models": [
    { "id": "face",   "name": "Face",   "kind": "face",   "file": "models/face_custom.glb", "units": "cm" },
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
| `approx` | groups of approximate GLB shapes (transferred from another model, made by AI, …): `{ shapes, tooltip, note }`. The shapes get a small **≈** mark with the `tooltip` in the shape list and the `note` in the info card (optional) |
| `mouthTarget` | `[x, y, z]` in model space, overrides the automatic anchor for the **Mouth** view (optional) |


Only the models listed in `models.json` can be viewed; local files cannot be opened.

**Other variants** (top bar) holds reference tongues that do not follow Unified Expressions: `tongue.glb` (raw NVIDIA shapes only) and `tongue_vrcft_nvidia.glb` (the 12 standard shapes plus the 16 NVIDIA source shapes). While one is open, the viewport shows a warning.

## Features

- **Shading:** clay, heatmap of `|Δ|` from neutral (turbo colormap), direction (RGB = XYZ, or one signed axis), matcap, normals. Heatmap and direction show a legend; **Sensitivity** sets the full-scale value, **Auto** fits it to the current maximum.
- **Overlays:** wireframe, neutral ghost, axis guides with grid, displacement vectors, translucent face (X-ray).
- **Camera:** Front / 3/4 / Side / Mouth presets, **Fit** (frames the *deformed* shape), orbit / pan / zoom, auto-rotate.
- **Blendshapes:** search, region filter (brows, eyes, cheeks, nose, lips, jaw, tongue), per-shape slider, solo and reset. The info card shows the VRCFT description, muscles, FACS AU, ARKit source, displacement stats and a sculpting tip.
- **Shape set:** the toggle above the blendshape list switches between **Unified Expressions** (every base shape of the
  model) and **ARKit 52** (only the official ARKit set, for avatars that use just the standard shapes). An ARKit shape is
  built in the browser as the sum of the Unified Expressions shapes it was split into (`ARKIT_SOURCES` in
  `js/data/arkit.js`), so the face shows 51 shapes and the tongue model `tongueOut`. Webcam tracking and pose export
  follow the selected set; reference variants always show their own shapes.
- **VRCFT modules:** each shape in the list shows how many VRCFaceTracking modules set it, and the info card lists them.
  The **Module coverage** view (`#modules`) is a table of modules (columns) × Unified Expressions (rows):
  hide rows / columns, sort them, and use **Min. usage** to keep (or dim) only shapes set by at least N of the
  visible modules. `EyeClosedLeft/Right` are included too: they are not expressions (VRCFT sets them to
  1 − eye openness), and hovering a cell shows which native values the module reads for them.
  Every Unified Expression gets a row, even if no module sets it. Shapes no module can drive
  properly (`NOT_RECOMMENDED` in `js/data/modules.js`) are tagged *don't create*.
  The data is `js/data/vrcftModules.json`, generated from `data/vrcft-modules.md` with
  `node tools/build-module-usage.mjs` (rerun it after editing the markdown).
- **Export:** pose JSON, a PNG screenshot, and the source GLBs.
- **Webcam:** MediaPipe Face Landmarker. ARKit scores are converted to Unified Expressions (same table as `src/blendshape_compiller/face/mappings.py`), with mirroring, smoothing, gain, head rotation and **Calibrate neutral** (stores the head pose and the resting blendshape scores).

## Keyboard

`1`–`4` views · `F` fit · `C H V M N` shading · `W G A D X` overlays · `↑ ↓` select · `S` solo · `0` reset · `/` search · `T` face ↔ tongue · `?` help

The **Info** menu in the top bar lists the controls and the licenses / credits of the third-party assets.
