import { test, expect, login } from './fixtures';

const TODAY = new Date().toISOString().slice(0, 10);
const unique = (prefix: string) => `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const addTransaction = async (page: Parameters<typeof login>[0], note: string) => {
  await page.getByRole('button', { name: 'Add Transaction' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[name="amount"]').fill('77.50');
  await dialog.locator('input[name="date"]').fill(TODAY);
  await dialog.locator('input[name="note"]').fill(note);
  await dialog.getByRole('combobox').nth(2).click();
  await page.getByRole('option', { name: 'Food' }).click();
  await dialog.getByRole('button', { name: 'Save Transaction' }).click();
  await expect(dialog).toBeHidden();
};

test('two identical offline creates both sync after reconnect', async ({ page, context, account }) => {
  const note = unique('E2E offline duplicate');
  await login(page, account);
  await page.goto('/transactions');
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await addTransaction(page, note);
  await addTransaction(page, note);
  await expect(page.locator('tr', { hasText: note })).toHaveCount(2);
  await expect(page.locator('button[aria-label^="Sync status"]')).toHaveAttribute('aria-label', /2 transactions pending/);

  await context.setOffline(false);
  await expect(page.getByText('Synced')).toBeVisible({ timeout: 30000 });

  await page.reload();
  await expect(page.locator('tr', { hasText: note })).toHaveCount(2);
});

test('logout with pending outbox keeps the session on cancel and discards on confirm', async ({ page, context, account }) => {
  const note = unique('E2E pending logout');
  await login(page, account);
  await page.goto('/transactions');
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await addTransaction(page, note);
  await expect(page.locator('tr', { hasText: note })).toHaveCount(1);

  await page.click('aside button:has-text("Logout")');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Stay logged in' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Log out and discard 1 unsynced change' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Stay logged in' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/transactions/);
  await expect(page.getByRole('button', { name: 'Add Transaction' }).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bb_session'))).not.toBeNull();

  await page.click('aside button:has-text("Logout")');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Log out and discard 1 unsynced change' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('bb_session'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
