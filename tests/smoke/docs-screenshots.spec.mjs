// SPDX-License-Identifier: GPL-3.0-or-later
// Regenerates the README captures in docs/images from a real build.
// Opt-in (it overwrites tracked files):
//   CAPTURE_DOCS=1 npx playwright test docs-screenshots.spec.mjs --project=chromium
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, waitForQtIdle } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });
test.skip(!process.env.CAPTURE_DOCS, 'set CAPTURE_DOCS=1 to regenerate docs/images');

const IMAGES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/images');
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const SIM_MENU_REGION = { x: 370, y: 60, width: 340, height: 120 };

async function openExample(page, rel) {
  await page.mouse.click(800, 400);
  await waitForQtIdle(page);
  const before = await page.screenshot({ clip: DIALOG });
  let opened = false;
  for (let i = 0; i < 4 && !opened; i++) {
    await page.keyboard.press('ControlOrMeta+Alt+KeyE');
    await waitForQtIdle(page);
    opened = !(await page.screenshot({ clip: DIALOG })).equals(before);
    if (!opened) await page.mouse.click(800, 400);
  }
  if (!opened) throw new Error('File > Examples did not open');
  await page.mouse.click(640, 480);
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await page.keyboard.type(rel);
  await page.keyboard.press('Enter');
  await waitForQtIdle(page);
}

test('capture docs/images', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium only');
  test.setTimeout(240_000);
  await page.addInitScript(pointerTypeShim);
  await openApp(page);

  // File menu.
  await clickUntilChanged(page, UI.menu.file, 51, { x: 0, y: 60, width: 450, height: 400 });
  await page.mouse.move(60, UI.fileItem.open);
  await waitForQtIdle(page);
  await page.screenshot({ path: path.join(IMAGES, 'file-menu.png'), clip: { x: 0, y: 0, width: 640, height: 620 } });
  await page.keyboard.press('Escape');
  await waitForQtIdle(page);
  await page.mouse.click(800, 400);
  await waitForQtIdle(page);

  // An example opened from File > Examples.
  await openExample(page, 'ngspice/RF/Amplifiers/JFET_Cascode.sch');
  await page.screenshot({ path: path.join(IMAGES, 'editor.png') });

  // A simulation: the AC template, results in its diagrams.
  await openExample(page, 'templates_ngspice/AC_Passive_analysis.sch');
  await clickUntilChanged(page, UI.menu.simulation, 51, SIM_MENU_REGION);
  await page.mouse.click(440, 77);
  await page.waitForTimeout(8_000);
  await waitForQtIdle(page);
  await page.mouse.click(791, 520);   // "Exit" closes the simulation console
  await waitForQtIdle(page);
  await page.screenshot({ path: path.join(IMAGES, 'simulation.png') });
  await expect(page.locator('#error')).toBeHidden();
});
