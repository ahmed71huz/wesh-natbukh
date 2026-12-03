/**
 * FILE: playwright.config.ts
 * PURPOSE: Settings for the end-to-end browser tests. Starts scripts/serve.mjs on PORT and serves DIST_DIR.
 * USED BY: `npm run test:e2e`.
 */
import { defineConfig } from '@playwright/test';

// Each verify agent passes its own PORT and DIST_DIR so runs never collide.
const port = Number(process.env.PORT ?? 4173);
const distDir = process.env.DIST_DIR ?? 'dist';

export default defineConfig({
  testDir: 'tests/e2e',
  retries: 0,
  // Test output and the HTML report go to a per-port folder under .tmp (ignored by git and eslint).
  outputDir: `.tmp/pw-${port}/results`,
  reporter: [['list'], ['html', { outputFolder: `.tmp/pw-${port}/report`, open: 'never' }]],
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(port), DIST_DIR: distDir },
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
  projects: [
    {
      // Phone-sized screen. No touch emulation, so layout-shift entries are not hidden.
      name: 'mobile-375',
      testIgnore: /desktop\.spec\.ts/,
      use: {
        viewport: { width: 375, height: 667 },
        deviceScaleFactor: 2,
        isMobile: false,
        hasTouch: false,
      },
    },
    {
      name: 'desktop-1280',
      testMatch: /desktop\.spec\.ts/,
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
});
