import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import sitePlugin from './tools/vite-plugin-site.js';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  // SITE_URL: absolute public URL of the site, e.g. https://example.pages.dev
  // Set it in Cloudflare Pages (Settings → Variables) or in web/.env.local. Without it the build
  // still works, but canonical / og:url / og:image / sitemap.xml are left out.
  const env = loadEnv(mode, root, '');
  const siteUrl = (env.SITE_URL ?? '').trim().replace(/\/+$/, '');

  return {
    root,
    base: '/',
    publicDir: 'public',
    plugins: [
      sitePlugin({
        root,
        modelsDir: path.resolve(root, '../output/blender'),
        siteUrl,
        og: {
          image: 'og-image.png',
          width: 1200,
          height: 630,
          alt: 'Unified Expressions Example: 3D inspector showing the ICT face mesh with blendshape sliders',
        },
      }),
    ],
    server: {
      // ../output/blender is served by the plugin; allow Vite to read the repository root too.
      fs: { allow: [path.resolve(root, '..')] },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2022',
      minify: true,
      cssMinify: true,
      assetsDir: 'assets',
      sourcemap: false,
      // The three.js vendor chunk is ~580 kB minified (~145 kB gzip) and cannot be split further
      // without loading parts of the renderer lazily; everything else is far below 500 kB.
      chunkSizeWarningLimit: 600,
      rolldownOptions: {
        output: {
          // three.js changes far less often than the app code: keep it in its own long-cached chunk.
          codeSplitting: {
            groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }],
          },
        },
      },
    },
  };
});
