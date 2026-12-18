import { test, expect } from '@playwright/test';

async function signIn(page, email, name) {
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  const popup = await popupPromise;
  await expect(popup.locator('#title')).toContainText('Google.com');
  const existing = popup.getByText(email, { exact: true });
  await popup.getByText('Add new account', { exact: true }).waitFor();
  if (await existing.count()) await existing.click();
  else {
    await popup.getByText('Add new account', { exact: true }).click();
    await popup.locator('#email-input').fill(email);
    await popup.locator('#display-name-input').fill(name);
    await popup.getByRole('button', { name: 'Sign in with Google.com', exact: true }).click();
  }
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
  if (await page.locator('#notification').isVisible()) await page.getByRole('button', { name: 'Dismiss notification' }).click();
}

async function addProblem(page, title) {
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await page.getByRole('button', { name: 'Add problem', exact: true }).click();
  await page.getByLabel('Problem name', { exact: true }).fill(title);
  await page.getByLabel('Details').fill('Needs attention at the restaurant.');
  await page.getByRole('button', { name: 'Add to problems', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
}

test('Google popup sign-in, cross-device sync, sign-out, and account isolation', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = `cleaner-${Date.now()}@example.test`;
  await page.goto('/');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }).check();
  await addProblem(page, 'Device-only problem');
  await signIn(page, email, 'Test Cleaner');
  await expect(page.getByRole('heading', { name: 'Device-only problem', exact: true })).toHaveCount(0);
  await addProblem(page, 'Account entrance problem');
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).not.toBeChecked();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByLabel('Task name').fill('Polish the host stand');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.getByRole('checkbox', { name: 'Polish the host stand', exact: true }).check();
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');

  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByLabel('Task name').fill('Hourly floor check');
  await page.getByLabel('Repeats', { exact: true }).selectOption('hourly');
  await page.getByRole('button', { name: 'Add to schedule' }).click();
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.getByLabel('Hour', { exact: true }).selectOption('9');
  await page.getByRole('checkbox', { name: 'Hourly floor check', exact: true }).check();
  await page.getByRole('button', { name: 'Delete Clean and set the tables', exact: true }).click();
  await page.getByLabel('Security code', { exact: true }).fill('#Br549');
  await page.getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');

  const otherDevice = await browser.newContext({ baseURL: 'http://127.0.0.1:4174' });
  try {
    const second = await otherDevice.newPage();
    await second.goto('/');
    await second.getByLabel('Schedule date').fill('2026-12-17');
    await signIn(second, email, 'Test Cleaner');
    await second.getByRole('tab', { name: 'Current known problems', exact: true }).click();
    await expect(second.getByRole('heading', { name: 'Account entrance problem', exact: true })).toBeVisible();
    await expect(second.locator('#problems-list')).toContainText('Test Cleaner');
    await second.getByRole('button', { name: 'Delete problem: Account entrance problem', exact: true }).click();
    await second.getByLabel('Security code', { exact: true }).fill('#Br549');
    await second.getByRole('button', { name: 'Delete problem', exact: true }).click();
    await second.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('heading', { name: 'Account entrance problem', exact: true })).toHaveCount(0);
    await second.getByRole('tab', { name: 'Dining room', exact: true }).click();
    await expect(second.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toHaveCount(0);
    await second.getByLabel('Hour', { exact: true }).selectOption('9');
    await expect(second.getByRole('checkbox', { name: 'Hourly floor check', exact: true })).toBeChecked();
    await second.getByLabel('Hour', { exact: true }).selectOption('10');
    await expect(second.getByRole('checkbox', { name: 'Hourly floor check', exact: true })).not.toBeChecked();
    await expect(second.getByRole('checkbox', { name: 'Polish the host stand', exact: true })).toBeChecked();
    await second.getByRole('checkbox', { name: 'Polish the host stand', exact: true }).uncheck();
    await expect(page.getByRole('checkbox', { name: 'Polish the host stand', exact: true })).not.toBeChecked();
    await expect(second.locator('#save-status')).toContainText('Saved to your Google account');
  } finally { await otherDevice.close(); }

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Device-only problem', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Polish the host stand', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await signIn(page, `other-${Date.now()}@example.test`, 'Another Cleaner');
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No known problems', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Polish the host stand', exact: true })).toHaveCount(0);
});

