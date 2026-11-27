// SPDX-License-Identifier: GPL-3.0-or-later
// Gate G2 compatibility check against desktop Qucs-S (same upstream version).
//
//   A. desktop -> web -> desktop: a real upstream example is uploaded, opened
//      and saved again by Qucs-S Web, then downloaded. Desktop Qucs-S must turn
//      both the original and the web-saved file into the SAME ngspice netlist.
//   B. web -> desktop: a schematic drawn and saved in the browser is
//      downloaded, and desktop Qucs-S must netlist it (R1 present).
//
// Needs the native reference build (docs/BUILDING.md §5). Set
//   QUCS_S_DESKTOP=build/native/qucs/qucs-s.app/Contents/MacOS/qucs-s   (macOS)
// Without it the test is skipped (e.g. in CI). Chromium only: typing file
// names is unreliable under Playwright Firefox (FEASIBILITY_REPORT E15).
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const DESKTOP = process.env.QUCS_S_DESKTOP ? path.resolve(root, process.env.QUCS_S_DESKTOP) : '';
const FIXTURE = path.join(here, '../projects/upstream-examples/AC_Passive_analysis.sch');

const BROWSER_MENU = { x: 565, y: 51 };
const MENU_REGION = { x: 540, y: 60, width: 340, height: 140 };
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 120 };
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const FILE_NAME_FIELD = { x: 640, y: 480 };

// Desktop Qucs-S: schematic -> ngspice netlist, minus the first line (a
// comment holding the absolute input path).
function desktopNetlist(sch) {
  const out = sch.replace(/\.sch$/, '.cir');
  execFileSync(DESKTOP, ['-n', '-i', sch, '-o', out, '--ngspice'], {
    env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' },
    timeout: 60_000,
  });
  return readFileSync(out, 'utf8').split('\n').slice(1).join('\n');
}

test('saved files are interchangeable with desktop Qucs-S', async ({ page, browserName }, testInfo) => {
  test.skip(!DESKTOP || !existsSync(DESKTOP), 'set QUCS_S_DESKTOP to the native qucs-s binary');
  test.skip(browserName !== 'chromium', 'typing file names needs Chromium (E15)');

  await page.addInitScript(pointerTypeShim);
  await page.addInitScript(() => { delete window.showOpenFilePicker; });   // see files.spec.mjs
  const step = stepper(page, testInfo);
  const tmp = mkdtempSync(path.join(tmpdir(), 'qucs-s-web-compat-'));
  const fileMenu = () => clickUntilChanged(page, 23, 51, FILE_MENU_REGION);
  const browserMenu = () => clickUntilChanged(page, BROWSER_MENU.x, BROWSER_MENU.y, MENU_REGION);
  // Replace the whole field: upstream pre-fills it (e.g. with the last opened
  // file name), so typing at the cursor would append to that text.
  const typeFileName = async (name) => {
    await page.mouse.click(FILE_NAME_FIELD.x, FILE_NAME_FIELD.y);
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  };
  // Browser > Download file: the dialog opens in QucsWorkspace; pick by name.
  const download = async (name, label) => {
    await step(`${label}-browser-menu`, browserMenu);
    await step(`${label}-download-dialog`, () => clickUntilChanged(page, 600, 104, DIALOG));
    const [dl] = await Promise.all([page.waitForEvent('download'), typeFileName(name)]);
    const file = path.join(tmp, `${label}-${dl.suggestedFilename()}`);
    await dl.saveAs(file);
    return file;
  };

  await openApp(page);

  // ---- A. desktop -> web -> desktop -------------------------------------
  await step('a1-browser-menu', browserMenu);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
  await chooser.setFiles(FIXTURE);
  await step('a2-uploaded', async () => {});
  await step('a3-file-menu', fileMenu);
  await step('a4-open-dialog', () => clickUntilChanged(page, 62, 158, DIALOG));
  await step('a5-opened', () => typeFileName('/home/web_user/QucsWorkspace/AC_Passive_analysis.sch'));
  await step('a6-file-menu', fileMenu);
  await step('a7-saved', () => page.mouse.click(53, 241));          // File > Save
  const webSaved = await download('AC_Passive_analysis.sch', 'a8');

  const original = readFileSync(FIXTURE, 'utf8');
  const resaved = readFileSync(webSaved, 'utf8');
  await testInfo.attach('a-web-resaved.sch', { body: resaved, contentType: 'text/plain' });
  const originalPath = path.join(tmp, 'original.sch');
  writeFileSync(originalPath, original);
  const netOriginal = desktopNetlist(originalPath);
  const netWeb = desktopNetlist(webSaved);
  await testInfo.attach('a-netlist-desktop.cir', { body: netOriginal, contentType: 'text/plain' });
  expect(netWeb, 'desktop netlist of the web-saved file equals that of the original').toBe(netOriginal);
  expect(netWeb).toMatch(/^R1 in _net0 /m);

  // ---- B. web -> desktop ------------------------------------------------
  await step('b1-new', async () => { await fileMenu(); await page.mouse.click(51, 77); });   // File > New
  await step('b2-pick-resistor', () => page.mouse.click(95, 235));
  await step('b3-place', () => page.mouse.click(600, 390));
  await step('b4-escape', () => page.keyboard.press('Escape'));
  await step('b5-file-menu', fileMenu);
  await step('b6-save-as-dialog', () => clickUntilChanged(page, 72, 295, DIALOG));
  // Plain name: for a new document upstream opens the dialog in the last
  // open/save directory (QucsWorkspace, from step a5). Typing a path starting
  // with '/' fights Qt's file-name completer.
  await step('b7-saved', () => typeFileName('rc_web'));
  const webDrawn = await download('rc_web.sch', 'b8');
  const netDrawn = desktopNetlist(webDrawn);
  await testInfo.attach('b-netlist-desktop.cir', { body: netDrawn, contentType: 'text/plain' });
  expect(netDrawn).toMatch(/^R1 /m);

  await expect(page.locator('#error')).toBeHidden();
});
