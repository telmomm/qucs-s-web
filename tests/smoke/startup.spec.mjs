// SPDX-License-Identifier: GPL-3.0-or-later
// Milestone M1 smoke test: the original Qucs-S GUI starts in the browser.
import { test, expect } from '@playwright/test';
import path from 'node:path';

test('Qucs-S GUI starts', async ({ page }, testInfo) => {
  const consoleErrors = [];
  const consoleAll = [];
  page.on('console', (msg) => {
    consoleAll.push(`[${msg.type()}] ${msg.text()}`);
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

  await page.addInitScript(() => { Error.stackTraceLimit = 200; });
  const t0 = Date.now();
  await page.goto('/qucs-s.html');

  // qtloader hides #qtspinner and shows #screen once the app is running.
  try {
    await expect(page.locator('#screen')).toBeVisible({ timeout: 150_000 });
  } catch (e) {
    const status = await page.locator('#qtstatus').innerText().catch(() => '?');
    console.log(`#qtstatus: ${status}`);
    console.log(consoleAll.slice(-60).join('\n'));
    await page.screenshot({ path: path.join(testInfo.outputDir, 'startup-failed.png') });
    throw e;
  }
  await expect(page.locator('#qtspinner')).toBeHidden();
  const loadMs = Date.now() - t0;

  // Give Qt a moment to paint the main window.
  await page.waitForTimeout(3_000);
  const shot = path.join(testInfo.outputDir, 'startup.png');
  await page.screenshot({ path: shot });

  await testInfo.attach('console.log', { body: consoleAll.join('\n'), contentType: 'text/plain' });
  console.log(`load time: ${loadMs} ms, screenshot: ${shot}`);
  console.log(`console errors (${consoleErrors.length}):\n${consoleErrors.slice(0, 20).join('\n')}`);

  // Qt for WASM renders each top-level window into a shadow-DOM container.
  const status = await page.locator('#qtstatus').innerText();
  expect(status).not.toContain('Application exit');
});
