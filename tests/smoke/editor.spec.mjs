// SPDX-License-Identifier: GPL-3.0-or-later
// Editor smoke test: on a clean profile the main window opens directly (no
// desktop first-run dialogs, the browser defaults seeded at start-up), a resistor can be placed, and its
// modal properties dialog opens and closes.
//
// Qt for WASM paints into a canvas with no accessible DOM, so interaction is
// coordinate based, tied to the 1280x720 viewport and to the shell's 40 px
// header and 26 px footer (web/shell/qucs-s.html.in). Each action is verified
// by checking that the affected screen region changed. A modal dialog left
// open would block the editor and make these checks fail.
import { test, expect } from '@playwright/test';
import { UI, openApp, pointerTypeShim, stepper } from './helpers.mjs';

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

// Milestone M2 checklist: place two components, wire them, undo, redo, zoom.
// Toolbar coordinates come from helpers.UI (recalibrate after upstream bumps).
test('editor checklist: wire, undo, redo, zoom', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  await openApp(page);
  const step = stepper(page, testInfo);
  const BETWEEN = { x: 600, y: 372, width: 120, height: 28 };   // between the two resistors
  const SCHEMATIC = { x: 340, y: 140, width: 900, height: 500 };
  const shot = (clip) => page.screenshot({ clip });

  await step('01-place-r1', async () => { await page.mouse.click(95, 235); await page.mouse.click(560, 390); });
  await step('02-place-r2', async () => { await page.mouse.click(760, 390); await page.keyboard.press('Escape'); });
  const beforeWire = await shot(BETWEEN);

  await step('03-wire-tool', () => page.mouse.click(UI.wire, UI.toolbarY));
  await step('04-wire', async () => {
    await page.mouse.click(590, 386);     // R1 right pin
    await page.mouse.click(730, 386);     // R2 left pin
    await page.keyboard.press('Escape');
  });
  const wired = await shot(BETWEEN);
  expect(wired.equals(beforeWire), 'a wire was drawn between R1 and R2').toBe(false);

  await step('05-undo', () => page.mouse.click(UI.undo, UI.toolbarY));
  expect((await shot(BETWEEN)).equals(beforeWire), 'undo removes the wire').toBe(true);
  await step('06-redo', () => page.mouse.click(UI.redo, UI.toolbarY));
  expect((await shot(BETWEEN)).equals(wired), 'redo restores the wire').toBe(true);

  const beforeZoom = await shot(SCHEMATIC);
  // "Zoom in" is a mode in Qucs-S (magnifier): select it, then click the schematic.
  await step('07-zoom-in', async () => { await page.mouse.click(UI.zoomIn, UI.toolbarY); await page.mouse.click(660, 390); });
  expect((await shot(SCHEMATIC)).equals(beforeZoom), 'zoom changes the view').toBe(false);
  await expect(page.locator('#error')).toBeHidden();
});