test('Firestore rules reject cross-account access, unauthenticated access, and malformed tasks', async ({ page, request }) => {
  await page.goto('/');
  await signIn(page, `rules-${Date.now()}@example.test`, 'Rules Test');
  const { uid, token } = await page.evaluate(async () => {
    const { auth } = await import('/src/auth.js');
    return { uid: auth.currentUser.uid, token: await auth.currentUser.getIdToken() };
  });
  const base = 'http://127.0.0.1:8080/v1/projects/demo-bk-w-app/databases/(default)/documents';
  const headers = { Authorization: `Bearer ${token}` };
  expect((await request.get(`${base}/users/${uid}/cleaningTasks`, { headers })).status()).toBe(200);
  expect((await request.get(`${base}/users/someone-else/cleaningTasks`, { headers })).status()).toBe(403);
  expect((await request.get(`${base}/users/${uid}/cleaningTasks`)).status()).toBe(403);
  expect((await request.patch(`${base}/users/${uid}/cleaningTasks/invalid`, { headers, data: { fields: { title: { stringValue: 'Invalid task without required fields' } } } })).status()).toBe(403);
  const tombstone = { fields: { id: { stringValue: 'tables-opening' }, deleted: { booleanValue: true } } };
  expect((await request.patch(`${base}/users/someone-else/cleaningTasks/tables-opening`, { headers, data: tombstone })).status()).toBe(403);
  expect((await request.patch(`${base}/users/${uid}/cleaningTasks/tables-opening`, { headers, data: tombstone })).status()).toBe(200);
  expect((await request.patch(`${base}/users/${uid}/cleaningTasks/invalid`, { headers, data: { fields: { id: { stringValue: 'invalid' }, deleted: { booleanValue: false } } } })).status()).toBe(403);
  const problem = { fields: { id: { stringValue: 'entrance' }, title: { stringValue: 'Loose handle' }, description: { stringValue: '' }, reportedAt: { integerValue: '123' }, reportedBy: { stringValue: 'Rules Test' } } };
  expect((await request.patch(`${base}/users/${uid}/problems/entrance`, { headers, data: problem })).status()).toBe(200);
  expect((await request.get(`${base}/users/${uid}/problems`, { headers })).status()).toBe(200);
  expect((await request.get(`${base}/users/${uid}/problems`)).status()).toBe(403);
  expect((await request.get(`${base}/users/someone-else/problems`, { headers })).status()).toBe(403);
  expect((await request.patch(`${base}/users/someone-else/problems/entrance`, { headers, data: problem })).status()).toBe(403);
  const invalidProblem = { fields: { ...problem.fields, description: { stringValue: 'x'.repeat(301) } } };
  expect((await request.patch(`${base}/users/${uid}/problems/entrance`, { headers, data: invalidProblem })).status()).toBe(403);
});

test('offline account changes remain local and sync after reconnecting', async ({ page, context }) => {
  await page.goto('/');
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await signIn(page, `offline-${Date.now()}@example.test`, 'Offline Cleaner');
  await context.setOffline(true);
  await addProblem(page, 'Offline problem');
  await page.getByRole('tab', { name: 'Dining room', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  expect(await page.evaluate(() => Object.keys(JSON.parse(Object.values(localStorage).find((value) => value.includes('"pending"') && value.includes('tables-opening'))).pending).length)).toBeGreaterThan(0);
  await context.setOffline(false);
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
  await page.reload();
  await page.getByLabel('Schedule date').fill('2026-12-17');
  await expect(page.getByRole('checkbox', { name: 'Clean and set the tables', exact: true })).toBeChecked();
  await page.getByRole('tab', { name: 'Current known problems', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Offline problem', exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Delete problem: Offline problem', exact: true }).click();
  await page.getByLabel('Security code', { exact: true }).fill('#Br549');
  await page.getByRole('button', { name: 'Delete problem', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Offline problem', exact: true })).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.locator('#save-status')).toContainText('Saved to your Google account');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Offline problem', exact: true })).toHaveCount(0);
});
