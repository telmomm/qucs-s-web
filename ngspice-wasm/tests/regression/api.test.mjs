// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// API behaviour: sandboxing, fresh state per run, cancellation, time limits,
// request validation and resource release.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  NgspiceWasm, NgspiceCancelledError, NgspiceTimeoutError, NgspiceEngineError, runBatch,
} from '../../dist/api/ngspice-wasm.mjs';
import { NgspiceEngine } from '../../dist/runtime/engine.mjs';

const ngspice = new NgspiceWasm({ timeoutMs: 60_000 });
after(() => ngspice.terminate());

const OP = `* op
V1 in 0 DC 1
R1 in 0 1k
.control
op
print v(in) > op.txt
exit
.endc
.end
`;

// A transient that takes minutes: 1e8 forced time steps.
const SLOW = `* slow
V1 in 0 PULSE(0 1 0 1n 1n 1m 2m)
R1 in out 1k
C1 out 0 1u
.control
tran 1n 100m 0 1n
exit
.endc
.end
`;

test('host commands are rejected: shell, backquotes, system()-based commands', async () => {
  const netlist = `* shell
V1 in 0 DC 1
R1 in 0 1k
.control
shell echo PWNED > pwned.txt
echo \`echo PWNED\` > backq.txt
set unixcom
echo-PWNED
op
print v(in) > op.txt
exit
.endc
.end
`;
  const r = await ngspice.runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': netlist } });
  assert.match(r.stderr, /the 'shell' command is disabled in ngspice-wasm/);
  assert.match(r.stderr, /running host commands is disabled in ngspice-wasm/);
  assert.doesNotMatch(r.output, /^PWNED$/m);
  // ngspice opens the redirect target before running the command, so the
  // file may exist, but nothing was written to it.
  for (const name of ['pwned.txt', 'backq.txt']) {
    const bytes = r.files[name] ?? new Uint8Array(0);
    assert.doesNotMatch(new TextDecoder().decode(bytes), /PWNED/);
  }
  // The rest of the script still runs.
  assert.ok(r.files['op.txt']);
});

test('host commands are rejected in .spiceinit too', async () => {
  const r = await ngspice.runBatch({
    args: ['n.cir'],
    cwd: '/work',
    files: { 'n.cir': OP, '.spiceinit': 'shell touch /tmp/x\n' },
  });
  assert.match(r.stderr, /the 'shell' command is disabled/);
  assert.equal(r.exitCode, 0, r.output);
});

test('every run starts from a fresh instance (no files or variables leak)', async () => {
  const first = await ngspice.runBatch({
    args: ['-b', 'a.cir'],
    cwd: '/work',
    files: {
      'a.cir': `* a\nV1 in 0 DC 1\nR1 in 0 1k\n.control\necho myleak=$myleak > leak.txt\nexit\n.endc\n.end\n`,
      // ngspice also reads ~/.spiceinit (HOME is /home/web_user)
      '/home/web_user/.spiceinit': 'set myleak = 42\n',
    },
  });
  // The variable really was set in the first run...
  assert.equal(new TextDecoder().decode(first.files['leak.txt']).trim(), 'myleak=42');
  const second = await ngspice.runBatch({
    args: ['-b', 'b.cir'],
    cwd: '/work',
    files: {
      'b.cir': `* b\nV1 in 0 DC 1\nR1 in 0 1k\n.control\nif $?myleak\necho LEAKED > var.txt\nend\nexit\n.endc\n.end\n`,
    },
  });
  assert.equal(second.exitCode, 0, second.output);
  assert.deepEqual(Object.keys(second.files), []);
  // Identical inputs give identical outputs.
  const again = await ngspice.runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': OP } });
  const again2 = await ngspice.runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': OP } });
  assert.deepEqual(again.files, again2.files);
  assert.equal(again.stdout, again2.stdout);
});

