import { test, expect } from '@playwright/test';

test('each category shows only its own content and switching keeps schedule state', async ({ page }) => {
  await page.goto('/');
  const dining = page.getByRole('tab', { name: 'Dining room', exact: true });
  const problems = page.getByRole('tab', { name: 'Current known problems', exact: true });
  await expect(dining).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#category-panel-dining-room')).toBeVisible();
  await expect(page.locator('#category-panel-problems')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add problem', exact: true })).toHaveCount(0);
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await page.getByRole('tab', { name: 'Opening', exact: false }).click();
  await page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }).check();
  await problems.click();
  await expect(page).toHaveURL(/#problems$/);
  await expect(page.locator('#category-panel-problems')).toBeVisible();
  await expect(page.locator('#category-panel-dining-room')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add task', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Current known problems', exact: true, level: 1 })).toBeVisible();
  await expect(page.locator('#current-category')).toHaveText('Current known problems');
  await dining.click();
  await expect(page.getByLabel('Schedule date')).toHaveValue('2026-12-17');
  await expect(page.getByRole('tab', { name: 'Opening' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
});

test('direct category links, reload, back and forward preserve the correct visible page', async ({ page }) => {
  await page.goto('/#problems');
  await expect(page.getByRole('tab', { name: 'Current known problems', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#category-panel-dining-room')).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Current known problems', level: 1, exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await expect(page).toHaveURL(/#dining-room$/);
  await page.goBack();
  await expect(page.locator('#category-panel-problems')).toBeVisible();
  await page.goForward();
  await expect(page.locator('#category-panel-dining-room')).toBeVisible();
  await page.goto('/#schedule');
  await expect(page.locator('#category-panel-dining-room')).toBeVisible();
  await page.goto('/#unknown-category');
  await expect(page.locator('#category-panel-dining-room')).toBeVisible();
});

test('category tabs work with the keyboard and preserve Spanish labels', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  const dining = page.getByRole('tab', { name: 'Comedor', exact: true });
  const problems = page.getByRole('tab', { name: 'Problemas actuales conocidos', exact: true });
  await dining.focus();
  await page.keyboard.press('ArrowRight');
  await expect(problems).toBeFocused();
  await expect(problems).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#current-category')).toHaveText('Problemas actuales conocidos');
  await expect(page).toHaveTitle('Problemas actuales conocidos · BK-W-APP');
  await page.getByRole('button', { name: 'Agregar problema', exact: true }).click();
  await page.getByLabel('Nombre del problema', { exact: true }).fill('Manija suelta');
  await page.getByRole('button', { name: 'Agregar a problemas', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  await problems.focus();
  await page.keyboard.press('Home');
  await expect(dining).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('heading', { name: 'Manija suelta', exact: true })).toBeVisible();
  await page.reload();
  await expect(problems).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Manija suelta', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
