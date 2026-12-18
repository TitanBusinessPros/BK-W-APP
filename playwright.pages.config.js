import { defineConfig, devices } from '@playwright/test';

const liveURL = process.env.PAGES_TEST_URL;

export default defineConfig({
  testDir: './tests/pages',
  outputDir: 'test-results/pages',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: liveURL || 'http://127.0.0.1:4175/BK-W-APP/',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: liveURL ? undefined : {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4175/BK-W-APP/',
    reuseExistingServer: !process.env.CI,
  },
});
