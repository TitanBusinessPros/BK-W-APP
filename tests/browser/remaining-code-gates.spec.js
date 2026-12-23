import { test, expect } from './fixtures.js';
import { selectCategory, authorizeAdd, authorizeEdit } from '../support/login.js';

test('remaining add forms and task completion require the action code', async ({ page }) => {
  await page.goto('/#problems');
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await authorizeAdd(page, 'wrong');
  await expect(page.locator('#problem-dialog')).toBeHidden();
  await authorizeAdd(page);
  await page.getByLabel('Problem name').fill('Loose handle');
  await page.getByRole('button', { name: 'Add to problems' }).click();
  await expect(page.locator('#problems-list')).toContainText('Loose handle');

  await selectCategory(page, 'Customer Service Goals');
  await page.getByRole('button', { name: 'Add goal', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Goal name').fill('Welcome every guest');
  await page.locator('#save-goal').click();
  await expect(page.locator('#goals-list')).toContainText('Welcome every guest');

  await selectCategory(page, 'Team Morale');
  await page.locator('#add-topic').click();
  await authorizeAdd(page);
  await page.getByLabel('Topic title').fill('Thank the closing team');
  await page.locator('#save-topic').click();
  await expect(page.locator('#topics-list')).toContainText('Thank the closing team');

  await selectCategory(page, 'Future Promotions');
  await page.locator('#add-promotion').click();
  await authorizeAdd(page);
  await page.getByLabel('Topic title').fill('Weekend offer');
  await page.locator('#save-topic').click();
  await expect(page.locator('#promotions-list')).toContainText('Weekend offer');

  await selectCategory(page, 'Dining room');
  const task = page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true });
  await task.click();
  await expect(task).not.toBeChecked();
  await authorizeEdit(page, 'wrong');
  await expect(task).not.toBeChecked();
  await authorizeEdit(page);
  await expect(task).toBeChecked();
});
