// SPDX-License-Identifier: GPL-3.0-or-later
// End-to-end simulation (Phase 5, milestone M4 in the app): upstream Qucs-S
// netlists a reference project, ngspice-wasm runs it in a Web Worker, and
// upstream converts ngspice's output into a Qucs dataset (.dat) next to the
// schematic, exactly as on the desktop. Requires the engine in the build
// (ngspice-wasm/dist -> <build>/ngspice-wasm); skipped otherwise.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper } from './helpers.mjs';
import { compareDatasets, parseQucsDataset } from './qucs-dataset.mjs';

test.use({ viewport: { width: 1280, height: 720 } });

const here = path.dirname(fileURLToPath(import.meta.url));
const PROJECTS = path.join(here, '../projects/upstream-examples');
const root = path.resolve(here, '../..');
// Optional desktop reference: Qucs-S native build + ngspice on PATH.
const DESKTOP = process.env.QUCS_S_DESKTOP ? path.resolve(root, process.env.QUCS_S_DESKTOP) : '';

// Desktop Qucs-S simulates the same schematic with native ngspice and writes
// its dataset (qucs-s -n --ngspice --run).
function desktopDataset(schPath) {
  const dir = mkdtempSync(path.join(tmpdir(), 'qucs-s-web-desk-'));
  const sch = path.join(dir, path.basename(schPath));
  writeFileSync(sch, readFileSync(schPath));
  const out = sch.replace(/\.sch$/, '.dat');
  execFileSync(DESKTOP, ['-n', '-i', sch, '-o', out, '--ngspice', '--run'],
    { cwd: dir, env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' }, timeout: 120_000 });
  return readFileSync(out, 'utf8');
}
const WS = '/home/web_user/QucsWorkspace';
const DIALOG = { x: 300, y: 90, width: 660, height: 450 };
const FILE_MENU_REGION = { x: 0, y: 60, width: 450, height: 120 };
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

// [schematic, expected dataset variables, tolerances vs desktop]. The desktop
// reference runs ngspice 44.2 natively (Homebrew), the browser ngspice 47 in
// WASM; tolerances cover the version difference.
const CASES = [
  ['AC_Passive_analysis.sch', ['ac.v(out)', 'frequency'], { rtol: 1e-6, atol: 1e-12 }],
  ['BJT_dc.sch', [], { rtol: 1e-4, atol: 1e-9 }],
  // Transient + FFT (RC low-pass). Transient time steps are chosen by each
  // ngspice version, so the browser waveform is interpolated at the desktop
  // time points and compared with an absolute tolerance scaled by the
  // waveform's peak: 1e-4 of the peak (measured worst case, ngspice 47 WASM
  // vs native 44.2: 6e-6 of the peak on v(out)). The FFT (.FFT, stored as ac.*) is not compared point by
  // point: desktop ngspice uses FFTW (exact length, 1001 bins here) while
  // ngspice-wasm is built without FFTW and pads to a power of two (1025
  // bins); only the frequency of the spectral peak is compared (peakOf).
  ['RC_filter_FFT.sch', ['tran.v(out)', 'time', 'ac.v(out)'], {
    rtol: 0, atol: 0, atolRange: 1e-4, interpolate: ['time'],
    ignore: [/^ac\./, /^frequency$/], peakOf: 'ac.v(out)',
  }],
  // XSPICE: the TI TLC555 library model switches its discharge transistor
  // with an XSPICE `aswitch` (code model linked into ngspice-wasm). Its
  // operating point does not converge (natively too), and the fallback
  // depends on rounding, so the edges of the first cycles move by up to
  // 0.8 ms between builds (ngspice-wasm/tests/regression/xspice.test.mjs
  // compares the steady oscillation with native ngspice-47). Here the
  // desktop run only checks that both oscillate the same number of times
  // (edgesOf: crossings of half the swing).
  ['555timer_osc.sch', ['tran.v(out)', 'time'], { edgesOf: 'tran.v(out)' }],
];

for (const [name, vars, tol] of CASES) {
  test(`simulate ${name} with ngspice-wasm`, async ({ page, request, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'typing the file name needs Chromium (E15)');
    const engine = await request.get('/ngspice-wasm/ngspice.wasm');
    test.skip(!engine.ok(), 'ngspice-wasm is not part of this build');
    test.setTimeout(240_000);

    await page.addInitScript(pointerTypeShim);
    await page.addInitScript(() => { delete window.showOpenFilePicker; });
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    const step = stepper(page, testInfo);
    await openApp(page);

    await step('01-browser-menu', () => clickUntilChanged(page, UI.menu.browser, 51, { x: 540, y: 60, width: 340, height: 140 }));
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(600, 77)]);
    await chooser.setFiles(path.join(PROJECTS, name));
    await step('02-uploaded', async () => {});
    await step('03-file-menu', () => clickUntilChanged(page, UI.menu.file, 51, FILE_MENU_REGION));
    await step('04-open-dialog', () => clickUntilChanged(page, 62, UI.fileItem.openStored, DIALOG));
    await step('05-opened', async () => {
      await page.mouse.click(640, 480);
      await page.keyboard.press('End');
      await page.keyboard.press('Shift+Home');
      await page.keyboard.type(`${WS}/${name}`);
      await page.keyboard.press('Enter');
    });
    await step('06-sim-menu', () => clickUntilChanged(page, UI.menu.simulation, 51, SIM_MENU_REGION));
    await step('07-simulate', () => page.mouse.click(440, 77));

    // Qucs-S writes the dataset next to the schematic when the run succeeds,
    // with the simulator as suffix (<name>.dat.ngspice).
    const datKey = `${WS}/${name.replace(/\.sch$/, '.dat.ngspice')}`;
    const keys = () => page.evaluate(() => new Promise((resolve) => {
      const req = indexedDB.open('/home/web_user');
      req.onsuccess = () => { const d = req.result; const k = d.transaction('FILE_DATA').objectStore('FILE_DATA').getAllKeys();
        k.onsuccess = () => { d.close(); resolve(k.result); }; };
      req.onerror = () => resolve([]);
    }));
    try {
      await expect.poll(() => readStored(page, datKey), { timeout: 120_000, intervals: [2000] }).not.toBeNull();
    } catch (e) {
      console.log('stored keys:', JSON.stringify(await keys()));
      throw e;
    }
    await step('08-simulated', async () => {});
    const dat = await readStored(page, datKey);
    await testInfo.attach('dataset.dat', { body: dat, contentType: 'text/plain' });
    await testInfo.attach('console.log', { body: logs.join('\n'), contentType: 'text/plain' });
    expect(dat).toContain('<Qucs Dataset');
    expect(dat).toMatch(/<(indep|dep) /);
    for (const v of vars) expect(dat).toContain(v);
    // At least some numeric samples.
    expect((dat.match(/^\s*[-+]?\d/mg) || []).length).toBeGreaterThan(10);

    // Numerical comparison with desktop Qucs-S + native ngspice, when available.
    if (DESKTOP && existsSync(DESKTOP)) {
      const desk = desktopDataset(path.join(PROJECTS, name));
      await testInfo.attach('desktop.dat', { body: desk, contentType: 'text/plain' });
      const web = parseQucsDataset(dat);
      const ref = parseQucsDataset(desk);
      expect(Object.keys(ref.variables).length).toBeGreaterThan(1);
      if (tol.edgesOf) {
        const edges = (ds) => {
          const v = ds.variables[tol.edgesOf];
          const t = ds.variables[v.deps[0]].values.map(([x]) => x);
          const y = v.values.map(([r]) => r);
          const mid = (Math.max(...y) + Math.min(...y)) / 2;
          const out = [];
          for (let i = 1; i < y.length; i++) {
            if ((y[i - 1] < mid) !== (y[i] < mid)) {
              out.push(t[i - 1] + (mid - y[i - 1]) / (y[i] - y[i - 1]) * (t[i] - t[i - 1]));
            }
          }
          return out;
        };
        const [ew, ed] = [edges(web), edges(ref)];
        expect(ew.length, `edges: web ${ew}, desktop ${ed}`).toBe(ed.length);
        expect(ew.length).toBeGreaterThanOrEqual(3);
      } else {
        const problems = compareDatasets(web, ref, tol);
        expect(problems, `web vs desktop (rtol ${tol.rtol}, atol ${tol.atol})`).toEqual([]);
      }
      if (tol.peakOf) {
        // Frequency of the largest magnitude, within one desktop bin.
        const peak = (ds) => {
          const v = ds.variables[tol.peakOf];
          const f = ds.variables[v.deps[0]].values.map(([x]) => x);
          let best = 0;
          v.values.forEach(([r, i], k) => { if (Math.hypot(r, i) > Math.hypot(...v.values[best])) best = k; });
          return { f: f[best], bin: f[1] - f[0] };
        };
        const [pw, pd] = [peak(web), peak(ref)];
        expect(Math.abs(pw.f - pd.f), `${tol.peakOf} peak: web ${pw.f} Hz, desktop ${pd.f} Hz`)
          .toBeLessThanOrEqual(Math.max(pw.bin, pd.bin));
      }
    }
    await expect(page.locator('#error')).toBeHidden();
  });
}
