// SPDX-License-Identifier: GPL-3.0-or-later
// Browser-specific behaviour around upstream Qucs-S:
//   - saving an untitled document asks only for its name
//     (adapters/filesystem/qucsweb_savename.cpp);
//   - Tools menu windows stay above the main window, and opening a tool that
//     is already open brings it to the front (adapters/tools/);
//   - browser-reserved shortcuts get a Ctrl+Alt alternative, or on a Mac
//     answer to the Control key (adapters/browser/qucsweb_shortcuts.cpp);
//   - Ctrl+C / Ctrl+V copy and paste a selection in the schematic.
import { test, expect } from '@playwright/test';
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

async function start(page, testInfo) {
  await page.addInitScript(pointerTypeShim);
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  const step = stepper(page, testInfo);
  await openApp(page);
  return { step, logs };
}

test('Save of an untitled schematic asks only for a name and saves into QucsWorkspace', async ({ page, browserName }, testInfo) => {
  test.fixme(browserName === 'firefox' && testInfo.project.name === 'firefox',
    'E15: Playwright\'s patched Firefox doubles typed characters and Enter does not close Qt dialogs. A stock Firefox passes: run the firefox-stock project (QUCS_WEB_FIREFOX).');
  const { step } = await start(page, testInfo);
  await step('00-focus', () => page.mouse.click(1000, 600));   // keyboard focus on the schematic
  const before = await page.screenshot();
  await step('01-save', () => page.keyboard.press('ControlOrMeta+S'));
  expect((await page.screenshot()).equals(before)).toBe(false);   // the name prompt
  await step('02-name', () => page.keyboard.type('browser_ux_test'));
  await step('03-saved', () => page.keyboard.press('Enter'));
  await expect.poll(() => readStored(page, `${WS}/browser_ux_test.sch`), { timeout: 10_000 })
    .toContain('<Qucs Schematic');
});

test('A tool window stays above the schematic, and reopening it raises it', async ({ page }, testInfo) => {
  const { step, logs } = await start(page, testInfo);
  await step('01-tools-menu', () => clickUntilChanged(page, UI.menu.tools, 51, { x: 300, y: 60, width: 460, height: 360 }));
  await step('02-filter', () => page.mouse.click(400, UI.toolsItem.filterSynthesis));
  await expect.poll(() => logs.some((l) => l.includes('tool filter opened')), { timeout: 20_000 }).toBe(true);
  // The tool opens at (200, 100) in Qt coordinates, below the 40 px header.
  const TOOL = { x: 230, y: 190, width: 300, height: 180 };   // below its title bar (active/inactive colour)
  const withTool = await page.screenshot({ clip: TOOL });
  // Click an empty spot of the schematic, outside the tool window: on the
  // desktop-like stacking the main window would now cover the tool.
  await step('03-click-schematic', () => page.mouse.click(1200, 600));
  await step('04-click-again', () => page.mouse.click(1150, 620));
  expect((await page.screenshot({ clip: TOOL })).equals(withTool)).toBe(true);
  await step('05-tools-menu', () => clickUntilChanged(page, UI.menu.tools, 51, { x: 300, y: 60, width: 460, height: 360 }));
  await step('06-filter-again', () => page.mouse.click(400, UI.toolsItem.filterSynthesis));
  await expect.poll(() => logs.some((l) => l.includes('tool filter raised')), { timeout: 10_000 }).toBe(true);
  expect(logs.filter((l) => l.includes('tool filter opened'))).toHaveLength(1);
});

const onMac = (page) => page.evaluate(() => /Mac/.test(navigator.platform));

