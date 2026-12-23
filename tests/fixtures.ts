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
      await page.goto('/');
      await page.getByRole('button', { name: 'Sign up' }).click();
      await page.getByPlaceholder('Enter your full name').fill(`E2E Worker ${workerInfo.workerIndex}`);
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(password);
      await page.getByRole('button', { name: 'Create account' }).click();
      await page.locator('h1:has-text("Dashboard")').waitFor({ timeout: 30000 });
      await context.close();

      await use({ email, password });
    },
    { scope: 'worker' },
  ],
});

export const login = async (page: Page, account: E2EAccount) => {
  await page.goto('/');
  await page.locator('input[type="email"]').fill(account.email);
  await page.locator('input[type="password"]').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('h1:has-text("Dashboard")').waitFor({ timeout: 20000 });
};

export { expect };
