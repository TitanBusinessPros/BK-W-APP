import { test, expect } from './fixtures.js';
import { authorizeAdd, authorizeEdit } from '../support/login.js';

test('Spanish toggle translates saved problems, solutions, goals, and future cleaning tasks', async ({ page }) => {
  const translations = {
    'Clean the front door': 'Limpiar la puerta principal',
    'Wipe the handle.': 'Limpia la manija.',
    'Broken handle': 'Manija rota',
    'Entrance door.': 'Puerta de entrada.',
    'Tighten the screws.': 'Aprieta los tornillos.',
    'Greet every guest': 'Saludar a cada cliente',
  };
  await page.route('**/translateEntries', async (route) => {
    const texts = route.request().postDataJSON()?.data?.texts || [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { translations: texts.map((text) => translations[text] || text) } }) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Task name').fill('Clean the front door');
  await page.getByLabel('Instructions').fill('Wipe the handle.');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();

  await page.getByRole('tab', { name: 'Current known problems' }).click();
  await page.getByRole('button', { name: 'Add problem' }).click();
  await authorizeAdd(page);
  await page.getByLabel('Problem name').fill('Broken handle');
  await page.getByLabel('Details').fill('Entrance door.');
  await page.getByRole('button', { name: 'Add to problems' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.getByRole('button', { name: 'Add solution' }).click();
  await authorizeEdit(page);
  await page.getByLabel('Solution', { exact: true }).fill('Tighten the screws.');
  await page.getByRole('button', { name: 'Save solution' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();

  await page.getByRole('tab', { name: 'Customer Service Goals' }).click();
  await page.getByRole('button', { name: 'Add goal' }).click();
  await authorizeAdd(page);
  await page.getByLabel('Goal name').fill('Greet every guest');
  await page.getByRole('button', { name: 'Add goal', exact: true }).last().click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();

  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Saludar a cada cliente' })).toBeVisible();
  await page.getByRole('tab', { name: 'Problemas actuales conocidos' }).click();
  await expect(page.getByRole('heading', { name: 'Manija rota' })).toBeVisible();
  await expect(page.locator('#problems-list')).toContainText('Puerta de entrada.');
  await expect(page.locator('#problems-list')).toContainText('Aprieta los tornillos.');
  await page.getByRole('button', { name: 'Editar problema: Manija rota' }).click();
  await expect(page.getByLabel('Nombre del problema')).toHaveValue('Manija rota');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  await page.getByRole('tab', { name: 'Comedor' }).click();
  await expect(page.getByRole('checkbox', { name: 'Limpiar la puerta principal' })).toBeVisible();
  await expect(page.locator('#tasks')).toContainText('Limpia la manija.');
  await page.getByRole('button', { name: 'Editar tarea: Limpiar la puerta principal' }).click();
  await expect(page.getByLabel('Nombre de la tarea')).toHaveValue('Limpiar la puerta principal');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();

  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean the front door' })).toBeVisible();
  await page.getByRole('tab', { name: 'Current known problems' }).click();
  await expect(page.getByRole('heading', { name: 'Broken handle' })).toBeVisible();
});
