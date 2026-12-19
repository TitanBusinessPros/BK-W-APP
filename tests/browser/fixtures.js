import { test as base, expect } from '@playwright/test';
import { openTestWorkspace } from '../support/login.js';

const runId = Date.now().toString(36);
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await page.route('**/translateEntries', async (route) => {
      const texts = route.request().postDataJSON()?.data?.texts || [];
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { translations: texts } }) });
    });
    const email = `browser-${runId}-${testInfo.testId.replace(/[^a-zA-Z0-9]/g, '').slice(-35)}-${testInfo.retry}@example.test`;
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
