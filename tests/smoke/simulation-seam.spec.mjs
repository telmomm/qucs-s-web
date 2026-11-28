// SPDX-License-Identifier: GPL-3.0-or-later
// Simulation seam (Phase 3): Simulation > Simulate in upstream Qucs-S reaches
// the in-browser engine through the QProcess facade and the launcher
// (adapters/simulation/qucsweb_sim_launcher.cpp), WITHOUT a real engine.
// A fake globalThis.qucsWebSim records the request; the real engine
// (ngspice-wasm) is exercised in simulation.spec.mjs.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.join(here, '../projects/upstream-examples/RC_filter_FFT.sch');
const WS = '/home/web_user/QucsWorkspace';
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 120 };
const SIM_MENU = { x: 422, y: 51 };
const SIM_MENU_REGION = { x: 370, y: 60, width: 340, height: 120 };

test('Simulate hands the netlist to the in-browser engine', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'typing the file name needs Chromium (E15)');
  await page.addInitScript(pointerTypeShim);
  await page.addInitScript(() => { delete window.showOpenFilePicker; });
  // Fake engine: record the request, answer like a quiet ngspice run.
  await page.addInitScript(() => {
    globalThis.qucsWebSim = {
      calls: [],
      async runBatch({ args, cwd, files }) {
        const text = {};
        for (const [name, data] of Object.entries(files)) text[name] = new TextDecoder().decode(data);
        globalThis.qucsWebSim.calls.push({ args, cwd, files: text });
        return { exitCode: 0, stdout: 'fake ngspice: done\n', stderr: '', files: { 'fake-output.txt': new TextEncoder().encode('ok') } };
      },
    };
  });
  const step = stepper(page, testInfo);
  await openApp(page);

  // Upload and open the reference project (RC filter, transient + FFT).
  await step('01-browser-menu', () => clickUntilChanged(page, 565, 51, { x: 540, y: 60, width: 340, height: 140 }));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
  await chooser.setFiles(PROJECT);
  await step('02-uploaded', async () => {});
  await step('03-file-menu', () => clickUntilChanged(page, 23, 51, FILE_MENU_REGION));
  await step('04-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
  await step('05-opened', async () => {
    await page.mouse.click(640, 480);
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.type(`${WS}/RC_filter_FFT.sch`);
    await page.keyboard.press('Enter');
  });

  // Simulation > Simulate
  await step('06-sim-menu', () => clickUntilChanged(page, SIM_MENU.x, SIM_MENU.y, SIM_MENU_REGION));
  await step('07-simulate', () => page.mouse.click(440, 77));
  await expect.poll(() => page.evaluate(() => globalThis.qucsWebSim.calls.length), { timeout: 20_000 }).toBe(1);
  const call = await page.evaluate(() => globalThis.qucsWebSim.calls[0]);
  await testInfo.attach('engine-request.json', { body: JSON.stringify(call, null, 2), contentType: 'application/json' });
  console.log('engine request:', JSON.stringify({ args: call.args, cwd: call.cwd, files: Object.keys(call.files) }));

  expect(call.args).toContain('spice4qucs.cir');
  expect(Object.keys(call.files)).toContain('spice4qucs.cir');
  const netlist = call.files['spice4qucs.cir'];
  expect(netlist).toMatch(/^R1 /m);
  expect(netlist).toMatch(/^C1 /m);
  expect(netlist).toMatch(/\.control/);
  expect(call.cwd).toMatch(/^\//);
  await step('08-after-run', async () => {});
  await expect(page.locator('#error')).toBeHidden();
});

// Failure recovery (Phase 7): a run that never finishes can be stopped from
// the Qucs-S simulation dialog. "Stop" kills the QProcess; the facade calls the
// launcher's cancel handler, which aborts the engine run.
test('Stop in the simulation dialog cancels the engine run', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'typing the file name needs Chromium (E15)');
  await page.addInitScript(pointerTypeShim);
  await page.addInitScript(() => { delete window.showOpenFilePicker; });
  await page.addInitScript(() => {
    globalThis.qucsWebSim = {
      started: 0, cancelled: 0,
      runBatch() {
        globalThis.qucsWebSim.started++;
        const never = new Promise(() => {});
        never.abort = () => { globalThis.qucsWebSim.cancelled++; };
        return never;
      },
      cancel(handle) { handle?.abort?.(); },
    };
  });
  const step = stepper(page, testInfo);
  await openApp(page);
  await step('01-browser-menu', () => clickUntilChanged(page, 565, 51, { x: 540, y: 60, width: 340, height: 140 }));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
  await chooser.setFiles(PROJECT);
  await step('02-uploaded', async () => {});
  await step('03-file-menu', () => clickUntilChanged(page, 23, 51, FILE_MENU_REGION));
  await step('04-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
  await step('05-opened', async () => {
    await page.mouse.click(640, 480);
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.type(`${WS}/RC_filter_FFT.sch`);
    await page.keyboard.press('Enter');
  });
  await step('06-sim-menu', () => clickUntilChanged(page, SIM_MENU.x, SIM_MENU.y, SIM_MENU_REGION));
  await step('07-simulate', () => page.mouse.click(440, 77));
  await expect.poll(() => page.evaluate(() => globalThis.qucsWebSim.started), { timeout: 20_000 }).toBe(1);

  await step('08-stop', () => page.mouse.click(467, 520));        // "Stop" in the simulation dialog
  await expect.poll(() => page.evaluate(() => globalThis.qucsWebSim.cancelled), { timeout: 10_000 }).toBe(1);
  // The UI is still usable: the dialog can be closed.
  await step('09-exit-dialog', () => page.mouse.click(790, 520)); // "Exit"
  await expect(page.locator('#error')).toBeHidden();
});
