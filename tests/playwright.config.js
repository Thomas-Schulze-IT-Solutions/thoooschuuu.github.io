// @ts-check
const path = require('path');
const { defineConfig, devices } = require('@playwright/test');

/**
 * Every checkout gets its own port, derived from its path. With one fixed port,
 * a server left running by another git worktree would be reused and the tests
 * would silently check that worktree's files. Override with TEST_PORT.
 */
const siteRoot = path.resolve(__dirname, '..');
const offset = [...siteRoot].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 900, 0);
const port = Number(process.env.TEST_PORT) || 21000 + offset;

/**
 * Playwright configuration for the Thomas Schulze IT Solutions static site tests.
 *
 * The webServer serves the site from the repository root using Python's built-in
 * HTTP server so no build step is needed. Tests run against that local server
 * and do NOT touch the deployed GitHub Pages site.
 *
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'line',

  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],

  /* Serve the static site from the repository root (parent of this tests/ dir). */
  webServer: {
    command: `python3 -m http.server ${port}`,
    cwd: siteRoot,
    port,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore',
  },
});
