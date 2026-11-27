import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium-cdp', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--remote-debugging-port=9227'] } } },
  ],
  webServer: {
    command: 'python3 -m http.server 8766 --directory mockup',
    url: 'http://127.0.0.1:8766',
    reuseExistingServer: true,
    timeout: 10000,
  },
});
