// SPDX-License-Identifier: GPL-3.0-or-later
// "Browser" menu (adapters/filesystem/qucsweb_filesmenu.cpp): file transfer
// between the user's computer and the persistent virtual file system.
//   1. Upload a real upstream example: it lands in ~/QucsWorkspace byte-identical.
//   2. Download it again: the downloaded file is byte-identical (lossless round trip).
//   3. Download QucsWorkspace as .zip: `unzip -t` validates the archive and
//      the extracted schematic is byte-identical.
//
// Coordinates: 1280x720 viewport, shell header 40 px. "Browser" sits between
// "View" and "Help" in the menu bar.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(here, '../projects/upstream-examples/AC_Passive_analysis.sch');
const FIXTURE_NAME = path.basename(FIXTURE);
const STORED = `/home/web_user/QucsWorkspace/${FIXTURE_NAME}`;

const BROWSER_MENU = { x: 565, y: 51 };
const MENU_REGION = { x: 540, y: 60, width: 340, height: 140 };
const ITEM = { upload: 77, downloadFile: 104, downloadZip: 131 };   // y of each entry
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };

// Read a stored file from the IDBFS database as base64 (never creates the DB
// or keeps it open, see persistence.spec.mjs).
const readStoredBase64 = (page, key) => page.evaluate(([db, k]) => new Promise((resolve) => {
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
      if (!c) return done(null);
      // IDBFS stores an Int8Array: reinterpret as unsigned bytes for btoa.
      const bytes = new Uint8Array(c.buffer, c.byteOffset, c.byteLength);
      let s = '';
      for (const b of bytes) s += String.fromCharCode(b);
      done(btoa(s));
    };
    get.onerror = () => done(null);
  };
}), ['/home/web_user', key]);

test('upload, download and zip round trip through the Browser menu', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  // Qt uses the File System Access API (window.showOpenFilePicker) when the
  // browser has it (Chromium). Playwright cannot drive that native picker, so
  // hide it: Qt then falls back to <input type=file>, the path Firefox and
  // Safari always use, which Playwright intercepts as a 'filechooser' event.
  // The Chromium picker itself needs a manual check (docs/COMPATIBILITY.md).
  await page.addInitScript(() => { delete window.showOpenFilePicker; });
  const step = stepper(page, testInfo);
  const fixture = readFileSync(FIXTURE);
  const openMenu = () => clickUntilChanged(page, BROWSER_MENU.x, BROWSER_MENU.y, MENU_REGION);

  await openApp(page);

  // 1. Upload from computer -> ~/QucsWorkspace
  await step('01-browser-menu', openMenu);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.mouse.click(600, ITEM.upload),
  ]);
  await chooser.setFiles(FIXTURE);
  await step('02-uploaded', async () => {});
  await expect.poll(() => readStoredBase64(page, STORED), { timeout: 10_000 })
    .toBe(fixture.toString('base64'));

  // 2. Download file to computer: Qt's file dialog opens in QucsWorkspace.
  await step('03-browser-menu', openMenu);
  await step('04-download-dialog', () => clickUntilChanged(page, 600, ITEM.downloadFile, DIALOG));
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.mouse.dblclick(520, 216),   // second row: the seeded "examples" folder is listed first
  ]);
  expect(download.suggestedFilename()).toBe(FIXTURE_NAME);
  const downloaded = readFileSync(await download.path());
  expect(downloaded.equals(fixture), 'downloaded file is byte-identical to the uploaded one').toBe(true);

  // 3. Download QucsWorkspace as .zip: click "Choose" in the directory dialog
  //    (not Enter: keyboard input is unreliable under Playwright Firefox, E15).
  await step('05-browser-menu', openMenu);
  await step('06-zip-dialog', () => clickUntilChanged(page, 600, ITEM.downloadZip, DIALOG));
  const [zipDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.mouse.click(904, 480),      // "Choose"
  ]);
  expect(zipDownload.suggestedFilename()).toBe('QucsWorkspace.zip');
  const zipPath = await zipDownload.path();
  const listing = execFileSync('unzip', ['-t', zipPath], { encoding: 'utf8' });
  expect(listing).toContain('No errors detected');
  const outDir = mkdtempSync(path.join(tmpdir(), 'qucs-s-web-zip-'));
  execFileSync('unzip', ['-q', zipPath, '-d', outDir]);
  const extracted = readFileSync(path.join(outDir, 'QucsWorkspace', FIXTURE_NAME));
  expect(extracted.equals(fixture), 'zip entry is byte-identical').toBe(true);

  await expect(page.locator('#error')).toBeHidden();
});

// Builds a deflate-compressed project .zip like real tools do, plus entries
// that must be rejected: path traversal, absolute path and macOS metadata.
function makeProjectZip(dir) {
  const zipPath = path.join(dir, 'Demo_prj.zip');
  const script = [
    'import sys, zipfile',
    'out, sch = sys.argv[1], sys.argv[2]',
    'with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:',
    '    z.writestr("Demo_prj/", "")',
    '    z.write(sch, "Demo_prj/AC_Passive_analysis.sch")',
    '    z.writestr("Demo_prj/notes.txt", "hello \\u00e9\\n" * 200)',
    '    z.writestr("../evil.txt", "must not be written")',
    '    z.writestr("/abs.txt", "must not be written")',
    '    z.writestr("__MACOSX/Demo_prj/._AC_Passive_analysis.sch", "junk")',
  ].join('\n');
  execFileSync('python3', ['-I', '-c', script, zipPath, FIXTURE]);
  return zipPath;
}

test('uploading a project .zip extracts it safely into QucsWorkspace', async ({ page }, testInfo) => {
  await page.addInitScript(pointerTypeShim);
  await page.addInitScript(() => { delete window.showOpenFilePicker; });   // see above
  const step = stepper(page, testInfo);
  const fixture = readFileSync(FIXTURE);
  const zipPath = makeProjectZip(mkdtempSync(path.join(tmpdir(), 'qucs-s-web-upzip-')));

  await openApp(page);
  await step('01-browser-menu', () => clickUntilChanged(page, BROWSER_MENU.x, BROWSER_MENU.y, MENU_REGION));
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.mouse.click(600, ITEM.upload),
  ]);
  await chooser.setFiles(zipPath);
  await step('02-extracted', async () => {});

  const ws = '/home/web_user/QucsWorkspace';
  await expect.poll(() => readStoredBase64(page, `${ws}/Demo_prj/AC_Passive_analysis.sch`), { timeout: 10_000 })
    .toBe(fixture.toString('base64'));
  const notes = Buffer.from(await readStoredBase64(page, `${ws}/Demo_prj/notes.txt`), 'base64').toString('utf8');
  expect(notes).toBe('hello \u00e9\n'.repeat(200));
  for (const bad of ['/home/web_user/evil.txt', `${ws}/evil.txt`, `${ws}/abs.txt`, '/abs.txt',
                     `${ws}/__MACOSX/Demo_prj/._AC_Passive_analysis.sch`]) {
    expect(await readStoredBase64(page, bad), `${bad} must not exist`).toBeNull();
  }
  await expect(page.locator('#error')).toBeHidden();
});
