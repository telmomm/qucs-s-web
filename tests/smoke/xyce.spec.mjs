// SPDX-License-Identifier: GPL-3.0-or-later
// Xyce in the browser: the user selects "Xyce" in the simulator selector,
// Qucs-S writes one Xyce netlist per analysis and runs `Xyce -a <netlist>`
// for each, the launcher hands every run to xyce-wasm, and Qucs-S converts
// the .prn files into the dataset <name>.dat.xyce next to the schematic. The
// dataset is compared with the one desktop Qucs-S makes with a native Xyce
// built from the same sources (xyce-wasm/examples/<case>/dataset.dat,
// examples/make-references.sh). Requires xyce-wasm in the build; skipped
// otherwise.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';
import { compareDatasets, parseQucsDataset } from './qucs-dataset.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const EXAMPLES = path.join(root, 'upstream/qucs_s/examples');
const REFERENCES = path.join(root, 'xyce-wasm/examples');
const WS = '/home/web_user/QucsWorkspace';
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 400 };
const SIM_MENU_REGION = { x: 370, y: 60, width: 340, height: 120 };
const SELECTOR_REGION = { x: 1080, y: 60, width: 200, height: 120 };
// Simulator selector entries once open: Ngspice, Xyce, Qucsator (Qucs-S
// 26.1.1 fillSimulatorsComboBox order). Recalibrate after an upstream bump.
const SELECTOR = { x: 1150, xyceY: 109 };

const readStored = (page, key) => page.evaluate(([db, k]) => new Promise((resolve) => {
  const req = indexedDB.open(db);
  req.onupgradeneeded = () => req.transaction.abort();
  req.onerror = () => resolve(null);
  req.onsuccess = () => {
    const d = req.result;
    const done = (v) => { d.close(); resolve(v); };
    if (!d.objectStoreNames.contains('FILE_DATA')) return done(null);
    const get = d.transaction('FILE_DATA').objectStore('FILE_DATA').get(k);
    get.onsuccess = () => {
      const c = get.result?.contents;
      done(c ? new TextDecoder().decode(new Uint8Array(c.buffer, c.byteOffset, c.byteLength)) : null);
    };
    get.onerror = () => done(null);
  };
}), ['/home/web_user', key]);

// [schematic under upstream examples/, reference case, tolerances]
const CASES = [
  ['xyce/Xyce_Examples/02-DiodeClipper/DiodeClipper_transient.sch', 'tran_diode_clipper', { rtol: 1e-4, atol: 1e-9 }],
  ['xyce/hb-test.sch', 'hb_diode', { rtol: 1e-6, atol: 1e-12 }],
  // No desktop reference dataset: the command line writes S-parameter
  // netlists with ngspice variable names (docs/EXAMPLES.md, Re-screening).
  // The numbers are covered by xyce-wasm/tests (sparam_lc_filter).
  ['xyce/s_param_lc_filter.sch', null, null],
];

for (const [rel, refCase, tol] of CASES) {
  const name = path.basename(rel);
  test(`simulate ${name} with Xyce (xyce-wasm)`, async ({ page, request, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'typing the file name needs Chromium (E15)');
    const engine = await request.get('/xyce-wasm/xyce.wasm');
    test.skip(!engine.ok(), 'xyce-wasm is not part of this build');
    test.setTimeout(300_000);

    await page.addInitScript(pointerTypeShim);
    await page.addInitScript(() => { delete window.showOpenFilePicker; });
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    const step = stepper(page, testInfo);
    await openApp(page);

    await step('00-selector', () => clickUntilChanged(page, SELECTOR.x, UI.toolbarY, SELECTOR_REGION));
    await step('00-xyce', () => page.mouse.click(SELECTOR.x, SELECTOR.xyceY));

    await step('01-browser-menu', () => clickUntilChanged(page, UI.menu.browser, 51, { x: 540, y: 60, width: 340, height: 140 }));
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
    await chooser.setFiles(path.join(EXAMPLES, rel));
    await step('02-uploaded', async () => {});
    await step('03-file-menu', () => clickUntilChanged(page, UI.menu.file, 51, FILE_MENU_REGION));
    await step('04-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
    await step('05-opened', async () => {
      await page.mouse.click(640, 480);
      await page.keyboard.press('End');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(`${WS}/${name}`);
      await page.keyboard.press('Enter');
    });

    await step('08-sim-menu', () => clickUntilChanged(page, UI.menu.simulation, 51, SIM_MENU_REGION));
    await step('09-simulate', () => page.mouse.click(440, 77));

    const datKey = `${WS}/${name.replace(/\.sch$/, '.dat.xyce')}`;
    await expect.poll(() => readStored(page, datKey), { timeout: 180_000, intervals: [2000] }).not.toBeNull();
    await step('10-simulated', async () => {});
    const dat = await readStored(page, datKey);
    await testInfo.attach('dataset.dat', { body: dat, contentType: 'text/plain' });
    await testInfo.attach('console.log', { body: logs.join('\n'), contentType: 'text/plain' });
    expect(dat).toContain('<Qucs Dataset');
    expect(dat).toContain('<dep ');

    const refFile = refCase && path.join(REFERENCES, refCase, 'dataset.dat');
    if (refFile && existsSync(refFile)) {
      const web = parseQucsDataset(dat);
      const ref = parseQucsDataset(readFileSync(refFile, 'utf8'));
      expect(Object.keys(web.variables).sort()).toEqual(Object.keys(ref.variables).sort());
      expect(compareDatasets(web, ref, tol), `browser vs native Xyce (rtol ${tol.rtol})`).toEqual([]);
    }
    await expect(page.locator('#error')).toBeHidden();
  });
}
