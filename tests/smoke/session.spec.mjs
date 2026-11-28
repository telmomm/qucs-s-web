// SPDX-License-Identifier: GPL-3.0-or-later
// Session guards (adapters/browser/qucsweb_session.cpp,
// web/runtime/qucs-web-session.js): closing the tab with unsaved changes asks
// for confirmation; persistent storage is requested and reported.
import { test, expect } from '@playwright/test';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const BROWSER_MENU_REGION = { x: 540, y: 60, width: 420, height: 200 };

test('no confirmation when closing without changes', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  await openApp(page);
  await page.waitForTimeout(2_500);   // the unsaved list is refreshed every second
  expect(await page.evaluate(() => globalThis.qucsWebSession?.unsaved)).toEqual([]);
  let asked = false;
  page.on('dialog', (d) => { asked = true; d.accept(); });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(asked).toBe(false);
});

test('closing with unsaved changes asks for confirmation', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  await openApp(page);
  await step('01-edited', async () => {
    await page.mouse.click(95, 235);    // Resistor in the component list
    await page.mouse.click(600, 390);   // place it on the untitled schematic
  });
  await expect.poll(() => page.evaluate(() => globalThis.qucsWebSession?.unsaved), { timeout: 10_000 })
    .toEqual(['untitled']);

  const dialog = new Promise((resolve) => page.once('dialog', resolve));
  await page.close({ runBeforeUnload: true });
  const d = await dialog;
  expect(d.type()).toBe('beforeunload');
  await d.dismiss();   // stay on the page
  await page.waitForTimeout(500);
  expect(page.isClosed()).toBe(false);
  await expect(page.locator('#screen')).toBeVisible();
});

test('persistent storage is requested and shown in the Browser menu', async ({ page, browserName }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  await openApp(page);   // its activation click triggers the request
  await expect.poll(() => page.evaluate(() => globalThis.qucsWebSession?.persistSupported), { timeout: 10_000 })
    .toBe(true);
  // Firefox answers with a permission prompt that nobody accepts here, so the
  // result stays pending (null); Chromium decides on its own.
  if (browserName !== 'firefox') {
    await expect.poll(() => page.evaluate(() => typeof globalThis.qucsWebSession?.persisted), { timeout: 10_000 })
      .toBe('boolean');
  }
  await page.waitForTimeout(1_500);   // the menu note follows within a second
  await step('01-browser-menu', () => clickUntilChanged(page, UI.menu.browser, 51, BROWSER_MENU_REGION));
});
