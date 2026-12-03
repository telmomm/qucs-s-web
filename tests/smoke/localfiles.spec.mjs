// SPDX-License-Identifier: GPL-3.0-or-later
// File > Open / Save / Save to computer with the user's own files
// (adapters/filesystem/qucsweb_localfiles.cpp, web/runtime/qucs-web-files.js).
//
// - "fallback": a browser without the File System Access API (Firefox,
//   Safari): Open uses <input type=file>, Save to computer downloads.
// - "linked": Chromium's API, replaced by an in-page fake so the test can see
//   what is written to "the computer" (a real picker cannot be automated).
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const PROJECTS = path.join(here, '../projects/upstream-examples');
const WS = '/home/web_user/QucsWorkspace';
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 400 };
const NAME = 'AC_Passive_analysis.sch';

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

// In-page stand-in for Chromium's File System Access API: the "computer" is
// window.__disk (name -> text); writes are recorded there.
function fakeFileSystemAccess(files) {
  window.__disk = { ...files };
  window.__writes = [];
  const handle = (name) => ({
    kind: 'file',
    name,
    async getFile() { return new File([window.__disk[name] ?? ''], name); },
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
    async createWritable() {
      const chunks = [];
      return {
        async write(d) { chunks.push(typeof d === 'string' ? d : new TextDecoder().decode(d)); },
        async close() { window.__disk[name] = chunks.join(''); window.__writes.push(name); },
      };
    },
  });
  window.showOpenFilePicker = async () => Object.keys(files).map(handle);
  window.showSaveFilePicker = async ({ suggestedName }) => handle(`saved-${suggestedName}`);
}

async function start(page, testInfo) {
  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  await openApp(page);
  const fileMenu = () => clickUntilChanged(page, UI.menu.file, 51, FILE_MENU_REGION);
  return { step, fileMenu };
}

test('File menu has the local-file actions', async ({ page }, testInfo) => {
  const { step, fileMenu } = await start(page, testInfo);
  await step('01-file-menu', fileMenu);
});

test('open from the computer and download (no File System Access API)', async ({ page, browserName }, testInfo) => {
  await page.addInitScript(() => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; });
  const { step, fileMenu } = await start(page, testInfo);
  const original = readFileSync(path.join(PROJECTS, NAME), 'utf8');

  await step('01-file-menu', fileMenu);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(60, UI.fileItem.open)]);
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles(path.join(PROJECTS, NAME));
  await step('02-opened', async () => {});
  await expect.poll(() => readStored(page, `${WS}/${NAME}`), { timeout: 20_000 }).toBe(original);

  // Save to computer: a download of the current document.
  await step('03-file-menu', fileMenu);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.mouse.click(60, UI.fileItem.saveToComputer),
  ]);
  expect(download.suggestedFilename()).toBe(NAME);
  const saved = readFileSync(await download.path(), 'utf8');
  expect(saved).toContain('<Qucs Schematic');
  await step('04-downloaded', async () => {});
});

test('open, save back and save to computer (File System Access API)', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'Chromium-only API');
  const original = readFileSync(path.join(PROJECTS, NAME), 'utf8');
  await page.addInitScript(fakeFileSystemAccess, { [NAME]: original });
  const { step, fileMenu } = await start(page, testInfo);

  await step('01-file-menu', fileMenu);
  await step('02-opened', () => page.mouse.click(60, UI.fileItem.open));
  await expect.poll(() => readStored(page, `${WS}/${NAME}`), { timeout: 20_000 }).toBe(original);

  // File > Save writes the browser copy back to the picked file.
  await step('03-file-menu', fileMenu);
  await step('04-saved', () => page.mouse.click(60, UI.fileItem.save));
  await expect.poll(() => page.evaluate(() => window.__writes), { timeout: 20_000 }).toContain(NAME);
  const stored = await readStored(page, `${WS}/${NAME}`);
  expect(await page.evaluate((n) => window.__disk[n], NAME)).toBe(stored);

  // Save to computer: a save dialog; the new file is written.
  await step('05-file-menu', fileMenu);
  await step('06-saved-to-computer', () => page.mouse.click(60, UI.fileItem.saveToComputer));
  await expect.poll(() => page.evaluate(() => window.__writes), { timeout: 20_000 }).toContain(`saved-${NAME}`);
});

// The same path with real FileSystemFileHandle objects (Chromium's own
// implementation: getFile, queryPermission, createWritable), taken from the
// origin private file system instead of a picker. Only the picker dialog and
// the OS file are left out: those need a person (docs/COMPATIBILITY.md,
// "Manual checks").
function opfsFileSystemAccess(files) {
  const root = navigator.storage.getDirectory();
  window.__ready = (async () => {
    const dir = await root;
    for (const [name, text] of Object.entries(files)) {
      const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await w.write(text);
      await w.close();
    }
  })();
  window.showOpenFilePicker = async () => {
    await window.__ready;
    const dir = await root;
    return Promise.all(Object.keys(files).map((n) => dir.getFileHandle(n)));
  };
  window.showSaveFilePicker = async ({ suggestedName }) =>
    (await root).getFileHandle(`saved-${suggestedName}`, { create: true });
}
const readOpfs = (page, name) => page.evaluate(async (n) => {
  try {
    return await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).text();
  } catch { return null; }
}, name);

test('open, save back and save to computer with real file handles (OPFS)', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'Chromium-only API');
  const original = readFileSync(path.join(PROJECTS, NAME), 'utf8');
  await page.addInitScript(opfsFileSystemAccess, { [NAME]: original });
  const { step, fileMenu } = await start(page, testInfo);

  await step('01-file-menu', fileMenu);
  await step('02-opened', () => page.mouse.click(60, UI.fileItem.open));
  await expect.poll(() => readStored(page, `${WS}/${NAME}`), { timeout: 20_000 }).toBe(original);

  // Place a resistor so that Save has something new to write back.
  await step('03-edited', async () => {
    await page.mouse.click(95, 235);
    await page.waitForTimeout(600);
    await page.mouse.click(1000, 600);
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
  });
  await step('04-file-menu', fileMenu);
  await step('05-saved', () => page.mouse.click(60, UI.fileItem.save));
  await expect.poll(() => readOpfs(page, NAME), { timeout: 20_000 }).not.toBe(original);
  expect(await readOpfs(page, NAME)).toBe(await readStored(page, `${WS}/${NAME}`));

  await step('06-file-menu', fileMenu);
  await step('07-saved-to-computer', () => page.mouse.click(60, UI.fileItem.saveToComputer));
  await expect.poll(() => readOpfs(page, `saved-${NAME}`), { timeout: 20_000 }).toBe(await readOpfs(page, NAME));
});
