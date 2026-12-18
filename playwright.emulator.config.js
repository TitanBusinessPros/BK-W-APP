import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/integration',
  outputDir: 'test-results/integration',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'retain-on-failure' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4174',
    env: { VITE_USE_FIREBASE_EMULATORS: 'true' },
    reuseExistingServer: !process.env.CI,
  },
});
