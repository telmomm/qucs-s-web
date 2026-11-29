// SPDX-License-Identifier: GPL-3.0-or-later
// Tools menu (adapters/tools/): the desktop companion programs run
// in-process. Each entry must open its window (the launcher logs
// "Qucs-S Web: tool <id> opened"); RF Layout and the data converter are
// disabled with an explanation. Functional checks: filter synthesis puts a
// schematic on the clipboard that pastes into Qucs-S; the line calculator
// computes.
import { test, expect } from '@playwright/test';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper, waitForQtIdle } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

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
});
