// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// API behaviour of xyce-wasm: results, errors (C++ exceptions inside the
// engine), isolation between runs, cancellation.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { XyceWasm, XyceCancelledError } from '../../dist/api/xyce-wasm.mjs';

const xyce = new XyceWasm({ timeoutMs: 120_000 });
after(() => xyce.terminate());

const DIVIDER = [
  '* divider',
  'V1 in 0 DC 10',
  'R1 in out 1k',
  'R2 out 0 3k',
  '.DC V1 10 10 1',
  '.PRINT DC V(out)',
  '.END',
].join('\n') + '\n';

test('DC divider: 7.5 V in <netlist>.prn next to the netlist', async () => {
  const r = await xyce.runBatch({ args: ['/work/div.cir'], cwd: '/work', files: { 'div.cir': DIVIDER } });
  assert.equal(r.exitCode, 0, r.output);
  const prn = new TextDecoder().decode(r.files['div.cir.prn']);
  // "Index V(OUT)": the swept source is not printed unless requested.
  const row = prn.split('\n')[1].trim().split(/\s+/).map(Number);
  assert.ok(Math.abs(row[row.length - 1] - 7.5) < 1e-9, prn);
});

test('an invalid netlist fails with a message and a non-zero exit code', async () => {
  const r = await xyce.runBatch({
    args: ['bad.cir'],
    files: { 'bad.cir': '* bad\nR1 a 0 1k\nQ9 x y\n.TRAN 1n 1u\n.END\n' },
  });
  assert.notEqual(r.exitCode, 0);
  assert.equal(r.exitStatus, 'normal', r.output);
  assert.match(r.output, /error/i);
});

test('a missing netlist is reported, not a crash', async () => {
  const r = await xyce.runBatch({ args: ['/work/none.cir'], files: {} });
  assert.notEqual(r.exitCode, 0);
  assert.equal(r.exitStatus, 'normal', r.output);
});

test('runs are isolated: files of a previous run are gone', async () => {
  await xyce.runBatch({ args: ['div.cir'], files: { 'div.cir': DIVIDER } });
  const r = await xyce.runBatch({ args: ['other.cir'], files: { 'other.cir': DIVIDER } });
  assert.equal(r.exitCode, 0, r.output);
  assert.equal(r.files['div.cir.prn'], undefined);
  assert.ok(r.files['other.cir.prn']);
});

test('a run can be cancelled; the engine keeps working afterwards', async () => {
  const slow = DIVIDER.replace('.DC V1 10 10 1', '.TRAN 1n 10m').replace('.PRINT DC', '.PRINT TRAN')
    .replace('V1 in 0 DC 10', 'V1 in 0 SIN(0 1 1MEG)');
  const abort = new AbortController();
  const run = xyce.runBatch({ args: ['slow.cir'], files: { 'slow.cir': slow } }, { signal: abort.signal });
  setTimeout(() => abort.abort(), 500);
  await assert.rejects(run, XyceCancelledError);
  const r = await xyce.runBatch({ args: ['div.cir'], files: { 'div.cir': DIVIDER } });
  assert.equal(r.exitCode, 0, r.output);
});
