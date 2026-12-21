import { test, expect } from './fixtures.js';
import { authorizeAdd, authorizeEdit } from '../support/login.js';

test('team morale topics support paragraphs, editing, and code-confirmed deletion', async ({ page }) => {
  await page.goto('/#team-morale');
  await expect(page.getByRole('heading', { name: 'Team Morale', level: 1 })).toBeVisible();
  await expect(page.locator('#category-panel-team-morale')).toBeVisible();
  await expect(page.locator('#category-panel-dining-room')).toBeHidden();

  await page.getByRole('button', { name: 'Add topic', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Topic title').fill('Recognize great teamwork');
  const body = 'Thank the closing team for helping each other.\n\nAsk everyone for one idea to make the shift easier.';
  await page.getByLabel('Topic details').fill(body);
  await page.getByRole('button', { name: 'Add topic', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Recognize great teamwork' })).toBeVisible();
  expect(await page.locator('.topic-body').textContent()).toBe(body);

  await page.getByRole('button', { name: 'Edit topic: Recognize great teamwork' }).click();
  await authorizeEdit(page);
  await page.getByLabel('Topic title').fill('Celebrate great teamwork');
  await page.getByLabel('Topic details').fill(`${body}\n\nShare a thank-you at the next meeting.`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Celebrate great teamwork' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Celebrate great teamwork' })).toBeVisible();
  await expect(page.locator('.topic-body')).toContainText('Share a thank-you at the next meeting.');

  await page.getByRole('button', { name: 'Delete topic: Celebrate great teamwork' }).click();
  await page.locator('#delete-dialog').getByLabel('Security code').fill('wrong');
  await page.getByRole('button', { name: 'Delete topic', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Celebrate great teamwork' })).toBeVisible();
  await page.locator('#delete-dialog').getByLabel('Security code').fill('2442');
  await page.getByRole('button', { name: 'Delete topic', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No team morale topics yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Moral del equipo', level: 1 })).toBeVisible();
});
