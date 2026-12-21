import { test, expect } from './fixtures.js';
import { authorizeAdd, authorizeEdit } from '../support/login.js';

test('future promotions topics can be added, edited, and deleted separately', async ({ page }) => {
  await page.goto('/#future-promotions');
  await expect(page.getByRole('heading', { name: 'Future Promotions', level: 1 })).toBeVisible();
  await page.locator('#add-promotion').click();
  await authorizeAdd(page);
  await page.getByLabel('Topic title').fill('Winter offer');
  await page.getByLabel('Topic details').fill('Plan a limited offer.\n\nPrepare signs for the team.');
  await page.locator('#save-topic').click();
  await expect(page.locator('#promotions-list').getByRole('heading', { name: 'Winter offer' })).toBeVisible();
  await page.getByRole('tab', { name: 'Team Morale' }).click();
  await expect(page.locator('#topics-list').getByRole('heading', { name: 'Winter offer' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Future Promotions' }).click();
  await page.locator('#promotions-list').getByRole('button', { name: 'Edit topic: Winter offer' }).click();
  await authorizeEdit(page);
  await page.getByLabel('Topic title').fill('Winter meal offer');
  await page.locator('#save-topic').click();
  await page.reload();
  await expect(page.locator('#promotions-list').getByRole('heading', { name: 'Winter meal offer' })).toBeVisible();
  await page.locator('#promotions-list').getByRole('button', { name: 'Delete topic: Winter meal offer' }).click();
  await page.locator('#delete-dialog').getByLabel('Security code').fill('2442');
  await page.getByRole('button', { name: 'Delete topic', exact: true }).click();
  await expect(page.locator('#promotions-list').getByRole('heading', { name: 'No future promotion topics yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Promociones futuras', level: 1 })).toBeVisible();
});
