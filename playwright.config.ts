import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests. They run against a real build of the site that includes drafts,
 * so every page type is covered even before anything is published.
 * Nothing here contacts GitHub or any other outside service.
 */
const PORT = 4329;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `PREVIEW_DRAFTS=1 npx astro build --outDir dist-preview && npx tsx scripts/serve.ts dist-preview ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
