/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the site from /<repo>/; override with BASE_PATH for other hosts.
const base = process.env.BASE_PATH ?? (process.env.NODE_ENV === 'production' ? '/TacRecall/' : '/');

/** The radio voice runs ONNX in the browser. Serve just the wasm files it loads. */
function radioEngineAssets(): Plugin {
  const dir = path.resolve('node_modules/onnxruntime-web/dist');
  const files = ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs'];
  return {
    name: 'radio-engine-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.includes('/ort/')) return next();
        const name = path.basename(url);
        if (!files.includes(name)) return next();
        const file = path.join(dir, name);
        res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        fs.createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const name of files) {
        this.emitFile({
          type: 'asset',
          fileName: `ort/${name}`,
          source: fs.readFileSync(path.join(dir, name)),
        });
      }
    },
  };
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  resolve: {
    alias: {
      'onnxruntime-node': path.resolve('src/audio/ort-node-stub.ts'),
      'onnxruntime-web': path.resolve('node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'),
    },
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
    include: ['kitten-tts-js', 'jszip'],
  },
  plugins: [
    radioEngineAssets(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'TacRecall',
        short_name: 'TacRecall',
        description: 'Learn your agency signals and codes with spaced repetition.',
        theme_color: '#131415',
        background_color: '#131415',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Item pictures are left out of the install download and cached the first time each one is shown.
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'],
        // Pictures and the radio engine (wasm and its 1.5 MB script) stay out of the install download. They are cached the first time a radio call plays.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globIgnores: ['**/ort/**', '**/assets/radioVoice-*.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/ort/') || /\/assets\/radioVoice-[^/]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'radio-engine', expiration: { maxEntries: 6 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.webp'),
            handler: 'CacheFirst',
            options: { cacheName: 'item-images', expiration: { maxEntries: 400 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
