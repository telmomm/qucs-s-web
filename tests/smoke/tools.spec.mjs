// SPDX-License-Identifier: GPL-3.0-or-later
// Tools menu (adapters/tools/): the desktop companion programs run
// in-process. Each entry must open its window (the launcher logs
// "Qucs-S Web: tool <id> opened"); RF Layout is disabled with an
// explanation. Functional checks: filter synthesis puts a schematic on the
// clipboard that pastes into Qucs-S (Edit > Paste and Ctrl+V); the line
// calculator computes; the data files converter (qucsconv_rf from
// qucsator-wasm) turns a SPICE model into a Qucs library.
import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper, waitForQtIdle } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const WS = '/home/web_user/QucsWorkspace';
// A file in browser storage (IDBFS), or null. Never creates the database.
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

const TOOLS_MENU_REGION = { x: 300, y: 60, width: 460, height: 360 };
const SCHEMATIC = { x: 340, y: 140, width: 900, height: 500 };

async function start(page, testInfo) {
  await page.addInitScript(pointerTypeShim);
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  const step = stepper(page, testInfo);
  await openApp(page);
  const toolsMenu = () => clickUntilChanged(page, UI.menu.tools, 51, TOOLS_MENU_REGION);
  const opened = (id) => expect.poll(() => logs.some((l) => l.includes(`tool ${id} opened`)),
    { timeout: 20_000 }).toBe(true);
  return { step, toolsMenu, opened, logs };
}

test('Tools menu: unavailable entries are disabled with an explanation', async ({ page }, testInfo) => {
  const { step, toolsMenu } = await start(page, testInfo);
  await step('01-tools-menu', toolsMenu);
});

const TOOLS = [
  ['filter', 'filterSynthesis'],
  ['activefilter', 'activeFilter'],
  ['transcalc', 'lineCalculation'],
  ['attenuator', 'attenuator'],
  ['powercombining', 'powerCombining'],
  ['sparviewer', 'sparViewer'],
  ['rxcalc', 'rxcalc'],
];

