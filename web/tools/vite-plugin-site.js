// Vite plugin for the inspector site.
//
//  * Serves (dev) and emits (build) files that live outside the Vite root:
//      ../output/blender/*.glb                  -> /models/*.glb
//      node_modules/@mediapipe/tasks-vision/wasm -> /mediapipe/<version>/wasm/*
//  * Emits models.json with a content hash on every GLB URL (`models/x.glb?v=<hash>`), so the
//    GLBs can be cached as immutable while models.json itself is always revalidated.
//    The build fails if models.json points to a GLB that does not exist.
//  * Injects the tags that need the absolute site URL (canonical, og:url, og:image, JSON-LD)
//    and generates robots.txt and sitemap.xml.

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const MIME = {
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.js': 'text/javascript; charset=utf-8',
};

/**
 * @param {object} opts
 * @param {string} opts.root          Vite root (web/)
 * @param {string} opts.modelsDir     directory with the GLB files
 * @param {string} opts.siteUrl       absolute site URL without trailing slash, or '' if unknown
 * @param {object} opts.og            { image, width, height, alt } for the preview image in public/
 */
export default function sitePlugin({ root, modelsDir, siteUrl, og }) {
  const require = createRequire(path.join(root, 'package.json'));
  // The package's "exports" hide package.json, so locate it next to the resolved entry file.
  const mpDir = path.dirname(require.resolve('@mediapipe/tasks-vision'));
  const mpVersion = JSON.parse(readFileSync(path.join(mpDir, 'package.json'), 'utf8')).version;
  const mpWasmPath = `mediapipe/${mpVersion}/wasm`;

  // URL prefix -> source directory. Only direct children are served/copied.
  const mounts = [
    { prefix: 'models/', dir: modelsDir, filter: (f) => f.endsWith('.glb') },
    { prefix: `${mpWasmPath}/`, dir: path.join(mpDir, 'wasm'), filter: () => true },
  ];

  let base = '/';
  let logger;

  const abs = (p) => `${siteUrl}/${p.replace(/^\//, '')}`;

  return {
    name: 'ue-site',

    config() {
      return { define: { 'import.meta.env.MEDIAPIPE_WASM_PATH': JSON.stringify(mpWasmPath) } };
    },

    configResolved(config) {
      base = config.base;
      logger = config.logger;
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0]);
        if (!url.startsWith(base)) return next();
        const rel = url.slice(base.length);
        for (const m of mounts) {
          if (!rel.startsWith(m.prefix)) continue;
          const name = rel.slice(m.prefix.length);
          const file = path.join(m.dir, name);
          if (/[/\\]|^\.\.?$/.test(name) || !m.filter(name) || !existsSync(file) || !statSync(file).isFile()) return next();
          res.setHeader('Content-Type', MIME[path.extname(name)] ?? 'application/octet-stream');
          res.setHeader('Content-Length', statSync(file).size);
          res.setHeader('Cache-Control', 'no-cache');
          createReadStream(file).pipe(res);
          return;
        }
        next();
      });
    },

    transformIndexHtml(html) {
      const tags = [];
      const meta = (attr, key, content) => tags.push({ tag: 'meta', attrs: { [attr]: key, content }, injectTo: 'head' });
      if (siteUrl) {
        const pageUrl = abs('');
        tags.push({ tag: 'link', attrs: { rel: 'canonical', href: pageUrl }, injectTo: 'head' });
        meta('property', 'og:url', pageUrl);
        meta('property', 'og:image', abs(og.image));
        meta('property', 'og:image:width', String(og.width));
        meta('property', 'og:image:height', String(og.height));
        meta('property', 'og:image:alt', og.alt);
        meta('name', 'twitter:image', abs(og.image));
        meta('name', 'twitter:image:alt', og.alt);
      }
      const ld = jsonLd(html, siteUrl ? abs('') : '', siteUrl ? abs(og.image) : '');
      tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(ld, null, 2), injectTo: 'head' });
      return tags;
    },

    generateBundle() {
      // Files outside the Vite root.
      const emitted = new Set();
      for (const m of mounts) {
        if (!existsSync(m.dir)) this.error(`Directory not found: ${m.dir}`);
        for (const name of readdirSync(m.dir).filter(m.filter)) {
          const fileName = m.prefix + name;
          this.emitFile({ type: 'asset', fileName, source: readFileSync(path.join(m.dir, name)) });
          emitted.add(fileName);
        }
      }

      // models.json with versioned GLB URLs.
      const cfg = JSON.parse(readFileSync(path.join(root, 'models.json'), 'utf8'));
      for (const model of cfg.models ?? []) {
        const file = String(model.file ?? '');
        if (!emitted.has(file)) {
          this.error(`models.json: "${model.id}" points to "${file}", which is not emitted (expected models/<name>.glb from ${modelsDir}).`);
        }
        const hash = createHash('sha256').update(readFileSync(path.join(modelsDir, file.slice('models/'.length)))).digest('hex').slice(0, 10);
        model.file = `${file}?v=${hash}`;
      }
      this.emitFile({ type: 'asset', fileName: 'models.json', source: `${JSON.stringify(cfg, null, 2)}\n` });

      // robots.txt and sitemap.xml.
      const robots = ['User-agent: *', 'Allow: /'];
      if (siteUrl) {
        robots.push('', `Sitemap: ${abs('sitemap.xml')}`);
        const lastmod = new Date().toISOString().slice(0, 10);
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source:
            '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
            `  <url><loc>${abs('')}</loc><lastmod>${lastmod}</lastmod></url>\n` +
            '</urlset>\n',
        });
      } else {
        logger.info('\n[ue-site] SITE_URL is not set: canonical, og:url, og:image and sitemap.xml are skipped.');
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    },
  };
}

// schema.org WebApplication built from the page's own meta tags, so the text lives in one place.
function jsonLd(html, pageUrl, imageUrl) {
  const metaContent = (re) => html.match(re)?.[1]?.replace(/&amp;/g, '&');
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: metaContent(/<meta\s+property="og:site_name"\s+content="([^"]*)"/),
    description: metaContent(/<meta\s+name="description"\s+content="([^"]*)"/),
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript and WebGL',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    license: 'https://opensource.org/licenses/MIT',
    author: { '@type': 'Person', name: 'Jeka8833', url: 'https://github.com/Jeka8833' },
    sameAs: ['https://github.com/Jeka8833/unified_expressions_example'],
    keywords: 'Unified Expressions, VRCFaceTracking, VRCFT, blendshapes, morph targets, ARKit, face tracking, three.js',
  };
  if (pageUrl) ld.url = pageUrl;
  if (imageUrl) ld.screenshot = imageUrl;
  return ld;
}
