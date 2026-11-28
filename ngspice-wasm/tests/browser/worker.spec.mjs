// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Browser test: the engine runs in a real module Web Worker, on a page with
// no COOP/COEP headers (GitHub Pages conditions), without blocking the page.

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('tests/browser/index.html');
  await expect(page.locator('#status')).toHaveText('ready');
});

test('AC example runs in a Web Worker on a non-isolated page', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { api, raw } = window.ngw;
    const netlist = await (await fetch('../../examples/ac/spice4qucs.cir')).text();
    const ngspice = new api.NgspiceWasm();
    const t0 = performance.now();
    const res = await ngspice.runBatch({
      args: ['spice4qucs.cir'],
      cwd: '/home/web_user/QucsWorkspace/spice4qucs',
      files: { 'spice4qucs.cir': netlist },
    });
    const elapsed = performance.now() - t0;
    ngspice.terminate();
    const [plot] = raw.parseRaw(res.files['spice4qucs.ac1.plot']);
    const f = plot.data.frequency.re;
    const vo = plot.data['v(out)'];
    const vi = plot.data['v(in)'];
    const g = Array.from(f, (_, i) => 20 * Math.log10(Math.hypot(vo.re[i], vo.im[i]) / Math.hypot(vi.re[i], vi.im[i])));
    const target = -10 * Math.log10(2);
    const k = g.findIndex((x) => x <= target);
    const t = (target - g[k - 1]) / (g[k] - g[k - 1]);
    const f3db = Math.exp(Math.log(f[k - 1]) + t * (Math.log(f[k]) - Math.log(f[k - 1])));
    return {
      isolated: self.crossOriginIsolated,
      hasSAB: typeof SharedArrayBuffer !== 'undefined',
      exitCode: res.exitCode,
      files: Object.keys(res.files),
      f3db,
      elapsed,
    };
  });
  expect(r.isolated).toBe(false);
  expect(r.exitCode).toBe(0);
  expect(r.files).toEqual(['spice4qucs.ac1.plot']);
  const expected = 1 / (2 * Math.PI * 1e3 * 100e-9);
  expect(Math.abs(r.f3db - expected) / expected).toBeLessThan(0.005);
  console.log(`AC run in browser worker (incl. worker start and wasm compile): ${r.elapsed.toFixed(0)} ms`);
});

test('the page stays responsive during a long run, and cancel() works', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { api } = window.ngw;
    const slow = `* slow\nV1 in 0 PULSE(0 1 0 1n 1n 1m 2m)\nR1 in out 1k\nC1 out 0 1u\n.control\ntran 1n 100m 0 1n\nexit\n.endc\n.end\n`;
    const ngspice = new api.NgspiceWasm();
    await ngspice.init();
    let ticks = 0;
    const timer = setInterval(() => ticks++, 50);
    const p = ngspice.runBatch({ args: ['-b', 'slow.cir'], cwd: '/work', files: { 'slow.cir': slow } });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    ngspice.cancel();
    let error = null;
    try { await p; } catch (e) { error = e.name; }
    clearInterval(timer);
    // The engine recovers on a fresh worker.
    const ok = await ngspice.runBatch({
      args: ['-b', 'n.cir'],
      cwd: '/work',
      files: { 'n.cir': '* op\nV1 in 0 DC 1\nR1 in 0 1k\n.control\nop\nprint v(in) > op.txt\nexit\n.endc\n.end\n' },
    });
    ngspice.terminate();
    return { ticks, error, exitCode: ok.exitCode, op: new TextDecoder().decode(ok.files['op.txt']) };
  });
  expect(r.error).toBe('NgspiceCancelledError');
  // 1.5 s at a 50 ms interval: about 30 ticks if the main thread is free.
  expect(r.ticks).toBeGreaterThan(20);
  expect(r.exitCode).toBe(0);
  expect(r.op).toMatch(/v\(in\) = 1\.000000e\+00/);
});
