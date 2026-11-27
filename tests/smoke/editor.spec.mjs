// SPDX-License-Identifier: GPL-3.0-or-later
// Editor smoke test: on a clean profile the main window opens directly (no
// desktop first-run dialogs, patch 0003), a resistor can be placed, and its
// modal properties dialog opens and closes.
//
// Qt for WASM paints into a canvas with no accessible DOM, so interaction is
// coordinate based, tied to the 1280x720 viewport and to the shell's 40 px
// header and 26 px footer (web/shell/qucs-s.html.in). Each action is verified
// by checking that the affected screen region changed. A modal dialog left
// open would block the editor and make these checks fail.
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 720 } });

// Regions (x, y, width, height) in page coordinates.
const SCHEMATIC_AROUND_R1 = { x: 520, y: 360, width: 160, height: 90 };
const DIALOG_AREA = { x: 410, y: 160, width: 440, height: 330 };

test('editor basic interaction', async ({ page }, testInfo) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Test-only shim: Playwright's Firefox driver dispatches pointer events with
  // pointerType "" (a real Firefox sends "mouse"), and Qt for WASM ignores
  // pointers of unknown type, so no input would reach Qt. Map "" to "mouse".
  await page.addInitScript(() => {
    const desc = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerType');
    Object.defineProperty(PointerEvent.prototype, 'pointerType', {
      configurable: true,
      get() { return desc.get.call(this) || 'mouse'; },
    });
  });

  await page.goto('/qucs-s.html');
  await expect(page.locator('#screen')).toBeVisible({ timeout: 150_000 });
  await page.waitForTimeout(3_000);

  const shot = (clip) => page.screenshot({ clip });
  const step = async (name, action, wait = 1_000) => {
    await action();
    await page.waitForTimeout(wait);
    await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    await expect(page.locator('#error')).toBeHidden();
  };

  await testInfo.attach('00-start', { body: await page.screenshot(), contentType: 'image/png' });
  const emptySchematic = await shot(SCHEMATIC_AROUND_R1);

  // Pick "Resistor" in the components dock and place it on the schematic.
  await step('01-pick-resistor', () => page.mouse.click(95, 235), 800);
  await step('02-place-resistor', () => page.mouse.click(600, 390), 800);
  await step('03-escape', () => page.keyboard.press('Escape'), 800);
  const withResistor = await shot(SCHEMATIC_AROUND_R1);
  expect(withResistor.equals(emptySchematic), 'resistor was placed (no modal dialog blocked the editor)').toBe(false);

  // Open the modal properties dialog, then cancel it.
  const beforeDialog = await shot(DIALOG_AREA);
  await step('04-properties-dialog', () => page.mouse.dblclick(600, 390), 2_500);
  const withDialog = await shot(DIALOG_AREA);
  expect(withDialog.equals(beforeDialog), 'properties dialog opened').toBe(false);

  await step('05-properties-cancel', () => page.mouse.click(709, 465), 1_500);
  const afterDialog = await shot(DIALOG_AREA);
  expect(afterDialog.equals(withDialog), 'properties dialog closed').toBe(false);

  expect(pageErrors).toEqual([]);
});