for (const [id, item] of TOOLS) {
  test(`Tools menu opens ${id}`, async ({ page }, testInfo) => {
    const { step, toolsMenu, opened, logs } = await start(page, testInfo);
    await step('01-tools-menu', toolsMenu);
    await step('02-opened', () => page.mouse.click(400, UI.toolsItem[item]));
    await opened(id);
    expect(logs.filter((l) => /tool .* called exit|Failed to execute "|Cannot start|not found!/.test(l))).toEqual([]);
    await expect(page.locator('#error')).toBeHidden();
  });
}

test('Matching circuit and text editor open (in-process upstream)', async ({ page }, testInfo) => {
  const { step, toolsMenu } = await start(page, testInfo);
  await step('01-tools-menu', toolsMenu);
  await step('02-matching', () => clickUntilChanged(page, 400, UI.toolsItem.matching, SCHEMATIC));
  await page.keyboard.press('Escape');
  await waitForQtIdle(page);
  await step('03-tools-menu', toolsMenu);
  await step('04-editor', () => clickUntilChanged(page, 400, UI.toolsItem.textEditor, SCHEMATIC));
});

test.describe('functional', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  for (const how of ['Edit > Paste', 'Ctrl+V']) test(`filter synthesis: calculate, close, paste the filter into the schematic (${how})`, async ({ page, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only in Playwright');
    // Ctrl/Cmd+V: Playwright's headless Chromium shell has no window.chrome,
    // so Qt takes the Firefox path, where the paste event reaches Qt through
    // web/runtime/qucs-web-keys.js and adapters/browser/qucsweb_shortcuts.cpp.
    const { step, toolsMenu, opened, logs } = await start(page, testInfo);
    await step('01-tools-menu', toolsMenu);
    await step('02-filter', () => page.mouse.click(400, UI.toolsItem.filterSynthesis));
    await opened('filter');
    // "Calculate and put into Clipboard"; "Result:" then reports success.
    await step('03-calculated', () => clickUntilChanged(page, 712, 492, { x: 500, y: 505, width: 420, height: 25 }));
    const clip = await page.evaluate(() => navigator.clipboard.readText().catch((e) => `ERR ${e}`));
    await testInfo.attach('clipboard.txt', { body: clip, contentType: 'text/plain' });
    expect(clip).toContain('<Qucs Schematic');
    // Close the tool with its title-bar button: the "process" ends.
    await step('04-closed', () => page.mouse.click(1215, 87));
    await expect.poll(() => logs.some((l) => l.includes('tool filter closed')), { timeout: 10_000 }).toBe(true);
    // Paste into the (empty) schematic and place it.
    const before = await page.screenshot({ clip: SCHEMATIC });
    // The pasted circuit follows the mouse until a click places it.
    if (how === 'Ctrl+V') {
      // The keyboard shortcut goes to the schematic view, which has the
      // focus again once the tool's window is closed.
      await step('05-paste-shortcut', () => page.keyboard.press('ControlOrMeta+V'));
    } else {
      await step('05-edit-menu', () => clickUntilChanged(page, 66, 51, { x: 0, y: 60, width: 500, height: 400 }));
      await page.mouse.click(96, 187);
    }
    await step('06-paste', async () => {
      await waitForQtIdle(page);
      await page.mouse.move(650, 330, { steps: 5 });
      await page.mouse.move(700, 350, { steps: 5 });
      await page.mouse.click(700, 350);
    });
    expect((await page.screenshot({ clip: SCHEMATIC })).equals(before)).toBe(false);
  });

  test('line calculation: Analyze computes the results', async ({ page }, testInfo) => {
    const { step, toolsMenu, opened } = await start(page, testInfo);
    await step('01-tools-menu', toolsMenu);
    await step('02-transcalc', () => page.mouse.click(400, UI.toolsItem.lineCalculation));
    await opened('transcalc');
    // Results box ("ErEff:", losses, skin depth) fills in.
    await step('03-analyzed', () => clickUntilChanged(page, 631, 275, { x: 586, y: 455, width: 198, height: 95 }));
  });

  test('data files converter: SPICE model -> Qucs library (qucsconv_rf in qucsator-wasm)', async ({ page, request, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'typing the file names needs Chromium (E15)');
    test.skip(!(await request.get('/qucsator-wasm/qucsconv.wasm')).ok(), 'the converter is not part of this build');
    await page.addInitScript(() => { delete window.showOpenFilePicker; });
    const { step, toolsMenu } = await start(page, testInfo);
    // Upload a SPICE model into QucsWorkspace (Browser > Upload).
    const cir = testInfo.outputPath('diodes.cir');
    writeFileSync(cir, '* diodes\n.model D1N4148 D(IS=2.52n RS=0.568 N=1.752 CJO=4p M=0.4 TT=20n BV=100)\n.end\n');
    await step('01-browser-menu', () => clickUntilChanged(page, UI.menu.browser, 51, { x: 540, y: 60, width: 340, height: 140 }));
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
    await chooser.setFiles(cir);
    await step('02-uploaded', async () => {});
    // Tools > Data files converter: input, output (in the work directory),
    // library name; the formats default to SPICE netlist -> Qucs library.
    await step('03-tools-menu', toolsMenu);
    await step('04-converter', () => clickUntilChanged(page, 400, UI.toolsItem.converter, SCHEMATIC));
    await step('05-filled', async () => {
      await page.mouse.click(651, 167);
      await page.keyboard.type(`${WS}/diodes.cir`);
      await page.mouse.click(651, 233);
      await page.keyboard.type('diodes.lib');
      await page.mouse.click(651, 332);
      await page.keyboard.type('diodes');
    });
    await step('06-converted', () => clickUntilChanged(page, 617, 520, { x: 444, y: 398, width: 372, height: 90 }));
    const lib = await expect.poll(() => readStored(page, `${WS}/diodes.lib`), { timeout: 30_000 }).not.toBeNull()
      .then(() => readStored(page, `${WS}/diodes.lib`));
    await testInfo.attach('diodes.lib', { body: lib, contentType: 'text/plain' });
    expect(lib).toContain('<Qucs Library');
    expect(lib).toContain('<Component 1N4148>');
    expect(lib).toMatch(/<Diode D1N4148_ .*"2\.52n"/);
  });
});

test.describe('S-parameter viewer', () => {
  // Its layout asks for about 1440 px: the launcher fits the window, title
  // bar and close button included, into this 1280 px page.
  test('fits the page, closes without crashing and opens again (the window is kept)', async ({ page }, testInfo) => {
    // Deleting the viewer crashed WebAssembly ("function signature mismatch")
    // and left Qucs-S frozen; adapters/tools keeps its window instead.
    const { step, toolsMenu, logs } = await start(page, testInfo);
    page.on('pageerror', (e) => logs.push(`PAGEERROR ${e}`));
    const count = (s) => logs.filter((l) => l.includes(s)).length;
    for (const round of [1, 2]) {
      await step(`0${round}-tools-menu`, toolsMenu);
      await step(`0${round}-opened`, () => page.mouse.click(400, UI.toolsItem.sparViewer));
      await expect.poll(() => count('tool sparviewer opened'), { timeout: 20_000 }).toBe(round);
      await waitForQtIdle(page);
      await step(`0${round}-closed`, () => page.mouse.click(1265, 53));   // title-bar close
      await expect.poll(() => count('tool sparviewer closed'), { timeout: 10_000 }).toBe(round);
    }
    expect(count('tool sparviewer opened again')).toBe(1);
    await step('03-still-responsive', toolsMenu);
    expect(logs.filter((l) => l.startsWith('PAGEERROR'))).toEqual([]);
  });
});
