// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors

import { defineConfig } from '@playwright/test';

const PORT = 8765;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  timeout: 60_000,
  outputDir: '../../test-results',
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    channel: process.env.PW_CHANNEL ?? 'msedge',
    headless: true,
  },
  webServer: {
    command: `node tests/browser/server.mjs ${PORT}`,
    cwd: '../..',
    url: `http://127.0.0.1:${PORT}/tests/browser/index.html`,
    reuseExistingServer: false,
  },
});
