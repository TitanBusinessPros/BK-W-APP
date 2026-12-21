import { test, expect } from './fixtures.js';
import { authorizeAdd, authorizeEdit } from '../support/login.js';

test('dining room and back of house tasks show saved teammate assignments', async ({ page }) => {
  await page.goto('/#dining-room');
  await page.getByRole('button', { name: 'Assign Clean and set the tables' }).click();
  await authorizeEdit(page, 'wrong');
  await expect(page.locator('#assign-dialog')).toBeHidden();
  await authorizeEdit(page);
  await page.getByLabel('Teammate name').fill('Maria');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  const diningTask = page.locator('.task-row').filter({ has: page.getByRole('checkbox', { name: 'Clean and set the tables' }) });
  await expect(diningTask).toContainText('Assigned to Maria');
  await page.reload();
  await expect(diningTask).toContainText('Assigned to Maria');

  await page.getByRole('tab', { name: 'Back of house' }).click();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Task name').fill('Sanitize prep counters');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await page.getByRole('button', { name: 'Assign Sanitize prep counters' }).click();
  await authorizeEdit(page);
  await page.getByLabel('Teammate name').fill('Alex');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  const kitchenTask = page.locator('.task-row').filter({ has: page.getByRole('checkbox', { name: 'Sanitize prep counters' }) });
  await expect(kitchenTask).toContainText('Assigned to Alex');
  await page.reload();
  await expect(kitchenTask).toContainText('Assigned to Alex');
});
