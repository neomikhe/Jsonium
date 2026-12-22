import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const CHARSET_TAG = '<meta charset="UTF-8" />';
const THEME_COLOR = '#101317';

function contentSecurityPolicy(): Plugin {
  return {
    name: 'jsonium-csp',
    apply: 'build',
    transformIndexHtml(html) {
      if (!html.includes(CHARSET_TAG)) {
        throw new Error('index.html sin charset: no se pudo inyectar la CSP');
      }
      const meta = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`;
      return html.replace(CHARSET_TAG, `${CHARSET_TAG}\n    ${meta}`);
    },
  };
}

// El cargador de jq trae fetch y XMLHttpRequest que aquí nunca se usan: el WASM va incrustado
function stripJqNetwork(): Plugin {
  return {
    name: 'jsonium-strip-jq-network',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('jq-wasm')) return null;
      const stripped = code
        .replaceAll(/\bfetch\(/g, 'disabledFetch(')
        .replaceAll(/\bXMLHttpRequest\b/g, 'DisabledRequest');
      if (stripped === code) throw new Error('jq-wasm ha cambiado: revisa sus primitivas de red');
      return { code: stripped, map: null };
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Jsonium',
        short_name: 'Jsonium',
        description: 'Local-first JSON workbench. Zero network.',
        lang: 'en',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: './favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: './favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
    contentSecurityPolicy(),
  ],
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: { polyfill: false },
  },
  worker: {
    format: 'es',
    plugins: () => [stripJqNetwork()],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
