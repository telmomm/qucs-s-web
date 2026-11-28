// SPDX-License-Identifier: GPL-3.0-or-later
// File > Examples (docs/EXAMPLES.md): the curated upstream examples are seeded
// into QucsWorkspace/examples at start-up, File > Examples opens them, and an
// opened example simulates in the browser with its results stored next to it.
import { test, expect } from '@playwright/test';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper, waitForQtIdle } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const EXAMPLES = '/home/web_user/QucsWorkspace/examples';
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const SIM_MENU_REGION = { x: 370, y: 60, width: 340, height: 120 };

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

// [example path relative to the examples folder, expected dataset variable]
const CASES = [
  ['templates_ngspice/AC_Passive_analysis.sch', 'ac.v(out)'],
  ['ngspice/Devices/diode.sch', 'sw1.i(pr1)'],
];

for (const [rel, variable] of CASES) {
  test(`File > Examples opens and simulates ${rel}`, async ({ page, request, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'typing the file name needs Chromium (E15)');
    const engine = await request.get('/ngspice-wasm/ngspice.wasm');
    test.skip(!engine.ok(), 'ngspice-wasm is not part of this build');
    test.setTimeout(240_000);

    await page.addInitScript(pointerTypeShim);
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    const step = stepper(page, testInfo);
    await openApp(page);

    // Seeded into browser storage at start-up.
    await expect.poll(() => readStored(page, `${EXAMPLES}/${rel}`), { timeout: 30_000 })
      .toContain('<Qucs Schematic');

    // File > Examples by its shortcut (Ctrl+Alt+E; Cmd on macOS), which does
    // not depend on the File menu layout.
    await step('01-canvas', () => page.mouse.click(800, 400));
    await step('02-examples-dialog', async () => {
      const before = await page.screenshot({ clip: DIALOG });
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('ControlOrMeta+Alt+KeyE');
        await waitForQtIdle(page);
        if (!(await page.screenshot({ clip: DIALOG })).equals(before)) return;
      }
      throw new Error('File > Examples (Ctrl+Alt+E) did not open a dialog');
    });
    await step('03-opened', async () => {
      await page.mouse.click(640, 480);            // "File name" field
      await page.keyboard.press('End');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(rel);
      await page.keyboard.press('Enter');
    });
    await step('04-sim-menu', () => clickUntilChanged(page, UI.menu.simulation, 51, SIM_MENU_REGION));
    await step('05-simulate', () => page.mouse.click(440, 77));

    const datKey = `${EXAMPLES}/${rel.replace(/\.sch$/, '.dat.ngspice')}`;
    await expect.poll(() => readStored(page, datKey), { timeout: 120_000, intervals: [2000] }).not.toBeNull();
    await step('06-simulated', async () => {});
    const dat = await readStored(page, datKey);
    await testInfo.attach('dataset.dat', { body: dat, contentType: 'text/plain' });
    await testInfo.attach('console.log', { body: logs.join('\n'), contentType: 'text/plain' });
    expect(dat).toContain('<Qucs Dataset');
    expect(dat.toLowerCase()).toContain(variable);
    await expect(page.locator('#error')).toBeHidden();
  });
}
