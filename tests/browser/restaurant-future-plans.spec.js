import { test, expect } from './fixtures.js';
import { authorizeEdit } from '../support/login.js';

test('future plans keep 2,000-word comments and category tabs fit without sideways scrolling', async ({ page }) => {
  await page.goto('/#restaurant-future-plans');
  await expect(page.getByRole('heading', { name: 'Restaurant Future Plans', level: 1 })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(7);
  expect(await page.locator('.category-tabs').evaluate((tabs) => tabs.scrollWidth <= tabs.clientWidth)).toBe(true);

  await page.getByRole('button', { name: 'Add plan', exact: true }).click();
  await expect(page.locator('#plan-word-count')).toHaveText('2,000 words left');
  await page.getByLabel('Plan title').fill('Improve the guest experience');
  const body = Array(1999).fill('idea').join(' ');
  await page.getByLabel('Comments').fill(body);
  await expect(page.locator('#plan-word-count')).toHaveText('1 word left');
  await page.getByLabel('Comments').fill(`${body} final`);
  await expect(page.locator('#plan-word-count')).toHaveText('0 words left');
  await page.getByLabel('Comments').fill(`${body} final extra`);
  await expect(page.locator('#plan-word-count')).toHaveText('1 word over limit');
  await expect(page.locator('#save-topic')).toBeDisabled();
  await page.getByLabel('Comments').fill(`${body} final`);
  await page.locator('#save-topic').click();
  await expect(page.locator('#plans-list')).toContainText('Improve the guest experience');
  await expect(page.locator('#plans-list .topic-body')).toContainText('idea final');
  await page.reload();
  await expect(page.locator('#plans-list')).toContainText('Improve the guest experience');
  await page.getByRole('tab', { name: 'Future Promotions' }).click();
  await expect(page.locator('#promotions-list')).not.toContainText('Improve the guest experience');
  await page.getByRole('tab', { name: 'Restaurant Future Plans' }).click();
  await page.getByRole('button', { name: 'Edit topic: Improve the guest experience' }).click();
  await authorizeEdit(page);
  await expect(page.locator('#plan-word-count')).toHaveText('0 words left');
  await page.getByLabel('Plan title').fill('Improve service next year');
  await page.locator('#save-topic').click();
  await expect(page.locator('#plans-list')).toContainText('Improve service next year');
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Planes futuros del restaurante', level: 1 })).toBeVisible();
  await expect(page.locator('#plans-list .topic-body')).toContainText('idea final', { timeout: 15000 });
});
