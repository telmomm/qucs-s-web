// SPDX-License-Identifier: GPL-3.0-or-later
// Milestone M3 path: create a schematic, save it with File > Save as (which
// asks only for a name, adapters/filesystem/qucsweb_savename.cpp, and saves
// into QucsWorkspace), close the tab, open the app in
// a new tab, and find the file again in IndexedDB and in the Open dialog. Persistence comes from the
// IDBFS mount of the home directory (adapters/browser/qucsweb_startup.cpp).
//
// Coordinates: 1280x720 viewport, shell header 40 px, footer 26 px.
import { test, expect } from '@playwright/test';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const HOME_DB = '/home/web_user';      // IDBFS database name = mount point
const FILE = `${HOME_DB}/QucsWorkspace/rc_test.sch`;

// Returns the stored file as text, or null if missing. Must never create the
// database or keep a connection open: either would block the IDBFS schema
// upgrade (version 21) and break the app's own persistence.
const readStoredFile = (page, path) => page.evaluate(([db, key]) => new Promise((resolve) => {
  const req = indexedDB.open(db);
  req.onupgradeneeded = () => req.transaction.abort();   // database does not exist yet
  req.onerror = () => resolve(null);
  req.onsuccess = () => {
    const d = req.result;
    const done = (v) => { d.close(); resolve(v); };
    if (!d.objectStoreNames.contains('FILE_DATA')) return done(null);
    const get = d.transaction('FILE_DATA').objectStore('FILE_DATA').get(key);
    get.onsuccess = () => done(get.result?.contents ? new TextDecoder().decode(get.result.contents) : null);
    get.onerror = () => done(null);
  };
}), [HOME_DB, path]);

test('schematic saved in the browser survives closing the tab and reopens', async ({ context, page: firstPage, browserName }, testInfo) => {
  test.fixme(browserName === 'firefox' && testInfo.project.name === 'firefox',
    'E15: Playwright\'s patched Firefox delivers every typed character to Qt twice ("rc" becomes "rrcc"). A stock Firefox does not: run the firefox-stock project (QUCS_WEB_FIREFOX).');
  await context.addInitScript(pointerTypeShim);
  let page = firstPage;
  let act = stepper(page, testInfo);

  await openApp(page);
  expect(await readStoredFile(page, FILE)).toBeNull();

  await act('01-place-resistor', async () => {
    await page.mouse.click(95, 235);
    await page.waitForTimeout(600);
    await page.mouse.click(600, 390);
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
  });
  await act('02-file-menu', () => clickUntilChanged(page, 23, 51, { x: 0, y: 60, width: 450, height: 120 }));
  await act('03-save-name-prompt', () => clickUntilChanged(page, 72, UI.fileItem.saveAs, { x: 300, y: 90, width: 660, height: 450 }));
  await act('04-save', async () => {
    await page.keyboard.type('rc_test');         // replaces the proposed "untitled" 
    await page.keyboard.press('Enter');
  });

  const saved = await readStoredFile(page, FILE);
  expect(saved, 'schematic persisted to IndexedDB').not.toBeNull();
  expect(saved).toContain('<Qucs Schematic');
  expect(saved).toMatch(/<R R1 /);

  // Close the tab and open the app again in a new one (same browser profile,
  // so same IndexedDB). This is the user-visible scenario of milestone M3.
  await page.close();
  page = await context.newPage();
  act = stepper(page, testInfo);
  await openApp(page);
  expect(await readStoredFile(page, FILE), 'still stored in a new tab').toBe(saved);

  // Reopen through Qucs-S's Open dialog: the file must be listed and load.
  const FILE_MENU = { x: 0, y: 60, width: 450, height: 120 };   // first menu items
  const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
  const TAB_BAR = { x: 330, y: 100, width: 300, height: 30 };
  await act('05-file-menu', () => clickUntilChanged(page, 23, 51, FILE_MENU));
  await act('06-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
  const beforeOpen = await page.screenshot({ clip: TAB_BAR });
  // The dialog starts in QucsWorkspace: type the name and open it.
  await act('07-reopened', async () => {
    await page.mouse.click(640, 480);            // "File name" field
    await page.keyboard.type('rc_test.sch');
    await page.keyboard.press('Enter');
  });
  const tabArea = await page.screenshot({ clip: TAB_BAR });
  expect(tabArea.equals(beforeOpen), 'a document tab changed after opening rc_test.sch').toBe(false);
  await expect(page.locator('#error')).toBeHidden();
});
