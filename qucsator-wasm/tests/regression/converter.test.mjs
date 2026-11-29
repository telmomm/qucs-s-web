// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// qucsconv_rf (qucsconv.wasm), the data file converter behind Qucs-S's
// Tools > Data files converter: same runBatch API, another module.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { QucsatorWasm } from '../../dist/api/qucsator-wasm.mjs';

const conv = new QucsatorWasm({
  moduleUrl: new URL('../../dist/qucsconv.mjs', import.meta.url),
  wasmUrl: new URL('../../dist/qucsconv.wasm', import.meta.url),
  timeoutMs: 60_000,
});
after(() => conv.terminate());

const S2P = [
  '! two frequencies',
  '# GHZ S MA R 50',
  '1.0 0.5 -30 0.9 -10 0.9 -10 0.4 -40',
  '2.0 0.4 -60 0.8 -20 0.8 -20 0.3 -80',
].join('\n') + '\n';

test('Touchstone -> Qucs dataset -> CSV, as the converter dialog runs it', async () => {
  const r = await conv.runBatch({
    args: ['-if', 'touchstone', '-of', 'qucsdata', '-i', '/w/a.s2p', '-o', '/w/a.dat'],
    cwd: '/w',
    files: { '/w/a.s2p': S2P },
    outputs: ['/w/a.dat'],
  });
  assert.equal(r.exitCode, 0, r.output);
  const dat = new TextDecoder().decode(r.files['/w/a.dat']);
  assert.match(dat, /^<Qucs Dataset /);
  assert.match(dat, /<indep frequency 2>/);
  // S11 at 1 GHz: 0.5 at -30 degrees.
  assert.match(dat, /<dep S\[1,1\] frequency>\s*\n\s*\+4\.330127018922\d*e-01-j2\.4999999999\d*e-01/);

  // Without -o the result is on stdout.
  const csv = await conv.runBatch({
    args: ['-if', 'qucsdata', '-of', 'csv', '-d', 'S[2,1]', '-i', '/w/a.dat'],
    cwd: '/w',
    files: { '/w/a.dat': r.files['/w/a.dat'] },
  });
  assert.equal(csv.exitCode, 0, csv.output);
  const lines = csv.stdout.trim().split(/\r?\n/);   // the CSV writer ends lines with CRLF
  assert.equal(lines[0], '"frequency";"r S[2,1]";"i S[2,1]"');
  assert.equal(lines.length, 3);
});
