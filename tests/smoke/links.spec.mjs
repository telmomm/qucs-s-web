// SPDX-License-Identifier: GPL-3.0-or-later
// Links that open a circuit (docs/USER_GUIDE.md, "Open a circuit from a
// link"): qucs-s.html?example=... opens a bundled example, with the simulator
// its folder needs; ?open=https://... fetches a schematic into browser storage
// and opens it. The proof that the document opened is that Simulate (which
// acts on the current document) writes its dataset next to it. The query is
// removed from the address once handled.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WS = '/home/web_user/QucsWorkspace';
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

async function simulate(page, step) {
  await step('sim-menu', () => clickUntilChanged(page, UI.menu.simulation, 51, SIM_MENU_REGION));
  await step('simulate', () => page.mouse.click(440, 77));
}

const CASES = [
  // [query, engine file, dataset key]
  ['example=templates_ngspice/AC_Passive_analysis.sch', '/ngspice-wasm/ngspice.wasm',
    `${WS}/examples/templates_ngspice/AC_Passive_analysis.dat.ngspice`],
  // The Qucsator example needs the Qucsator simulator selected before it is
  // opened: the link does that from the folder name.
  [`example=${encodeURIComponent('qucsator/RF/Filters/LPF/chebyshev1_5th.sch')}`, '/qucsator-wasm/qucsator.wasm',
    `${WS}/examples/qucsator/RF/Filters/LPF/chebyshev1_5th.dat`],
];

for (const [query, engineFile, datKey] of CASES) {
  test(`a link with ?${decodeURIComponent(query)} opens it, ready to simulate`, async ({ page, request }, testInfo) => {
    test.skip(!(await request.get(engineFile)).ok(), `${engineFile} is not part of this build`);
    test.setTimeout(240_000);
    await page.addInitScript(pointerTypeShim);
    const step = stepper(page, testInfo);
    await openApp(page, `?${query}`);

    await expect.poll(() => page.evaluate(() => location.search), { timeout: 30_000 }).toBe('');
    await simulate(page, step);
    await expect.poll(() => readStored(page, datKey), { timeout: 120_000, intervals: [2000] }).not.toBeNull();
    await step('simulated', async () => {});
    await expect(page.locator('#error')).toBeHidden();
  });
}

test('a link with ?open=https://... (a github.com blob link) fetches and opens the schematic', async ({ page, request }, testInfo) => {
  test.skip(!(await request.get('/ngspice-wasm/ngspice.wasm')).ok(), 'ngspice-wasm is not part of this build');
  test.setTimeout(240_000);
  const sch = readFileSync(path.join(HERE, '../projects/upstream-examples/AC_Passive_analysis.sch'), 'utf8');
  // The blob link is rewritten to raw.githubusercontent.com, served here. The
  // file keeps its own name: Qucs-S asks to fix the names when a schematic's
  // dataset/display names do not match its file name.
  let fetched = '';
  await page.route('https://raw.githubusercontent.com/someone/labs/main/lab1/AC_Passive_analysis.sch', (route) => {
    fetched = route.request().url();
    return route.fulfill({ status: 200, body: sch, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/plain' } });
  });
  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  await openApp(page, '?open=https://github.com/someone/labs/blob/main/lab1/AC_Passive_analysis.sch');

  await expect.poll(() => readStored(page, `${WS}/AC_Passive_analysis.sch`), { timeout: 30_000 }).toContain('<Qucs Schematic');
  expect(fetched).toBe('https://raw.githubusercontent.com/someone/labs/main/lab1/AC_Passive_analysis.sch');
  expect(await page.evaluate(() => location.search)).toBe('');
  await simulate(page, step);
  await expect.poll(() => readStored(page, `${WS}/AC_Passive_analysis.dat.ngspice`), { timeout: 120_000, intervals: [2000] })
    .not.toBeNull();
  await expect(page.locator('#error')).toBeHidden();
});
