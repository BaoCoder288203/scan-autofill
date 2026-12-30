import fs from 'node:fs';
import { chromium, defineConfig, devices } from '@playwright/test';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const defaultExecutable = chromium.executablePath();
const useSystemChrome = !fs.existsSync(defaultExecutable);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 120_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ...(executablePath
      ? { launchOptions: { executablePath } }
      : useSystemChrome
        ? { channel: 'chrome' as const }
        : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer:
    process.env.BRIDGE_ONLY === '1'
      ? []
      : [
          {
            command:
              'npx vite preview --config apps/scanner/vite.config.ts --host 127.0.0.1 --port 4173 --strictPort',
            url: 'http://127.0.0.1:4173',
            reuseExistingServer: !process.env.CI,
            timeout: 30_000,
          },
          {
            command: 'node apps/lab/server/static-server.mjs',
            url: 'http://127.0.0.1:4174',
            reuseExistingServer: !process.env.CI,
            timeout: 30_000,
          },
        ],
});
