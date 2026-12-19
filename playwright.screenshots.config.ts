// `pnpm screenshots`: regenerates docs/screenshots/*.png (needs `pnpm build` and
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './scripts',
  testMatch: 'screenshots.ts',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 300_000,
  workers: 1,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    launchOptions: { args: ['--no-sandbox'] },
    viewport: { width: 380, height: 640 },
  },
});
