// SPDX-License-Identifier: GPL-3.0-or-later
// Milestone M1 smoke test: the original Qucs-S GUI starts in the browser.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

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

  // The shell (web/shell/qucs-s.html.in) hides #splash and shows #screen once Qt is running.
  try {
    await expect(page.locator('#screen')).toBeVisible({ timeout: 150_000 });
  } catch (e) {
    const status = await page.locator('#error-text').innerText().catch(() => '?');
    console.log(`#error-text: ${status}`);
    console.log(consoleAll.slice(-60).join('\n'));
    await page.screenshot({ path: path.join(testInfo.outputDir, 'startup-failed.png') });
    throw e;
  }
  await expect(page.locator('#splash')).toBeHidden();
  const loadMs = Date.now() - t0;

  // Give Qt a moment to paint the main window.
  await page.waitForTimeout(3_000);
  const shot = path.join(testInfo.outputDir, 'startup.png');
  await page.screenshot({ path: shot });

  await testInfo.attach('console.log', { body: consoleAll.join('\n'), contentType: 'text/plain' });
  console.log(`load time: ${loadMs} ms, screenshot: ${shot}`);
  console.log(`console errors (${consoleErrors.length}):\n${consoleErrors.slice(0, 20).join('\n')}`);

  await expect(page.locator('#error')).toBeHidden();
});

// View > Octave Window runs GNU Octave (octave-wasm, tests/smoke/octave.spec.mjs)
// when the build ships it; otherwise it is switched off, not left to fail
// (adapters/browser/qucsweb_unavailable.cpp). The screenshot shows which.
test('View menu shows the Octave window entry', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  await openApp(page);
  await step('01-view-menu', () => clickUntilChanged(page, UI.menu.view, 51, { x: 400, y: 60, width: 500, height: 400 }));
});
