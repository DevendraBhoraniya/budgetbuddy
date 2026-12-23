import { test, expect } from '@playwright/test';

// The configured account is required: no hardcoded credentials and no fallback.
const E2E_EMAIL = process.env.E2E_EMAIL;
const E2E_PASSWORD = process.env.E2E_PASSWORD;

if (!E2E_EMAIL || !E2E_PASSWORD) {
  throw new Error('E2E_EMAIL and E2E_PASSWORD are required to run the Playwright suite (see .env.example).');
}

test('configured E2E account can sign in', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="email"]').fill(E2E_EMAIL!);
  await page.locator('input[type="password"]').fill(E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible({ timeout: 20000 });
});