test('stdin is at EOF: a netlist without .control still terminates', async () => {
  const r = await ngspice.runBatch({
    args: ['n.cir'],
    cwd: '/work',
    files: { 'n.cir': '* no control\nV1 in 0 DC 1\nR1 in 0 1k\n.op\n.end\n' },
  });
  assert.equal(r.exitCode, 0, r.output);
  assert.match(r.stdout, /v1#branch\s+-1\.00000e-03/);
});

test('missing input file: exit code 1, message on stderr', async () => {
  const r = await ngspice.runBatch({ args: ['-b', 'nope.cir'], cwd: '/work', files: {} });
  assert.equal(r.exitCode, 1);
  assert.match(r.stderr, /nope\.cir: No such file or directory/);
});

test('cancel() stops a running simulation and the engine keeps working', async () => {
  const slow = ngspice.runBatch({ args: ['-b', 'slow.cir'], cwd: '/work', files: { 'slow.cir': SLOW } });
  const queued = ngspice.runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': OP } });
  setTimeout(() => ngspice.cancel(), 500);
  const t0 = Date.now();
  await assert.rejects(slow, NgspiceCancelledError);
  assert.ok(Date.now() - t0 < 5000);
  const r = await queued; // queued job runs on a fresh worker
  assert.equal(r.exitCode, 0, r.output);
  assert.ok(r.files['op.txt']);
});

test('AbortSignal and per-run time limit', async () => {
  const ac = new AbortController();
  const p = ngspice.runBatch({ args: ['-b', 'slow.cir'], cwd: '/work', files: { 'slow.cir': SLOW } }, { signal: ac.signal });
  setTimeout(() => ac.abort(), 300);
  await assert.rejects(p, NgspiceCancelledError);

  await assert.rejects(
    ngspice.runBatch({ args: ['-b', 'slow.cir'], cwd: '/work', files: { 'slow.cir': SLOW } }, { timeoutMs: 500 }),
    NgspiceTimeoutError,
  );
  const r = await ngspice.runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': OP } });
  assert.equal(r.exitCode, 0);
});

test('invalid requests are rejected with TypeError', async () => {
  await assert.rejects(ngspice.runBatch({ args: 'ngspice -b x.cir' }), TypeError);
  await assert.rejects(ngspice.runBatch({ args: ['-b'], cwd: 'relative' }), TypeError);
  await assert.rejects(ngspice.runBatch({ args: ['-b'], files: { 'a.cir': 42 } }), TypeError);
  await assert.rejects(ngspice.runBatch({ args: [1, 2] }), TypeError);
  // The engine is still usable afterwards.
  const r = await ngspice.runBatch({ args: ['-b', 'n.cir'], files: { 'n.cir': OP } });
  assert.equal(r.exitCode, 0);
});

test('terminate() rejects pending runs and further calls', async () => {
  const engine = new NgspiceWasm();
  const p = engine.runBatch({ args: ['-b', 'slow.cir'], cwd: '/work', files: { 'slow.cir': SLOW } });
  setTimeout(() => engine.terminate(), 300);
  await assert.rejects(p, NgspiceEngineError);
  await assert.rejects(engine.runBatch({ args: ['-b', 'n.cir'], files: { 'n.cir': OP } }), NgspiceEngineError);
});

test('one-shot runBatch() helper', async () => {
  const r = await runBatch({ args: ['-b', 'n.cir'], cwd: '/work', files: { 'n.cir': OP } });
  assert.equal(r.exitCode, 0);
  assert.match(new TextDecoder().decode(r.files['op.txt']), /v\(in\) = 1\.000000e\+00/);
});

test('engine core in-thread: host process.exitCode is left untouched', async () => {
  const engine = await NgspiceEngine.create();
  const before = process.exitCode;
  const r = await engine.runBatch({ args: ['-b', 'missing.cir'], cwd: '/w', files: {} });
  assert.equal(r.exitCode, 1);
  assert.equal(process.exitCode, before);
});
