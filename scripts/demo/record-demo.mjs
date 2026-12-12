#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Records the demo of Qucs-S Web used in the README and in announcements
// (docs/DISSEMINATION.md, phase 0): the landing page, Launch, File >
// Examples, Simulate, and the diagrams updating. Re-run it after a release
// so the demo shows the current version.
//
//   node scripts/demo/record-demo.mjs [--url URL] [--build DIR] [--out DIR]
//
//   --url    a running site, e.g. https://telmomm.github.io/qucs-s-web
//            (default: serve --build locally with web/deployment/devserver.py)
//   --build  build directory to serve (default build/wasm-docker)
//   --out    output directory (default build/demo)
//
// Output: demo.mp4 (1280x720, H.264, for social media) and demo.gif
// (800 px, 8 fps, about 3 MB, for the README). Needs ffmpeg, and Playwright
// from tests/smoke (npm ci there, then npx playwright install
// chromium-headless-shell ffmpeg).
// QUCS_WEB_DEMO_CHANNEL=msedge or chrome uses an installed browser instead,
// but their headless mode records only part of the page. The app is driven by screen coordinates of
// Qucs-S 26.1.1 at 1280x720, as in tests/smoke/helpers.mjs.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(root, 'tests/smoke/package.json'));
const { chromium } = require('@playwright/test');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const outDir = path.resolve(arg('out', path.join(root, 'build/demo')));
const buildDir = path.resolve(arg('build', path.join(root, 'build/wasm-docker')));
let base = arg('url', '');
const EXAMPLE = 'templates_ngspice/AC_Passive_analysis.sch';
const W = 1280;
const H = 720;

// Screen coordinates (Qucs-S 26.1.1 at 1280x720 with the shell header).
const AT = {
  launch: [247, 461],          // landing page button
  statusBar: [900, 682],       // neutral click that activates the Qt window
  fileMenu: [23, 51],
  examples: [80, 459],         // File > Examples
  fileName: [640, 480],        // "File name" field of the examples dialog
  simMenu: [422, 51],
  simulate: [440, 77],         // Simulation > Simulate
  consoleExit: [791, 520],     // "Exit" of the simulation console
  rest: [1000, 400],
};

