import { test, expect, login } from './fixtures';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

// WCAG 2.1 AA gate: fail on serious/critical axe violations only (minor/moderate are reported, not blocking).
const themes = ['light', 'dark'] as const;
type Theme = (typeof themes)[number];
const viewports = [
  { name: 'mobile', width: 375, height: 667 },
  { name: 'desktop', width: 1280, height: 720 },
] as const;

const seriousViolations = async (page: Page): Promise<string[]> => {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s)) e.g. ${v.nodes[0]?.html ?? ''}`);
};

const checkPage = async (
  page: Page,
  path: string,
  heading: string | RegExp,
  theme: Theme,
  viewport: { name: string; width: number; height: number }
) => {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  // Reduced motion makes entrance animations instant, so the scan sees final
  // (deterministic) contrast instead of mid-fade elements. Also a real user setting.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await page.evaluate((t) => localStorage.setItem('budgetbuddy-theme', t), theme);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: heading }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(400); // let charts and self-hosted fonts settle
  const violations = await seriousViolations(page);
  expect(violations, `${path} · ${theme} · ${viewport.name}`).toEqual([]);
};

const publicPages: Array<{ path: string; heading: string | RegExp }> = [
  { path: '/', heading: /Your money, kept in/ },
  { path: '/login', heading: 'Sign in' },
  { path: '/privacy', heading: 'Privacy Policy' },
  { path: '/terms', heading: 'Terms of Service' },
  { path: '/cookies', heading: 'Cookie & Storage Policy' },
  { path: '/licenses', heading: 'Third-Party Licenses' },
];

const authPages: Array<{ path: string; heading: string | RegExp }> = [
  { path: '/dashboard', heading: 'Dashboard' },
  { path: '/transactions', heading: 'Transactions' },
  { path: '/analytics', heading: 'Analytics' },
  { path: '/settings', heading: 'Settings' },
  { path: '/backup', heading: 'Backup & Restore' },
  { path: '/export', heading: 'Export Data' },
];

test.describe('Accessibility (axe, WCAG 2.1 AA serious/critical)', () => {
  // Chart-heavy pages need several seconds per axe run; 4 theme/viewport combos per test.
  test.describe.configure({ timeout: 120_000 });

  for (const { path, heading } of publicPages) {
    test(`public ${path} — light+dark, mobile+desktop`, async ({ page }) => {
      for (const theme of themes) {
        for (const viewport of viewports) {
          await checkPage(page, path, heading, theme, viewport);
        }
      }
    });
  }

  for (const { path, heading } of authPages) {
    test(`app ${path} — light+dark, mobile+desktop`, async ({ page, account }) => {
      await login(page, account);
      for (const theme of themes) {
        for (const viewport of viewports) {
          await checkPage(page, path, heading, theme, viewport);
        }
      }
    });
  }
});
