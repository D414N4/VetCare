import { defineConfig, devices } from '@playwright/test';

export const BASE_URL = process.env.UI_BASE_URL ?? 'http://localhost:8080';

export default defineConfig({
  testDir: './tests',
  outputDir: '../../.tmp/e2e-ui/results',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: '../../.tmp/e2e-ui/report', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: BASE_URL,
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'scenariu', testMatch: /scenario\.spec\.ts/ },
    { name: 'rute', testMatch: /routes\.spec\.ts/, dependencies: ['scenariu'] },
    { name: 'revizie', testMatch: /(review|forms)\.spec\.ts/ },
    { name: 'capturi', testMatch: /screenshots\.spec\.ts/ },
  ],
});
