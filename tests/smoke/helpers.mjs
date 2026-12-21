// SPDX-License-Identifier: GPL-3.0-or-later
// Shared helpers for the Qucs-S Web smoke tests.
import { expect } from '@playwright/test';

// Playwright's Firefox driver dispatches pointer events with pointerType ""
// (a real Firefox sends "mouse"). Qt for WASM ignores pointers of unknown type,
// so without this no input reaches Qt (FEASIBILITY_REPORT E14). Test-only.
export const pointerTypeShim = () => {
  const desc = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerType');
  Object.defineProperty(PointerEvent.prototype, 'pointerType', {
    configurable: true,
    get() { return desc.get.call(this) || 'mouse'; },
  });
};

// Wait until the page stops changing: two consecutive identical screenshots.
// Qt paints into a canvas, so "visible" is not "ready": under load the main
// window may still be laying out when the shell shows it. The interval is one
// full Qt text-cursor blink cycle (QApplication::cursorFlashTime, 1000 ms), so
// a blinking caret in a focused line edit is caught in the same phase.
export async function waitForQtIdle(page, { interval = 1_000, timeout = 30_000 } = {}) {
  const deadline = Date.now() + timeout;
  let previous = await page.screenshot();
  while (Date.now() < deadline) {
    await page.waitForTimeout(interval);
    const current = await page.screenshot();
    if (current.equals(previous)) return;
    previous = current;
  }
  throw new Error(`Qt UI did not settle within ${timeout} ms`);
}

// Load the app and wait until Qt is running and settled. Then click once on
// the status bar (a neutral spot) so Qt activates its window: right after
// start-up the first click is sometimes consumed by window activation.
export async function openApp(page, query = '') {
  await page.goto(`/qucs-s.html${query}`);
  await expect(page.locator('#screen')).toBeVisible({ timeout: 150_000 });
  await waitForQtIdle(page);
  await page.mouse.click(900, 682);
  await waitForQtIdle(page);
}

// Perform an action, wait for the UI to settle, attach a screenshot.
export function stepper(page, testInfo) {
  return async (name, action) => {
    await action();
    await waitForQtIdle(page);
    const file = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path: file });
    await testInfo.attach(name, { path: file, contentType: 'image/png' });
    await expect(page.locator('#error')).toBeHidden();
  };
}

// Click at (x, y) until the given screen region changes (e.g. a menu or a
// dialog appears). Right after start-up or a reload, Qt may drop the first
// click while it finishes activating its window. Throws if the region never
// changes, so a missed interaction cannot pass silently.
export async function clickUntilChanged(page, x, y, region, { attempts = 3, dbl = false } = {}) {
  const before = await page.screenshot({ clip: region });
  for (let i = 0; i < attempts; i++) {
    if (dbl) await page.mouse.dblclick(x, y); else await page.mouse.click(x, y);
    await waitForQtIdle(page);
    if (!(await page.screenshot({ clip: region })).equals(before)) return;
  }
  throw new Error(`click at (${x}, ${y}) had no visible effect after ${attempts} attempts`);
}

// Screen coordinates of upstream Qucs-S UI elements at 1280x720, with the
// shell's 40 px header. Upstream UI changes move them: the bump rehearsal to
// the "current" branch (docs/UPSTREAM_SYNC.md) added a toolbar icon that
// shifted the tools to its right by about 40 px. Recalibrate here after an
// upstream bump.
export const UI = {
  toolbarY: 84,
  undo: 440, redo: 474, zoomIn: 621, wire: 934,          // toolbar x, Qucs-S 26.1.1
  menu: { file: 23, tools: 346, simulation: 422, view: 498, browser: 565, help: 629 },   // menu bar x (y = 51)
  // File menu items (y; any x inside the menu, e.g. 60). Qucs-S Web inserts
  // "Open from browser storage..." and "Save to computer..." (localfiles).
  // Tools menu items (y; x inside the menu, e.g. 400).
  toolsItem: {
    textEditor: 77, filterSynthesis: 104, activeFilter: 131, lineCalculation: 158, matching: 185,
    attenuator: 212, powerCombining: 239, converter: 266, rfLayout: 293, sparViewer: 320, rxcalc: 347,
  },
  // View menu items (y; x inside the menu, e.g. UI.menu.view + 60).
  viewItem: { octaveWindow: 297 },
  // Octave dock (bottom dock area): its command input line.
  octave: { inputX: 800, inputY: 647 },
  fileItem: { open: 158, openStored: 185, save: 268, saveAll: 295, saveAs: 322, saveToComputer: 349 },
};
