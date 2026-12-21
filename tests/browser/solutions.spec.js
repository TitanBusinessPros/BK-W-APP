import { test, expect } from './fixtures.js';
import { authorizeAdd, authorizeEdit } from '../support/login.js';

async function createProblem(page) {
  await page.goto('/#problems');
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Problem name', { exact: true }).fill('Loose entrance handle');
  await page.getByRole('button', { name: 'Add to problems', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
}

test('solutions can be saved, edited, resolved, and reopened without deleting the problem', async ({ page }) => {
  await createProblem(page);
  await page.getByRole('button', { name: 'Add solution for Loose entrance handle', exact: true }).click();
  await authorizeEdit(page);
  await page.getByLabel('Solution', { exact: true }).fill('Tighten the screws and check the latch. <img src=x>');
  await page.getByLabel('Mark this problem as resolved', { exact: true }).check();
  await page.getByRole('button', { name: 'Save solution', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.locator('.problem-solution')).toContainText('Tighten the screws and check the latch. <img src=x>');
  await expect(page.locator('.problem-solution img')).toHaveCount(0);
  await expect(page.locator('.problem-status')).toHaveText('Resolved');
  await page.reload();
  await expect(page.locator('.problem-status')).toHaveText('Resolved');
  await page.getByRole('button', { name: 'Edit solution for Loose entrance handle', exact: true }).click();
  await authorizeEdit(page);
  await page.getByLabel('Solution', { exact: true }).fill('Order a replacement latch.');
  await page.getByLabel('Mark this problem as resolved', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Save solution', exact: true }).click();
  await expect(page.locator('.problem-status')).toHaveText('Open');
  await expect(page.locator('.problem-solution')).toContainText('Order a replacement latch.');
});

test('a resolved problem needs a solution, and cancellation leaves the original unchanged', async ({ page }) => {
  await createProblem(page);
  await page.getByRole('button', { name: 'Add solution for Loose entrance handle', exact: true }).click();
  await authorizeEdit(page);
  await page.getByLabel('Mark this problem as resolved', { exact: true }).check();
  await page.getByRole('button', { name: 'Save solution', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Add a solution before marking this problem resolved.');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.problem-status')).toHaveText('Open');
  await expect(page.locator('.problem-solution')).toHaveCount(0);
});

test('all requested food images exist and task text is large enough to read', async ({ page, request }) => {
  await page.goto('/');
  for (const image of ['restaurant-spread', 'burger', 'fries', 'nuggets', 'chicken-fries', 'french-toast', 'breakfast-burrito', 'breakfast-biscuit', 'soft-drinks']) {
    expect((await request.get(`/art/${image}.webp`)).status()).toBe(200);
  }
  await expect(page.locator('.food-art-strip figure')).toHaveCount(8);
  expect(await page.locator('.task-title').first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(18);
  expect(await page.locator('.task-copy p').first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
});
