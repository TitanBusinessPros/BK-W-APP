import { test, expect } from './fixtures.js';
import { authorizeAdd, setTaskCompletion } from '../support/login.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dining room', exact: true })).toBeVisible();
  await page.getByLabel('Schedule date').fill('2026-12-17');
});

test('completion persists through reload, is date-specific, and can be undone', async ({ page }) => {
  const task = page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true });
  await expect(page.locator('#total-count')).toContainText('11');
  await setTaskCompletion(page, task, true);
  await expect(page.locator('#progress-description')).toHaveText('1 of 11 tasks complete');
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(task).toBeChecked();
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(task).not.toBeChecked();
  await page.getByRole('button', { name: 'Previous day', exact: true }).click();
  await expect(task).toBeChecked();
  await setTaskCompletion(page, task, false);
  await expect(page.locator('#progress-description')).toHaveText('0 of 11 tasks complete');
});

test('weekly routines are visible but only completable on their scheduled day', async ({ page }) => {
  await page.getByRole('tab', { name: 'Weekly deep clean' }).click();
  await expect(page.getByRole('checkbox', { name: 'Deep clean seats and booths' })).toBeDisabled();
  await expect(page.getByText('Scheduled for Monday', { exact: true })).toHaveCount(3);
  await page.getByLabel('Schedule date').fill('2026-12-21');
  await expect(page.locator('#total-count')).toContainText('14');
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Deep clean seats and booths' }), true);
  await expect(page.locator('#progress-description')).toHaveText('1 of 14 tasks complete');
});

test('custom task creation, weekly recurrence, escaping, persistence, and deletion', async ({ page }) => {
  const title = '<img src=x onerror=alert(1)> Polish handles';
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await authorizeAdd(page);
  await page.getByLabel('Task name').fill(title);
  await page.getByLabel('Instructions').fill('Use the appropriate cleaning product.');
  await page.getByLabel('Repeats', { exact: true }).selectOption('weekly');
  await page.getByLabel('On', { exact: true }).selectOption('4');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await expect(page.getByRole('checkbox', { name: title, exact: true })).toBeVisible();
  await expect(page.locator('#tasks img')).toHaveCount(0);
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.getByRole('checkbox', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: title, exact: true })).toHaveCount(0);
  await page.getByLabel('Schedule date').fill('2026-12-24');
  await expect(page.getByRole('checkbox', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
  await page.locator('#delete-dialog').getByLabel('Security code', { exact: true }).fill('2442');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: title, exact: true })).toHaveCount(0);
});

test('search, phase filtering, completed filtering, and keyboard tabs', async ({ page }) => {
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }), true);
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Find a task').fill('bins');
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await page.getByLabel('Find a task').fill('does not exist');
  await expect(page.getByText('No tasks match your search. Try another word.')).toBeVisible();
  await page.getByLabel('Find a task').fill('');
  await page.getByRole('tab', { name: 'Opening' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(4);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'During service' })).toHaveAttribute('aria-selected', 'true');
});

test('Google sign-in is mandatory and reports popup blocking after sign-out', async ({ page }) => {
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }), true);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.locator('#access-google')).toBeVisible();
  await expect(page.locator('.category-tabs')).toHaveCount(0);
  await page.evaluate(() => { window.open = () => null; });
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  await expect(page.locator('#access-error')).toContainText('Your browser blocked the Google window');
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
});

test('restricted device storage leaves the signed-in checklist usable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dining room', exact: true })).toBeVisible();
  await expect(page.locator('#save-status')).not.toBeEmpty();
  await setTaskCompletion(page, page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }), true);
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
});

test('layout fits the viewport and has no browser exceptions', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add task', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(errors).toEqual([]);
});
