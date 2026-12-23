import { test, expect } from '@playwright/test';

async function googleUser(page, suffix) {
  await page.evaluate(async (email) => {
    const { signInTestUser } = await import('/tests/support/emulator-session.js');
    await signInTestUser(email);
  }, `access-${suffix}-${Date.now()}@example.test`);
  await expect(page.getByLabel('Restaurant password', { exact: true })).toBeVisible();
}

test('both categories stay locked until Google sign-in and the exact password succeed', async ({ page }) => {
  await page.goto('/#problems');
  await expect(page.getByRole('button', { name: 'Sign in with Google', exact: true })).toBeVisible();
  await expect(page.locator('.category-tabs')).toHaveCount(0);
  await expect(page.locator('#problems-list')).toHaveCount(0);
  await googleUser(page, 'required');
  await expect(page.locator('.category-tabs')).toHaveCount(0);
  await page.getByLabel('Restaurant password', { exact: true }).fill('#br549');
  await page.getByRole('button', { name: 'Enter app', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Incorrect password. Try again.');
  await expect(page.locator('.category-tabs')).toHaveCount(0);
  await expect(page.getByLabel('Restaurant password', { exact: true })).toHaveValue('');
  await page.getByLabel('Restaurant password', { exact: true }).fill(process.env.TEST_RESTAURANT_PASSWORD);
  await page.getByRole('button', { name: 'Enter app', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Current known problems', exact: true, level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Current known problems', exact: true, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google', exact: true })).toBeVisible();
  await expect(page.locator('.category-tabs')).toHaveCount(0);
});

test('a new tab requires the password again even with a remembered Google account', async ({ page, context }) => {
  await page.goto('/');
  await googleUser(page, 'new-tab');
  await page.getByLabel('Restaurant password', { exact: true }).fill(process.env.TEST_RESTAURANT_PASSWORD);
  await page.getByRole('button', { name: 'Enter app', exact: true }).click();
  await expect(page.locator('.category-tabs')).toBeAttached();
  const second = await context.newPage();
  await second.goto('/#problems');
  await expect(second.getByLabel('Restaurant password', { exact: true })).toBeVisible();
  await expect(second.locator('.category-tabs')).toHaveCount(0);
});

test('the Spanish sign-in and password screens stay readable on mobile', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Iniciar sesión con Google', exact: true })).toBeVisible();
  await page.evaluate(async (email) => {
    const { signInTestUser } = await import('/tests/support/emulator-session.js');
    await signInTestUser(email);
  }, `spanish-${Date.now()}@example.test`);
  await page.getByLabel('Contraseña del restaurante', { exact: true }).fill('incorrecta');
  await page.getByRole('button', { name: 'Entrar a la app', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Contraseña incorrecta. Inténtalo de nuevo.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.getByLabel('Contraseña del restaurante', { exact: true }).evaluate((input) => parseFloat(getComputedStyle(input).fontSize))).toBeGreaterThanOrEqual(18);
});
