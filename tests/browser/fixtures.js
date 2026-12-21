import { test as base, expect } from '@playwright/test';
import { openTestWorkspace } from '../support/login.js';

export const test = base.extend({
  page: async ({ page, request }, use) => {
    const cleared = await request.delete('http://127.0.0.1:8080/emulator/v1/projects/demo-bk-w-app/databases/(default)/documents');
    expect(cleared.ok()).toBe(true);
    await page.route('**/translateEntries', async (route) => {
      const texts = route.request().postDataJSON()?.data?.texts || [];
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { translations: texts } }) });
    });
    const email = 'titanbusinesspros@gmail.com';
    const originalGoto = page.goto.bind(page);
    page.goto = async (...args) => {
      const response = await originalGoto(...args);
      const uid = await openTestWorkspace(page, email);
      await page.evaluate((uid) => { sessionStorage.setItem('test-uid', uid); }, uid);
      return response;
    };
    await use(page);
  },
});
export { expect };
