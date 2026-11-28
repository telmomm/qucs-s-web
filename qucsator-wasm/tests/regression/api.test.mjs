// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// API behaviour of qucsator-wasm: errors, isolation between runs, outputs.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { QucsatorWasm } from '../../dist/api/qucsator-wasm.mjs';

const qucsator = new QucsatorWasm({ timeoutMs: 60_000 });
after(() => qucsator.terminate());

const DIVIDER = [
  'Vdc:V1 in gnd U="10 V"',
  'R:R1 in out R="1 kOhm" Temp="26.85" Tc1="0.0" Tc2="0.0" Tnom="26.85"',
  'R:R2 out gnd R="3 kOhm" Temp="26.85" Tc1="0.0" Tc2="0.0" Tnom="26.85"',
  '.DC:DC1 Temp="26.85" reltol="0.001" abstol="1 pA" vntol="1 uV" saveOPs="no" MaxIter="150" saveAll="no" convHelper="none" Solver="CroutLU"',
].join('\n') + '\n';   // the parser needs the final newline

test('DC divider: 7.5 V, dataset returned at the declared absolute output', async () => {
  const r = await qucsator.runBatch({
    args: ['-i', '/tmp/n.txt', '-o', '/doc/x.dat'],
    files: { '/tmp/n.txt': DIVIDER },
    outputs: ['/doc/x.dat'],
  });
  assert.equal(r.exitCode, 0, r.output);
  const dat = new TextDecoder().decode(r.files['/doc/x.dat']);
  const v = Number(/<indep out\.V 1>\s*\n\s*(\S+)/.exec(dat)?.[1]);
  assert.ok(Math.abs(v - 7.5) < 1e-9, dat);
});

test('an invalid netlist fails with a message and a non-zero exit code', async () => {
  const r = await qucsator.runBatch({
    args: ['-i', 'n.txt', '-o', 'x.dat'],
    files: { 'n.txt': 'R:R1 a b R="1k"\nNOSUCH:X1 a b\n.DC:DC1\n' },
  });
  assert.notEqual(r.exitCode, 0);
  assert.equal(r.exitStatus, 'normal');
  assert.match(r.output, /NOSUCH|error/i);
});

test('runs are isolated: files of a previous run are gone', async () => {
  await qucsator.runBatch({ args: ['-i', 'n.txt', '-o', 'x.dat'], files: { 'n.txt': DIVIDER } });
  const r = await qucsator.runBatch({ args: ['-i', 'n.txt', '-o', 'y.dat'], files: {} });
  assert.notEqual(r.exitCode, 0);
  assert.equal(r.files['x.dat'], undefined);
});

test('outputs must be absolute paths', async () => {
  await assert.rejects(
    qucsator.runBatch({ args: ['-i', 'n.txt'], files: {}, outputs: ['relative.dat'] }),
    TypeError,
  );
});