let server;
if (!base) {
  const port = 8124;
  server = spawn('python3', [path.join(root, 'web/deployment/devserver.py'), '--dir', buildDir, '--port', String(port)],
    { stdio: 'ignore' });
  base = `http://localhost:${port}`;
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${base}/qucs-s.html`)).ok) break; } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 200));
  }
}
base = base.replace(/\/+$/, '');

// A visible mouse pointer and captions, drawn above the page (Playwright's
// video has no cursor). Both ignore the pointer, so Qt gets every event.
const overlay = () => {
  const add = () => {
    if (document.getElementById('demo-cursor')) return;
    const css = document.createElement('style');
    css.textContent = `
      #demo-cursor { position: fixed; left: 0; top: 0; width: 22px; height: 22px; z-index: 2147483647;
        pointer-events: none; transform: translate(-100px, -100px); }
      #demo-ripple { position: fixed; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%;
        border: 3px solid #FF7900; z-index: 2147483646; pointer-events: none; opacity: 0; }
      #demo-ripple.on { animation: demo-ripple .45s ease-out; }
      @keyframes demo-ripple { from { opacity: 1; transform: scale(.4); } to { opacity: 0; transform: scale(1.4); } }
      #demo-caption { position: fixed; left: 50%; bottom: 56px; transform: translateX(-50%); z-index: 2147483645;
        pointer-events: none; background: rgba(37, 43, 49, .92); color: #fff; border-left: 6px solid #FF7900;
        font: 600 24px/1.3 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; padding: 12px 22px;
        border-radius: 8px; white-space: nowrap; opacity: 0; transition: opacity .3s; }
      #demo-caption.on { opacity: 1; }`;
    document.head.appendChild(css);
    const cursor = document.createElement('div');
    cursor.id = 'demo-cursor';
    cursor.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 1 L2 18 L6.5 13.8 L9.6 20.5 L12.6 19.2 L9.6 12.6 L15.5 12.6 Z" fill="#252B31" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    const ripple = document.createElement('div');
    ripple.id = 'demo-ripple';
    const caption = document.createElement('div');
    caption.id = 'demo-caption';
    document.body.append(ripple, caption, cursor);
    const move = (e) => { cursor.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 1}px)`; };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerdown', (e) => {
      move(e);
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      ripple.classList.remove('on');
      void ripple.offsetWidth;
      ripple.classList.add('on');
    }, true);
    window.__demoCaption = (text) => {
      caption.textContent = text || '';
      caption.classList.toggle('on', Boolean(text));
    };
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
};

const videoDir = path.join(outDir, 'raw');
rmSync(videoDir, { recursive: true, force: true });
mkdirSync(videoDir, { recursive: true });

const browser = await chromium.launch(process.env.QUCS_WEB_DEMO_CHANNEL ? { channel: process.env.QUCS_WEB_DEMO_CHANNEL } : {});
const context = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: videoDir, size: { width: W, height: H } },
});
await context.addInitScript(overlay);
// The recording is not a visit: keep it out of the usage counter (ADR-0017).
await context.route(/gc\.zgo\.at|goatcounter\.com/, (route) => route.abort());
const page = await context.newPage();
const t0 = Date.now();
const now = () => (Date.now() - t0) / 1000;
const keep = [];   // [start, end] seconds of the raw video kept in the demo
let from = 0;

const pause = (ms) => page.waitForTimeout(ms);
let pos = [W / 2, H / 2];
async function moveTo([x, y], ms = 700) {
  const steps = Math.max(8, Math.round(ms / 16));
  await page.mouse.move(x, y, { steps });
  pos = [x, y];
}
async function clickAt(target, { ms = 700, after = 500 } = {}) {
  await moveTo(target, ms);
  await pause(150);
  await page.mouse.down();
  await pause(70);
  await page.mouse.up();
  await pause(after);
}
const caption = (text) => page.evaluate((t) => window.__demoCaption?.(t), text);

async function qtIdle(timeout = 30_000) {
  const end = Date.now() + timeout;
  let prev = await page.screenshot();
  while (Date.now() < end) {
    await pause(700);
    const cur = await page.screenshot();
    if (cur.equals(prev)) return;
    prev = cur;
  }
}

const stored = (key) => page.evaluate(([db, k]) => new Promise((resolve) => {
  const req = indexedDB.open(db);
  req.onupgradeneeded = () => req.transaction.abort();
  req.onerror = () => resolve(false);
  req.onsuccess = () => {
    const d = req.result;
    if (!d.objectStoreNames.contains('FILE_DATA')) { d.close(); resolve(false); return; }
    const get = d.transaction('FILE_DATA').objectStore('FILE_DATA').get(k);
    get.onsuccess = () => { d.close(); resolve(Boolean(get.result)); };
    get.onerror = () => { d.close(); resolve(false); };
  };
}), ['/home/web_user', key]);

try {
  // 1. Landing page.
  await page.goto(`${base}/`);
  await page.waitForLoadState('networkidle');
  await moveTo([700, 300], 10);
  await pause(1500);
  await caption('The Qucs-S circuit simulator, in your browser');
  await pause(1800);
  await clickAt(AT.launch, { ms: 900, after: 300 });
  await caption('');
  keep.push([from, now() + 0.3]);

  // Loading (cut from the demo).
  await page.locator('#screen').waitFor({ state: 'visible', timeout: 180_000 });
  await qtIdle();
  await page.mouse.click(...AT.statusBar);
  await qtIdle();
  await page.mouse.move(...AT.rest);
  await caption('1 · Open one of 170+ example circuits');
  await pause(900);
  from = now();
  await pause(1200);

  // 2. File > Examples, then the example's path.
  await clickAt(AT.fileMenu, { after: 900 });
  await clickAt(AT.examples, { ms: 900, after: 300 });
  await qtIdle();
  await clickAt(AT.fileName, { ms: 700, after: 200 });
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await page.keyboard.type(EXAMPLE, { delay: 35 });
  await pause(400);
  await page.keyboard.press('Enter');
  await qtIdle();
  await moveTo(AT.rest, 600);
  await pause(1500);

  // 3. Simulate: ngspice runs in the page.
  await caption('2 · Simulate: ngspice runs inside the page');
  await pause(1300);
  await clickAt(AT.simMenu, { after: 900 });
  await clickAt(AT.simulate, { ms: 500, after: 300 });
  await moveTo(AT.rest, 700);
  const dat = `/home/web_user/QucsWorkspace/examples/${EXAMPLE.replace(/\.sch$/, '.dat.ngspice')}`;
  for (let i = 0; i < 120 && !(await stored(dat)); i++) await pause(500);
  await qtIdle();
  await pause(800);
  await clickAt(AT.consoleExit, { ms: 600, after: 300 });
  await qtIdle();
  // A still of the result, without the demo overlay, for documents.
  await page.screenshot({
    path: path.join(outDir, 'result.png'),
    style: '#demo-cursor, #demo-caption, #demo-ripple { display: none !important; }',
  });
  await moveTo(AT.rest, 600);
  await caption('3 · Results in the Qucs-S diagrams. Nothing to install.');
  await pause(3500);
  await caption('telmomm.github.io/qucs-s-web · free and open source');
  await pause(3000);
  keep.push([from, now()]);
} finally {
  await context.close();   // writes the video
  await browser.close();
  server?.kill();
}

const raw = path.join(videoDir, readdirSync(videoDir).find((f) => f.endsWith('.webm')));
const webm = path.join(outDir, 'raw.webm');
renameSync(raw, webm);
const select = keep.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join('+');
const trim = `select='${select}',setpts=N/FRAME_RATE/TB,fps=25`;
const mp4 = path.join(outDir, 'demo.mp4');
const gif = path.join(outDir, 'demo.gif');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', trim, '-an',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-filter_complex',
  'fps=8,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
  gif]);
console.log(`kept ${keep.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(', ')} of the recording`);
console.log(`${mp4}\n${gif}`);
