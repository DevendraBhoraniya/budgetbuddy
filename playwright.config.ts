import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The suite needs E2E_EMAIL/E2E_PASSWORD; they are read from the local .env (never hardcoded).
const envFile = resolve(process.cwd(), '.env');
if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // The suite runs against the Vite dev server (single process) and a local
  // PocketBase; too many parallel workers saturate the dev-server transform
  // queue and cause intermittent login/render timeouts. Cap it for stability.
  workers: process.env.CI ? 1 : 3,
  reporter: 'html',
  // Headroom for the Vite dev server + local PocketBase under parallel load.
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
