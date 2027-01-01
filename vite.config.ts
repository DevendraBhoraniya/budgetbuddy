import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { readFileSync, writeFileSync } from 'node:fs';
import { API_CACHE_NAME, CURRENCY_CACHE_NAME } from './src/constants';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isDev = mode === 'development' || process.env.NODE_ENV === 'development';

  // The service worker must cache the API of the configured PocketBase instance,
  // not a hardcoded localhost:8090. The variable is required for every build and dev run.
  const pocketbaseUrl = env.VITE_POCKETBASE_URL;
  if (!pocketbaseUrl) {
    throw new Error('VITE_POCKETBASE_URL is required. Set it in your .env file (see .env.example).');
  }
  const pocketbaseOrigin = new URL(pocketbaseUrl).origin;
  const pocketbasePattern = new RegExp(`^${escapeRegExp(pocketbaseOrigin)}/`);

  // Cloudflare Pages and Netlify apply dist/_headers at deploy time. It is
  // generated at build time so connect-src allows exactly the configured
  // PocketBase backend plus the Frankfurter rates API, nothing more. Render's
  // static sites do not read _headers — there, headers are not applied.
  const headersPlugin: Plugin = {
    name: 'generate-dist-headers',
    apply: 'build',
    closeBundle() {
      writeFileSync(
        path.resolve(__dirname, 'dist/_headers'),
        `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' ${pocketbaseOrigin} https://api.frankfurter.app; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';
`
      );
    },
  };

  // Warns (never fails) while operator details in src/config/legal.ts are
  // still placeholders, so the legal pages cannot ship unnoticed with them.
  const legalPlaceholderPlugin: Plugin = {
    name: 'warn-legal-placeholders',
    apply: 'build',
    closeBundle() {
      const source = readFileSync(path.resolve(__dirname, 'src/config/legal.ts'), 'utf8');
      const placeholders = [...source.matchAll(/^\s*(\w+):\s*'PLACEHOLDER:([^']*)'/gm)].map((m) => `${m[1]} — ${m[2]}`);
      if (placeholders.length > 0) {
        console.warn(
          `\n[BudgetBuddy] ${placeholders.length} legal placeholder(s) still to fill in src/config/legal.ts:\n` +
          placeholders.map((p) => `  - ${p}`).join('\n') + '\n'
        );
      }
    },
  };

  return {
    plugins: [
      react(),
      headersPlugin,
      legalPlaceholderPlugin,
      !isDev && VitePWA({
        registerType: 'prompt',
        includeAssets: ['favicon.ico', 'robots.txt'],
        // The manifest lives in public/manifest.webmanifest so dev and production
        // serve the exact same file (one source of truth for the design colors).
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/api\.frankfurter\.app\/.*/i,
              handler: 'StaleWhileRevalidate' as const,
              options: {
                cacheName: CURRENCY_CACHE_NAME,
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 },
              },
            },
            {
              urlPattern: pocketbasePattern,
              handler: 'NetworkFirst' as const,
              options: {
                cacheName: API_CACHE_NAME,
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 },
                networkTimeoutSeconds: 10,
              },
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api/frankfurter': {
          target: 'https://api.frankfurter.dev/v1',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/api\/frankfurter/, ''),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'es2020',
      modulePreload: { polyfill: true },
    },
  };
});
