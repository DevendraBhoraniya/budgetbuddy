import { test as base, expect, type Page } from '@playwright/test';

export type E2EAccount = { email: string; password: string };

// Each Playwright worker gets its own account so parallel workers never share (or clobber) data.
export const test = base.extend<{}, { account: E2EAccount }>({
  account: [
    async ({ browser }, use, workerInfo) => {
      const suffix = `${workerInfo.workerIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const email = `e2e-w${suffix}@test.local`;
      const password = 'e2e-password-123';

      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto('/login');
      await page.getByRole('button', { name: 'Sign up' }).click();
      await page.getByPlaceholder('Full name').fill(`E2E Worker ${workerInfo.workerIndex}`);
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(password);
      await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
      await page.getByRole('checkbox', { name: 'I am 18 or older.' }).check();
      await page.getByRole('button', { name: 'Create account' }).click();
      await page.locator('h1:has-text("Dashboard")').waitFor({ timeout: 30000 });
      await context.close();

      await use({ email, password });
    },
    { scope: 'worker' },
  ],
});

// After sign-in the app shows either the dashboard or the consent gate
// (accounts created before consent fields existed must accept once).
export const completePostLogin = async (page: Page) => {
  const gate = page.getByRole('heading', { name: 'Before you continue' });
  const dashboard = page.locator('h1:has-text("Dashboard")');
  // Either the dashboard (consent already recorded) or the consent gate
  // (existing account) appears. Poll instead of racing so a slow dev server
  // under parallel load doesn't cut the wait short.
  await expect
    .poll(
      async () => {
        if (await gate.isVisible().catch(() => false)) return 'gate';
        if (await dashboard.isVisible().catch(() => false)) return 'dashboard';
        return 'pending';
      },
      { timeout: 45000, intervals: [250, 500, 1000] }
    )
    .not.toBe('pending');
  if (await gate.isVisible()) {
    await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
    await page.getByRole('checkbox', { name: 'I am 18 or older.' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(gate).toHaveCount(0, { timeout: 20000 });
  }
  await dashboard.waitFor({ timeout: 20000 });
};

export const login = async (page: Page, account: E2EAccount) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(account.email);
  await page.locator('input[type="password"]').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await completePostLogin(page);
};

export { expect };
