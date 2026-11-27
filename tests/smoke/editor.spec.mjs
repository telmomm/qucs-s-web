// SPDX-License-Identifier: GPL-3.0-or-later
// Phase 1.5 smoke test: first-run dialogs, place a resistor, open its modal
// properties dialog. Qt for WASM paints into a canvas, so the interaction is
// coordinate based and tied to the 1280x720 viewport below. Screenshots are
// attached for human review; the assertions only prove the app survives.
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 720 } });

test('editor basic interaction', async ({ page }, testInfo) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/qucs-s.html');
  await expect(page.locator('#screen')).toBeVisible({ timeout: 150_000 });
  await page.waitForTimeout(2_500);

  const step = async (name, action, wait = 2_000) => {
    await action();
    await page.waitForTimeout(wait);
    await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    await expect(page.locator('#error')).toBeHidden();
  };

  // First run on a clean profile: three upstream dialogs before the main window.
  // Coordinates include the shell's 40 px header and 26 px footer
  // (web/shell/qucs-s.html.in). Recalibrate if those heights change.
  await step('01-no-simulators-ok', () => page.mouse.click(829, 313));
  await step('02-simulator-settings-apply', () => page.mouse.click(457, 621), 4_000);
  await step('03-no-backend-ok', () => page.mouse.click(829, 406), 4_000);
  // Editor: pick "Resistor" in the components dock, place it, open properties.
  await step('04-pick-resistor', () => page.mouse.click(95, 235), 800);
  await step('05-place-resistor', () => page.mouse.click(600, 390), 800);
  await step('06-escape', () => page.keyboard.press('Escape'), 800);
  await step('07-properties-dialog', () => page.mouse.dblclick(600, 390), 2_500);
  await step('08-properties-cancel', () => page.mouse.click(709, 465), 1_500);

  expect(pageErrors).toEqual([]);
});
