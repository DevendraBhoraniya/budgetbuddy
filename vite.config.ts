import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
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
  const pocketbasePattern = new RegExp(`^${escapeRegExp(new URL(pocketbaseUrl).origin)}/`);

  return {
    plugins: [
      react(),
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
          target: 'https://api.frankfurter.app',
          changeOrigin: true,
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
