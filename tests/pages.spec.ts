import { test, expect, login } from './fixtures';

const TODAY = new Date().toISOString().slice(0, 10);
const DUE_DATE = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const TARGET_DATE = new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10);
const unique = (prefix: string) => `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

test.describe('BudgetBuddy Pages', () => {
  test('Login page loads and shows form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('Signup requires the consent and age checkboxes, unticked by default', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByRole('checkbox', { name: /I agree to the Terms of Service/ })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'I am 18 or older.' })).not.toBeChecked();
    await page.getByPlaceholder('Full name').fill('No Consent');
    await page.locator('input[type="email"]').fill(`e2e-noconsent-${Date.now()}@test.local`);
    await page.locator('input[type="password"]').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert')).toContainText('Confirm you are 18 or older');
    await expect(page.locator('h1:has-text("Dashboard")')).toHaveCount(0);
  });

  test('Storage notice is non-blocking, dismissible and remembered', async ({ page }) => {
    await page.goto('/login');
    const notice = page.getByRole('complementary', { name: 'Storage notice' });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('link', { name: 'Cookie & storage policy' })).toBeVisible();
    await notice.getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('complementary', { name: 'Storage notice' })).toHaveCount(0);
  });

  test('Existing account without recorded consent is gated until it accepts', async ({ page }) => {
    const pbUrl = process.env.VITE_POCKETBASE_URL ?? 'http://127.0.0.1:8090';
    const email = `e2e-existing-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.local`;
    const password = 'e2e-password-123';
    const created = await page.request.post(`${pbUrl}/api/collections/users/records`, {
      data: { email, password, passwordConfirm: password, name: 'Existing User' },
    });
    expect(created.ok()).toBeTruthy();
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Before you continue' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
    await page.getByRole('checkbox', { name: 'I am 18 or older.' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible();
    const auth = await page.request.post(`${pbUrl}/api/collections/users/auth-with-password`, {
      data: { identity: email, password },
    });
    const record = (await auth.json()).record;
    expect(record.acceptedTermsVersion).toBe('1.0');
    expect(record.ageConfirmed).toBe(true);
    expect(record.acceptedTermsAt).toBeTruthy();
  });

  test('Delete account and all data removes the account and signs out', async ({ page }) => {
    const pbUrl = process.env.VITE_POCKETBASE_URL ?? 'http://127.0.0.1:8090';
    const email = `e2e-delete-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.local`;
    const password = 'e2e-password-123';
    const created = await page.request.post(`${pbUrl}/api/collections/users/records`, {
      data: {
        email, password, passwordConfirm: password, name: 'Delete Me',
        acceptedTermsVersion: '1.0', acceptedTermsAt: new Date().toISOString(), ageConfirmed: true,
      },
    });
    expect(created.ok()).toBeTruthy();

    await page.goto('/login');
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.locator('h1:has-text("Dashboard")').waitFor({ timeout: 20000 });

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete account and all data' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('up to 48 hours')).toBeVisible();
    const confirmButton = dialog.getByRole('button', { name: 'Delete my account' });
    await expect(confirmButton).toBeDisabled();
    await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
    await expect(confirmButton).toBeEnabled();
    await confirmButton.click();

    await expect(page).toHaveURL(/.*\/login/);
    // The account is gone: the old credentials no longer work.
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('h1:has-text("Dashboard")')).toHaveCount(0);
  });

  test('Signing in lands on the dashboard', async ({ page, account }) => {
    await login(page, account);
    await expect(page).toHaveURL(/.*\/dashboard/);
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible();
  });

  test('Double-clicking Sign in logs in once with no error message', async ({ page, account }) => {
    let authRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/auth-with-password')) authRequests += 1;
    });
    await page.goto('/login');
    await page.locator('input[type="email"]').fill(account.email);
    await page.locator('input[type="password"]').fill(account.password);
    await page.getByRole('button', { name: 'Sign in' }).dblclick();
    for (let i = 0; i < 10; i += 1) {
      await expect(page.locator('p[role="alert"]')).toHaveCount(0);
      await page.waitForTimeout(50);
    }
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible();
    expect(authRequests).toBe(1);
  });

  test('Dashboard page shows balance and charts', async ({ page, account }) => {
    await login(page, account);
    await expect(page.getByText('Total Balance')).toBeVisible();
  });

  test('Navigation to Transactions page works', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Transactions")');
    await expect(page).toHaveURL(/.*\/transactions/);
    await expect(page.locator('h1:has-text("Transactions")')).toBeVisible();
  });

  test('Transaction page shows add button', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Transactions")');
    await expect(page.getByRole('button', { name: 'Add Transaction' }).first()).toBeVisible();
  });

  test('Settings page shows currency selector', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Settings")');
    await expect(page.locator('h1:has-text("Settings")')).toBeVisible();
    await expect(page.getByText('Preferred Currency')).toBeVisible();
  });

  test('404 page shows for unknown routes', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/unknown-route');
    await expect(page.locator('h1:has-text("404")')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Page not found')).toBeVisible();
  });

  test('Logout returns to login page', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside button:has-text("Logout")');
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('Categories page loads', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/categories');
    await expect(page.locator('h1:has-text("Categories")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Category' }).first()).toBeVisible();
  });

  test('Budgets page loads', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Budgets")');
    await expect(page.locator('h1:has-text("Monthly Budgets")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Budget' }).first()).toBeVisible();
  });

  test('Savings Goals page loads', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Goals")');
    await expect(page.locator('h1:has-text("Savings Goals")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Goal' }).first()).toBeVisible();
  });

  test('Bills page loads', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Bills")');
    await expect(page.locator('h1:has-text("Bill Reminders")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Bill' }).first()).toBeVisible();
  });

  test('Export page loads', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/export');
    await expect(page.locator('h1:has-text("Export Data")')).toBeVisible();
  });

  test('Backup page loads', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/backup');
    await expect(page.locator('h1:has-text("Backup & Restore")')).toBeVisible();
  });

  test('Recurring page loads', async ({ page, account }) => {
    await login(page, account);
    await page.click('aside a:has-text("Recurring")');
    await expect(page.locator('h1:has-text("Recurring Transactions")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Recurring' })).toBeVisible();
  });
});

test.describe('BudgetBuddy Add Flows', () => {
  test('Add category is saved and survives a reload', async ({ page, account }) => {
    const name = unique('E2E Category');
    await login(page, account);
    await page.goto('/categories');
    await page.getByRole('button', { name: 'Add Category' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="name"]').fill(name);
    await dialog.getByRole('button', { name: 'Save Category' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  });

  test('Add transaction is saved and survives a reload', async ({ page, account }) => {
    const note = unique('E2E transaction');
    await login(page, account);
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Add Transaction' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="amount"]').fill('123.45');
    await dialog.locator('input[name="date"]').fill(TODAY);
    await dialog.locator('input[name="note"]').fill(note);
    await dialog.getByRole('combobox').nth(2).click();
    await page.getByRole('option', { name: 'Food' }).click();
    await dialog.getByRole('button', { name: 'Save Transaction' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(note, { exact: true }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(note, { exact: true }).first()).toBeVisible();
  });

  test('Deleting a transaction can be undone from the toast', async ({ page, account }) => {
    const note = unique('E2E undo transaction');
    await login(page, account);
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Add Transaction' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="amount"]').fill('55.25');
    await dialog.locator('input[name="date"]').fill(TODAY);
    await dialog.locator('input[name="note"]').fill(note);
    await dialog.getByRole('combobox').nth(2).click();
    await page.getByRole('option', { name: 'Food' }).click();
    await dialog.getByRole('button', { name: 'Save Transaction' }).click();
    await expect(page.getByText(note, { exact: true }).first()).toBeVisible();

    await page.locator('tr', { hasText: note }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(note, { exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByText(note, { exact: true }).first()).toBeVisible();
  });

  test('Dark theme preference applies the theme class', async ({ page, account }) => {
    await login(page, account);
    await page.evaluate(() => localStorage.setItem('budgetbuddy-theme', 'dark'));
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.evaluate(() => localStorage.setItem('budgetbuddy-theme', 'light'));
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test('Add transaction with a blank note is saved', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Add Transaction' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="amount"]').fill('321.50');
    await dialog.locator('input[name="date"]').fill(TODAY);
    await dialog.getByRole('button', { name: 'Save Transaction' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
    await expect(page.getByText('₹321.50').first()).toBeVisible();

    await page.reload();
    await expect(page.getByText('₹321.50').first()).toBeVisible();
  });

  test('Transaction form saves selected currency and payment method', async ({ page, account }) => {
    await page.route('**/api.frankfurter.app/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ base: 'EUR', date: TODAY, rates: { USD: 1.1, INR: 100, EUR: 1, GBP: 0.85 } }),
      })
    );
    await login(page, account);
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Add Transaction' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="amount"]').fill('42');
    await dialog.getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: /US Dollar/ }).click();
    await dialog.getByRole('combobox').nth(3).click();
    await page.getByRole('option', { name: 'Card' }).click();

    const requestPromise = page.waitForRequest((req) =>
      req.url().endsWith('/api/collections/transactions/records') && req.method() === 'POST'
    );
    await dialog.getByRole('button', { name: 'Save Transaction' }).click();
    const body = (await requestPromise).postDataJSON() as { currency: string; paymentMethod: string };
    expect(body.currency).toBe('USD');
    expect(body.paymentMethod).toBe('card');
    await expect(dialog).toBeHidden();
  });

  test('Add budget is saved and survives a reload', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/budgets');
    await page.getByRole('button', { name: 'Add Budget' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="totalLimit"]').fill('4321');
    await dialog.getByRole('button', { name: 'Save Budget' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('₹4,321.00').first()).toBeVisible();

    await page.reload();
    await expect(page.getByText('₹4,321.00').first()).toBeVisible();
  });

  test('Add bill reminder is saved and survives a reload', async ({ page, account }) => {
    const name = unique('E2E Bill');
    await login(page, account);
    await page.goto('/bills');
    await page.getByRole('button', { name: 'Add Bill' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="name"]').fill(name);
    await dialog.locator('input[name="amount"]').fill('987');
    await dialog.locator('input[name="dueDate"]').fill(DUE_DATE);
    await dialog.getByRole('button', { name: 'Save Reminder' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  });

  test('Add savings goal is saved and survives a reload', async ({ page, account }) => {
    const name = unique('E2E Goal');
    await login(page, account);
    await page.goto('/savings-goals');
    await page.getByRole('button', { name: 'Add Goal' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[type="text"]').fill(name);
    await dialog.locator('input[type="number"]').fill('5000');
    await dialog.locator('input[type="date"]').fill(TARGET_DATE);
    await dialog.getByRole('button', { name: 'Save Goal' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  });

  test('Add recurring template is saved and survives a reload', async ({ page, account }) => {
    await login(page, account);
    await page.goto('/recurring');
    await page.getByRole('button', { name: 'Add Recurring' }).click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[type="number"]').fill('777');
    await dialog.locator('input[type="date"]').first().fill(TODAY);
    await dialog.locator('input[type="text"]').fill(unique('E2E recurring'));
    await dialog.getByRole('combobox').nth(2).click();
    await page.getByRole('option', { name: 'Food' }).click();
    await dialog.getByRole('button', { name: 'Add Recurring' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('₹777.00').first()).toBeVisible();

    await page.reload();
    await expect(page.getByText('₹777.00').first()).toBeVisible();
  });
});
