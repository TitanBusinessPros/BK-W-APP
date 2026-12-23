import { expect } from '@playwright/test';

export async function openTestWorkspace(page, email) {
  if (!process.env.TEST_RESTAURANT_PASSWORD) throw new Error('Set TEST_RESTAURANT_PASSWORD for emulator browser tests.');
  const uid = await page.evaluate(async (email) => {
    const { signInTestUser } = await import('/tests/support/emulator-session.js');
    return signInTestUser(email);
  }, email);
  const form = page.locator('#access-password-form');
  await expect(async () => {
    expect(await form.isVisible() || await page.locator('#workspace-sidebar').count()).toBeTruthy();
  }).toPass();
  if (await form.isVisible()) {
    await page.getByLabel('Restaurant password', { exact: true }).fill(process.env.TEST_RESTAURANT_PASSWORD);
    await page.getByRole('button', { name: 'Enter app', exact: true }).click();
  }
  await expect(page.locator('#workspace-sidebar')).toBeAttached({ timeout: 20000 });
  return uid;
}

export async function openCategoryNavigation(page) {
  const trigger = page.locator('.sidebar-open');
  if (await trigger.isVisible()) await trigger.click();
}

export async function selectCategory(page, name, options = {}) {
  await openCategoryNavigation(page);
  await page.getByRole('tab', { name, ...options }).click();
}

export async function authorizeEdit(page, code = '2442') {
  await page.locator('#edit-code-form [name="code"]').fill(code);
  await page.locator('#confirm-edit-code').click();
}

export const authorizeAdd = authorizeEdit;

export async function setTaskCompletion(page, task, completed) {
  await task.click();
  await authorizeEdit(page);
  if (completed) await expect(task).toBeChecked();
  else await expect(task).not.toBeChecked();
}
