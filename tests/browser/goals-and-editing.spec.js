import { test, expect } from './fixtures.js';

test('customer service goals can be edited, solved, and deleted only with the code', async ({ page }) => {
  await page.goto('/#customer-service-goals');
  await expect(page.getByRole('heading', { name: 'Customer Service Goals', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add goal', exact: true }).click();
  await page.getByLabel('Goal name').fill('Welcome guests promptly');
  await page.getByRole('button', { name: 'Add goal', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Welcome guests promptly' })).toBeVisible();
  await expect(page.locator('#goal-save-status')).toContainText('Saved to your Google account');
  await page.getByRole('button', { name: 'Edit goal: Welcome guests promptly' }).click();
  await page.getByLabel('Goal name').fill('Greet guests promptly');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Add solution for Greet guests promptly' }).click();
  await page.getByLabel('Solution', { exact: true }).fill('Assign a host at the entrance.');
  await page.getByLabel('Mark this goal as achieved').check();
  await page.getByRole('button', { name: 'Save solution' }).click();
  await expect(page.locator('#goals-list')).toContainText('Assign a host at the entrance.');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Greet guests promptly' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete goal: Greet guests promptly' }).click();
  await page.getByLabel('Security code').fill('wrong');
  await page.getByRole('button', { name: 'Delete goal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Greet guests promptly' })).toBeVisible();
  await page.getByLabel('Security code').fill('#Br549');
  await page.getByRole('button', { name: 'Delete goal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No customer service goals' })).toBeVisible();
});

test('existing problems and starter cleaning charts can be edited', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Edit task: Clean and set the tables' }).click();
  await page.getByLabel('Task name').fill('Clean and prepare tables');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and prepare tables' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Clean and prepare tables' })).toBeVisible();
  await page.getByRole('tab', { name: 'Current known problems' }).click();
  await page.getByRole('button', { name: 'Add problem' }).click();
  await page.getByLabel('Problem name').fill('Loose handle');
  await page.getByRole('button', { name: 'Add to problems' }).click();
  await page.getByRole('button', { name: 'Edit problem: Loose handle' }).click();
  await page.getByLabel('Problem name').fill('Loose entrance handle');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Loose entrance handle' })).toBeVisible();
});
