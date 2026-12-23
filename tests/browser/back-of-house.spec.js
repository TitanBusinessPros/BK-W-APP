import { test, expect } from './fixtures.js';
import { selectCategory, authorizeAdd, authorizeEdit } from '../support/login.js';

test('back of house has its own schedule with add, edit, and code-confirmed delete', async ({ page }) => {
  await page.goto('/#back-of-house');
  await expect(page.getByRole('heading', { name: 'Back of house', level: 1 })).toBeVisible();
  await expect(page.locator('#category-panel-back-of-house')).toBeVisible();
  await expect(page.locator('#category-panel-dining-room')).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await authorizeAdd(page, 'wrong');
  await expect(page.locator('#task-dialog')).toBeHidden();
  await authorizeAdd(page);
  await page.getByLabel('Task name').fill('Sanitize prep counters');
  await page.getByLabel('Instructions').fill('Wipe each food prep surface.');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await expect(page.getByRole('checkbox', { name: 'Sanitize prep counters' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit task: Sanitize prep counters' }).click();
  await authorizeEdit(page);
  await page.getByLabel('Task name').fill('Sanitize all prep counters');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('checkbox', { name: 'Sanitize all prep counters' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Sanitize all prep counters' })).toBeVisible();

  await selectCategory(page, 'Dining room');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Sanitize all prep counters' })).toHaveCount(0);
  await selectCategory(page, 'Back of house');
  await page.getByRole('button', { name: 'Delete Sanitize all prep counters' }).click();
  await page.locator('#delete-dialog').getByLabel('Security code').fill('wrong');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Sanitize all prep counters' })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Security code').fill('2442');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Sanitize all prep counters' })).toHaveCount(0);
});
