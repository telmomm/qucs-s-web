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
import { openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

// Regions (x, y, width, height) in page coordinates.
const SCHEMATIC_AROUND_R1 = { x: 520, y: 360, width: 160, height: 90 };
const DIALOG_AREA = { x: 410, y: 160, width: 440, height: 330 };

test('editor basic interaction', async ({ page }, testInfo) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.addInitScript(pointerTypeShim);   // Playwright Firefox, see helpers.mjs

  await openApp(page);
  const shot = (clip) => page.screenshot({ clip });
  const step = stepper(page, testInfo);

  await testInfo.attach('00-start', { body: await page.screenshot(), contentType: 'image/png' });
  const emptySchematic = await shot(SCHEMATIC_AROUND_R1);

  // Pick "Resistor" in the components dock and place it on the schematic.
  await step('01-pick-resistor', () => page.mouse.click(95, 235));
  await step('02-place-resistor', () => page.mouse.click(600, 390));
  await step('03-escape', () => page.keyboard.press('Escape'));
  const withResistor = await shot(SCHEMATIC_AROUND_R1);
  expect(withResistor.equals(emptySchematic), 'resistor was placed (no modal dialog blocked the editor)').toBe(false);

  // Open the modal properties dialog, then cancel it.
  const beforeDialog = await shot(DIALOG_AREA);
  await step('04-properties-dialog', () => page.mouse.dblclick(600, 390));
  const withDialog = await shot(DIALOG_AREA);
  expect(withDialog.equals(beforeDialog), 'properties dialog opened').toBe(false);

  await step('05-properties-cancel', () => page.mouse.click(709, 465));
  const afterDialog = await shot(DIALOG_AREA);
  expect(afterDialog.equals(withDialog), 'properties dialog closed').toBe(false);

  expect(pageErrors).toEqual([]);
});
