import { test, expect } from '@playwright/test';

test('production assets load under the repository path and both category links survive reloads', async ({ page }) => {
  const errors = [];
  const failedAssets = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.url().includes('/BK-W-APP/assets/') && response.status() >= 400) failedAssets.push(response.url());
  });
  const response = await page.goto('./');
  expect(response.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Dining room', exact: true })).toBeVisible();
  expect(await page.locator('script[type="module"]').getAttribute('src')).toMatch(/^\/BK-W-APP\/assets\/.*\.js$/);
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page).toHaveURL(/\/BK-W-APP\/#problems$/);
  await expect(page.locator('#category-panel-dining-room')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Current known problems', exact: true, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Problemas actuales conocidos', exact: true })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(failedAssets).toEqual([]);
  expect(errors).toEqual([]);
});

test('the published build can save task progress and add and delete problems', async ({ page }) => {
  await page.goto('./#dining-room');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }).check();
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await page.getByLabel('Problem name', { exact: true }).fill('Deployment test problem');
  await page.getByRole('button', { name: 'Add to problems', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.getByRole('heading', { name: 'Deployment test problem', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete problem: Deployment test problem', exact: true }).click();
  await page.getByLabel('Security code', { exact: true }).fill('#Br549');
  await page.getByRole('button', { name: 'Delete problem', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Deployment test problem', exact: true })).toHaveCount(0);
});
