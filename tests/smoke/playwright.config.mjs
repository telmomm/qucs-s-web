// SPDX-License-Identifier: GPL-3.0-or-later
import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const buildDir = process.env.QUCS_WEB_BUILD_DIR ?? path.join(root, 'build/wasm');
const port = Number(process.env.QUCS_WEB_PORT ?? 8123);

export default defineConfig({
  testDir: '.',
  timeout: 180_000,
  retries: 0,
  // One worker keeps timings predictable: each worker runs a 30 MB WASM app.
  workers: 1,
  reporter: [['list']],
  outputDir: path.join(root, 'build/smoke-results'),
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `python3 ${path.join(root, 'web/deployment/devserver.py')} --dir ${buildDir} --port ${port}`,
    url: `http://localhost:${port}/qucs-s.html`,
    reuseExistingServer: true,
    timeout: 20_000,
  },
  projects: [
    // Uses the locally installed Microsoft Edge (Chromium) when present.
    { name: 'msedge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // A stock (release) Firefox driven over WebDriver BiDi instead of
    // Playwright's patched build, whose keyboard path doubles typed
    // characters in Qt (FEASIBILITY_REPORT E15). Set QUCS_WEB_FIREFOX to its
    // executable (e.g. /Applications/Firefox.app/Contents/MacOS/firefox).
    ...(process.env.QUCS_WEB_FIREFOX ? [{
      name: 'firefox-stock',
      use: { ...devices['Desktop Firefox'], channel: 'moz-firefox', launchOptions: { executablePath: process.env.QUCS_WEB_FIREFOX } },
    }] : []),
  ],
});
