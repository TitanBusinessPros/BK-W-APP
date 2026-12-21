import { test, expect } from './fixtures.js';
import { authorizeAdd, setTaskCompletion } from '../support/login.js';

async function addHourly(page, title = 'Hourly entrance check') {
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Task name').fill(title);
  await page.getByLabel('Repeats', { exact: true }).selectOption('hourly');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
}

test('language toggle translates the UI and starter tasks, preserves work, and persists after reload', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }), true);
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'Comedor', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Español', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('checkbox', { name: 'Limpiar y preparar las mesas', exact: true })).toBeChecked();
  await expect(page.locator('#progress-description')).toHaveText('1 de 11 tareas completadas');
  await expect(page.locator('#save-status')).toContainText('Guardado en tu cuenta de Google');
  await page.getByRole('button', { name: 'Agregar tarea', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Nombre de la tarea').fill('Revisar las ventanas');
  await page.getByLabel('Se repite', { exact: true }).selectOption('hourly');
  await expect(page.getByLabel('Se repite', { exact: true }).locator('option:checked')).toHaveText('Cada hora');
  await page.getByRole('button', { name: 'Agregar al programa' }).click();
  await expect(page.getByRole('checkbox', { name: 'Revisar las ventanas', exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Fecha del programa').fill('2026-12-17');
  await expect(page.getByRole('heading', { name: 'Comedor', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Limpiar y preparar las mesas', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dining room', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Revisar las ventanas', exact: true })).toBeVisible();
});

test('starter deletion requires the exact code on every attempt and persists across dates and reloads', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await page.getByRole('button', { name: 'Delete Clean and set the tables', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Delete task?' })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('#br549');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Incorrect security code. Try again.');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeVisible();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.getByRole('button', { name: 'Delete Sweep the dining room', exact: true }).click();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Sweep the dining room', exact: true }).click();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox', { name: 'Sweep the dining room', exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-18');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toHaveCount(0);
  await expect(page.locator('#total-count')).toContainText('10');
});

test('hourly completions persist per hour and date while daily completion stays shared across hours', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await addHourly(page);
  await page.getByLabel('Hour', { exact: true }).selectOption('9');
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }), true);
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true }), true);
  await expect(page.locator('#progress-description')).toHaveText('2 of 12 tasks complete');
  await page.getByLabel('Hour', { exact: true }).selectOption('10');
  await expect(page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await expect(page.locator('#progress-description')).toHaveText('1 of 12 tasks complete');
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await page.getByLabel('Hour', { exact: true }).selectOption('9');
  await expect(page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true })).not.toBeChecked();
});

test('current-hour checklist advances automatically at the next hour', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-17T10:59:00') });
  await page.goto('/');
  await addHourly(page);
  await expect(page.getByLabel('Hour', { exact: true })).toHaveValue('10');
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true }), true);
  await page.clock.fastForward('01:01');
  await expect(page.getByLabel('Hour', { exact: true })).toHaveValue('11');
  await expect(page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true })).not.toBeChecked();
  await page.getByLabel('Hour', { exact: true }).selectOption('10');
  await expect(page.getByRole('checkbox', { name: 'Hourly entrance check', exact: true })).toBeChecked();
});

test('Spanish deletion dialog and form fit on screen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Eliminar Limpiar y preparar las mesas', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '¿Eliminar tarea?' })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Código de seguridad', { exact: true }).fill('incorrecto');
  await page.getByRole('button', { name: 'Eliminar tarea', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Código de seguridad incorrecto. Inténtalo de nuevo.');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar tarea', exact: true }).click();
  await authorizeAdd(page);
  await expect(page.getByLabel('Se repite', { exact: true })).toBeVisible();
  expect(await page.getByRole('dialog').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});
