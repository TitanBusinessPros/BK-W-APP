import { test, expect } from './fixtures.js';
import { authorizeAdd } from '../support/login.js';

async function addProblem(page, title, description = '') {
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Problem name', { exact: true }).fill(title);
  await page.getByLabel('Details (optional)', { exact: true }).fill(description);
  await page.getByRole('button', { name: 'Add to problems', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
}

test('add problems with details, safely render input, and retain them across dates and reloads', async ({ page }) => {
  await page.goto('/#problems');
  await expect(page.getByRole('heading', { name: 'No known problems', exact: true })).toBeVisible();
  const title = '<img src=x onerror=alert(1)> Loose entrance handle';
  const description = 'Front entrance\nHandle needs tightening.';
  await addProblem(page, title, description);
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(page.locator('#problems-list')).toContainText(description);
  await expect(page.locator('#problems-list img')).toHaveCount(0);
  await expect(page.locator('#problem-count')).toHaveText('1 current problem');
  await expect(page.locator('#problem-save-status')).toContainText('Saved to the restaurant workspace');
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.locator('#progress-description')).toHaveText('0 of 11 tasks complete');
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Problem name', { exact: true }).fill('Draft that should be cancelled');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('#problem-count')).toHaveText('1 current problem');
});

test('problem deletion needs the same exact code each time, supports cancellation, and stays deleted', async ({ page }) => {
  await page.goto('/');
  await addProblem(page, 'Loose entrance handle');
  await addProblem(page, 'Broken dining chair');
  await page.getByRole('button', { name: 'Delete problem: Loose entrance handle', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Delete problem?', exact: true })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('#br549');
  await page.getByRole('button', { name: 'Delete problem', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Incorrect security code. Try again.');
  await expect(page.getByRole('heading', { name: 'Loose entrance handle', exact: true })).toBeVisible();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Delete problem: Loose entrance handle', exact: true }).click();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Delete problem', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Loose entrance handle', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.getByRole('button', { name: 'Delete problem: Broken dining chair', exact: true }).click();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Delete problem', exact: true }).click();
  await expect(page.locator('#problem-count')).toHaveText('0 current problems');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No known problems', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Clean and set the tables', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Delete task?', exact: true })).toBeVisible();
  await expect(page.locator('#delete-dialog').getByLabel('Security code', { exact: true })).toHaveValue('');
});

test('Spanish problems form, errors, list, and deletion popup fit on screen', async ({ page }) => {
  await page.goto('/#problems');
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Problemas actuales conocidos', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Agregar problema', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Nombre del problema', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Agregar a problemas', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Revisa los datos del problema.');
  await page.getByLabel('Nombre del problema', { exact: true }).fill('Manija suelta');
  await page.getByLabel('Detalles').fill('Puerta de entrada.');
  await page.getByRole('button', { name: 'Agregar a problemas', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(page.locator('#problem-count')).toHaveText('1 problema actual');
  await page.getByRole('button', { name: 'Eliminar problema: Manija suelta', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '¿Eliminar problema?', exact: true })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Código de seguridad', { exact: true }).fill('incorrecto');
  await page.getByRole('button', { name: 'Eliminar problema', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Código de seguridad incorrecto. Inténtalo de nuevo.');
  expect(await page.getByRole('dialog').evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('existing cached tasks and completion history survive the problems upgrade', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const uid=sessionStorage.getItem('test-uid');
    localStorage.setItem('bk-w-app:cleaning:v1:'+uid, JSON.stringify({
      tasks: {}, pending: { 'days/2026-12-17/completions/tables-opening': {id:'legacy-pending',data:{completed:true,completedAt:1,completedBy:'Test Cleaner'}} }, completions: { '2026-12-17': { 'tables-opening': { completed: true, completedAt: 1, completedBy: 'Test Cleaner' } } },
    }));
  });
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await addProblem(page, 'Loose entrance handle');
  await page.reload();
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Loose entrance handle', exact: true })).toBeVisible();
});