test('Browser-reserved shortcuts get a Ctrl+Alt alternative (Ctrl+Alt+W draws a wire)', async ({ page }, testInfo) => {
  const { step, logs } = await start(page, testInfo);
  test.skip(await onMac(page), 'on a Mac the Control key is used instead');
  const line = logs.find((l) => l.includes('browser-safe shortcuts'));
  expect(line).toBeTruthy();
  expect(line).toMatch(/W → .*Alt.*W/);
  const wireButton = { x: UI.wire - 15, y: UI.toolbarY - 15, width: 30, height: 30 };
  await step('00-focus', () => page.mouse.click(1000, 600));
  const before = await page.screenshot({ clip: wireButton });
  await step('01-ctrl-alt-w', () => page.keyboard.press('Control+Alt+KeyW'));
  expect((await page.screenshot({ clip: wireButton })).equals(before)).toBe(false);   // wire mode on
  await step('02-escape', () => page.keyboard.press('Escape'));
});

test('On a Mac, Control+W draws a wire (the browser keeps Cmd+W and Cmd+Option+W)', async ({ page }, testInfo) => {
  const { step, logs } = await start(page, testInfo);
  test.skip(!(await onMac(page)), 'macOS only');
  expect(logs.some((l) => l.includes('browser-safe shortcuts: the Control key'))).toBe(true);
  const wireButton = { x: UI.wire - 15, y: UI.toolbarY - 15, width: 30, height: 30 };
  await step('00-focus', () => page.mouse.click(1000, 600));
  const before = await page.screenshot({ clip: wireButton });
  // Playwright's "Control" is the physical Control key, also on a Mac.
  await step('01-control-w', () => page.keyboard.press('Control+KeyW'));
  expect((await page.screenshot({ clip: wireButton })).equals(before)).toBe(false);   // wire mode on
  await step('02-escape', () => page.keyboard.press('Escape'));
});

test.describe('clipboard', () => {
  // Chromium uses Qt's own paste path (window.chrome); Firefox and
  // Playwright's headless Chromium shell (no window.chrome) use the bridge in
  // web/runtime/qucs-web-keys.js.
  test('Ctrl+C / Ctrl+V copy and paste a selection in the schematic', async ({ page, browserName }, testInfo) => {
    test.skip(browserName === 'webkit', 'not tested in WebKit');
    // Playwright's Chromium only: real Edge would read (and the test would
    // overwrite) the computer's own clipboard.
    const ownClipboard = testInfo.project.name === 'chromium';
    if (ownClipboard) await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const { step } = await start(page, testInfo);
    // A resistor from the components dock (as in editor.spec.mjs).
    await step('01-pick-resistor', () => page.mouse.click(95, 235));
    await step('02-place', async () => { await page.mouse.click(600, 390); await page.keyboard.press('Escape'); });
    await step('03-select-all', () => page.keyboard.press('ControlOrMeta+A'));
    await step('04-copy', () => page.keyboard.press('ControlOrMeta+C'));
    if (ownClipboard) {   // reading the clipboard needs Chromium's permissions
      const clip = await page.evaluate(() => navigator.clipboard.readText().catch((e) => `ERR ${e}`));
      await testInfo.attach('clipboard.txt', { body: clip, contentType: 'text/plain' });
      expect(clip).toContain('<Qucs Schematic');
    }
    const COPY = { x: 840, y: 470, width: 160, height: 90 };   // where the copy is placed
    const before = await page.screenshot({ clip: COPY });
    await step('05-paste', () => page.keyboard.press('ControlOrMeta+V'));
    await page.mouse.move(900, 500);
    await step('06-place', () => page.mouse.click(900, 500));
    await waitForQtIdle(page);
    expect((await page.screenshot({ clip: COPY })).equals(before), 'a copy of R1 was placed').toBe(false);
  });
});

test('Help > Qucs-S Web Manual opens the documentation in a new tab', async ({ page, context }, testInfo) => {
  const { step } = await start(page, testInfo);
  await step('01-help-menu', () => clickUntilChanged(page, UI.menu.help, 51, { x: 600, y: 60, width: 400, height: 120 }));
  // The first entry of the Help menu.
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.mouse.click(UI.menu.help + 60, 77),
  ]);
  expect(tab.url()).toMatch(/^https:\/\/qucs-s-web\.readthedocs\.io\/en\/latest\/?/);
  await tab.close();
});
