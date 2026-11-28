// SPDX-License-Identifier: GPL-3.0-or-later
// Gate G2 compatibility check against desktop Qucs-S (same upstream version).
//
// For every reference project (tests/projects/upstream-examples, real upstream
// examples saved by desktop Qucs-S):
//   desktop -> web -> desktop: upload, open and save again in the browser,
//   download, then desktop Qucs-S must turn the original and the web-saved
//   file into the SAME ngspice netlist.
// Plus web -> desktop: a schematic drawn and saved in the browser must be
// netlisted by desktop Qucs-S.
//
// Needs the native reference build (docs/BUILDING.md §5, including the library
// link). Set
//   QUCS_S_DESKTOP=build/native/qucs/qucs-s.app/Contents/MacOS/qucs-s   (macOS)
// Without it the tests are skipped (e.g. in CI). Chromium only: typing file
// names is unreliable under Playwright Firefox (FEASIBILITY_REPORT E15).
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const DESKTOP = process.env.QUCS_S_DESKTOP ? path.resolve(root, process.env.QUCS_S_DESKTOP) : '';
const PROJECTS = path.join(here, '../projects/upstream-examples');
const WS = '/home/web_user/QucsWorkspace';

// [schematic, what it covers, files it needs next to it]
const CASES = [
  ['AC_Passive_analysis.sch', 'R, L, C; AC analysis'],
  ['RC_filter_FFT.sch', 'RC; transient + FFT'],
  ['par_sweep_test.sch', 'RLC; parameter sweep'],
  ['diode.sch', 'diode with a SPICE model card'],
  ['VoltageDoubler.sch', 'Qucs diode; detector'],
  ['BJT_dc.sch', 'BJT; DC sweep'],
  ['active_bp.sch', 'op-amp; active filter'],
  ['example_sub_subcircuit.sch', 'subcircuit instances', ['example_subcircuit.sch']],
  ['555timer_osc.sch', 'library component (555_timer.lib)'],
];

const BROWSER_MENU = { x: 565, y: 51 };
const MENU_REGION = { x: 540, y: 60, width: 340, height: 140 };
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 120 };
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const FILE_NAME_FIELD = { x: 640, y: 480 };

// Desktop Qucs-S: schematic -> ngspice netlist, minus the first line (a
// comment holding the absolute input path). Run in the file's directory so
// subcircuit files next to it are found.
function desktopNetlist(sch) {
  const out = sch.replace(/\.sch$/, '.cir');
  execFileSync(DESKTOP, ['-n', '-i', sch, '-o', out, '--ngspice'], {
    cwd: path.dirname(sch),
    env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' },
    timeout: 60_000,
  });
  const text = readFileSync(out, 'utf8');
  expect(text.split('\n').length, `desktop produced a netlist for ${path.basename(sch)}`).toBeGreaterThan(3);
  return text.split('\n').slice(1).join('\n');
}

function ui(page, testInfo) {
  const step = stepper(page, testInfo);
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
  const upload = async (file, label) => {
    await step(`${label}-browser-menu`, browserMenu);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
    await chooser.setFiles(file);
    await step(`${label}-uploaded`, async () => {});
  };
  // Browser > Download file: the dialog opens in QucsWorkspace; pick by name.
  const download = async (name, dir, label) => {
    await step(`${label}-browser-menu`, browserMenu);
    await step(`${label}-download-dialog`, () => clickUntilChanged(page, 600, 104, DIALOG));
    const [dl] = await Promise.all([page.waitForEvent('download'), typeFileName(name)]);
    const file = path.join(dir, dl.suggestedFilename());
    await dl.saveAs(file);
    return file;
  };
  return { step, fileMenu, typeFileName, upload, download };
}

test.describe('interchange with desktop Qucs-S', () => {
  test.beforeEach(async ({ page, browserName }) => {
    test.skip(!DESKTOP || !existsSync(DESKTOP), 'set QUCS_S_DESKTOP to the native qucs-s binary');
    test.skip(browserName !== 'chromium', 'typing file names needs Chromium (E15)');
    await page.addInitScript(pointerTypeShim);
    await page.addInitScript(() => { delete window.showOpenFilePicker; });   // see files.spec.mjs
  });

  for (const [name, covers, deps = []] of CASES) {
    test(`desktop -> web -> desktop: ${name} (${covers})`, async ({ page }, testInfo) => {
      const { step, fileMenu, typeFileName, upload, download } = ui(page, testInfo);
      const tmp = mkdtempSync(path.join(tmpdir(), 'qucs-s-web-compat-'));
      const origDir = path.join(tmp, 'original');
      const webDir = path.join(tmp, 'web');
      mkdirSync(origDir);
      mkdirSync(webDir);

      await openApp(page);
      for (const dep of deps) {
        await upload(path.join(PROJECTS, dep), `dep-${dep}`);
        writeFileSync(path.join(origDir, dep), readFileSync(path.join(PROJECTS, dep)));
        writeFileSync(path.join(webDir, dep), readFileSync(path.join(PROJECTS, dep)));
      }
      await upload(path.join(PROJECTS, name), '01');
      await step('02-file-menu', fileMenu);
      await step('03-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
      await step('04-opened', () => typeFileName(`${WS}/${name}`));
      await step('05-file-menu', fileMenu);
      await step('06-saved', () => page.mouse.click(53, UI.fileItem.save));          // File > Save
      const webSaved = await download(name, webDir, '07');

      const original = path.join(origDir, name);
      writeFileSync(original, readFileSync(path.join(PROJECTS, name)));
      const netOriginal = desktopNetlist(original);
      const netWeb = desktopNetlist(webSaved);
      await testInfo.attach('web-saved.sch', { path: webSaved, contentType: 'text/plain' });
      await testInfo.attach('netlist.cir', { body: netOriginal, contentType: 'text/plain' });
      expect(netWeb, 'desktop netlist of the web-saved file equals that of the original').toBe(netOriginal);
      await expect(page.locator('#error')).toBeHidden();
    });
  }

  test('web -> desktop: a schematic drawn in the browser', async ({ page }, testInfo) => {
    const { step, fileMenu, typeFileName, download } = ui(page, testInfo);
    const tmp = mkdtempSync(path.join(tmpdir(), 'qucs-s-web-compat-'));
    await openApp(page);
    await step('01-pick-resistor', () => page.mouse.click(95, 235));
    await step('02-place', () => page.mouse.click(600, 390));
    await step('03-escape', () => page.keyboard.press('Escape'));
    await step('04-file-menu', fileMenu);
    await step('05-save-as-dialog', () => clickUntilChanged(page, 72, UI.fileItem.saveAs, DIALOG));
    await step('06-saved', () => typeFileName(`${WS}/rc_web`));
    const webDrawn = await download('rc_web.sch', tmp, '07');
    const net = desktopNetlist(webDrawn);
    await testInfo.attach('netlist.cir', { body: net, contentType: 'text/plain' });
    expect(net).toMatch(/^R1 \S+ \S+ +1K /m);
    await expect(page.locator('#error')).toBeHidden();
  });
});
