import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { baseConfig } from './e2e/playwright.base';

const port = 3000;
const baseURL = `http://127.0.0.1:${port}`;
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
// Windows machines usually ship with Edge. Using it locally avoids a ~180 MB
// browser download while still running the same Chromium engine. CI installs
// Playwright's bundled Chromium and leaves PLAYWRIGHT_CHANNEL unset.
const localChannel =
  process.env.PLAYWRIGHT_CHANNEL ||
  (!process.env.CI && process.platform === 'win32' && existsSync(edgePath) ? 'msedge' : undefined);
const projects = (baseConfig.projects ?? []).map((project) => ({
  ...project,
  use: {
    ...project.use,
    ...(localChannel ? { channel: localChannel } : {}),
  },
}));

export default defineConfig({
  ...baseConfig,
  testDir: './e2e',
  projects,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results',
  use: {
    ...baseConfig.use,
    baseURL,
  },
  webServer: {
    command: 'npm run start',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...(process.env as Record<string, string>),
      TEST_MODE: 'fullstack',
      DATABASE_URL: process.env.DATABASE_URL ?? 'file:./data/e2e.db',
    },
  },
});
