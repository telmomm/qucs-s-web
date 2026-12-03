// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// octave-wasm session behaviour: persistent variables, multi-line input,
// errors that do not end the session, file exchange and the Qucs-S dataset
// functions (upstream qucs/octave/*.m) on a Qucsator dataset.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { OctaveWasm } from '../../dist/api/octave-wasm.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const QUCS_M = `${REPO}upstream/qucs_s/qucs/octave`;

let out = { stdout: '', stderr: '' };
const octave = new OctaveWasm({ onOutput: (stream, text) => { out[stream] += text; } });

async function run(line, options) {
  out = { stdout: '', stderr: '' };
  const r = await octave.eval(line, options);
  return { ...r, ...out };
}

before(async () => {
  const { version } = await octave.start();
  assert.equal(version, '10.3.0');
}, { timeout: 600_000 });
after(() => octave.terminate());

test('expressions print like the Octave command line', async () => {
  const r = await run('x = 6 * 7');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /x = 42/);
});

test('variables persist between lines', async () => {
  await run('a = [1 2; 3 4];');
  const r = await run('disp(det(a))');
  assert.match(r.stdout, /-2/);
});

test('linear algebra (LAPACK) and m-file functions', async () => {
  const r = await run("A=[2,3;1,4]; b=[7;6]; disp((A\\b)'); disp(polyfit([1 2 3],[2 4 6],1)(1))");
  assert.match(r.stdout, /2\s+1/);
  assert.match(r.stdout, /^2\.0000|\b2\b/m);
});

test('a statement can continue over several lines', async () => {
  let r = await run('s = 0;');
  r = await run('for k = 1:4');
  assert.equal(r.status, 1, 'incomplete statement');
  r = await run('  s = s + k;');
  assert.equal(r.status, 1);
  r = await run('end');
  assert.equal(r.status, 0);
  r = await run('disp(s)');
  assert.match(r.stdout, /10/);
});

test('an error is reported on stderr and the session continues', async () => {
  let r = await run('undefined_thing_xyz + 1');
  assert.equal(r.status, 0);
  assert.match(r.stderr, /error: 'undefined_thing_xyz' undefined/);
  r = await run('y = 1 +* 2');
  assert.match(r.stderr, /syntax error/);
  r = await run('disp(x)');
  assert.match(r.stdout, /42/);
});

test('files in and out', async () => {
  const r = await run("cd /work; fid = fopen('out.txt', 'w'); fprintf(fid, '%d\\n', sum(load('in.txt'))); fclose(fid);", {
    files: { '/work/in.txt': '1\n2\n3\n' },
    roots: ['/work'],
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(new TextDecoder().decode(r.files['/work/out.txt']), '6\n');
  assert.equal(r.cwd, '/work');
  assert.equal(r.files['/work/in.txt'], undefined, 'inputs are not echoed back');
});

test('Qucs-S dataset functions read a Qucsator dataset', async () => {
  const files = {};
  for (const name of readdirSync(QUCS_M)) {
    if (name.endsWith('.m')) files[`/share/qucs-s/octave/${name}`] = readFileSync(`${QUCS_M}/${name}`);
  }
  files['/work/rc.dat'] = [
    '<Qucs Dataset 26.1.1>',
    '<indep frequency 3>',
    '  +1.00000000000000000000e+00',
    '  +1.00000000000000000000e+01',
    '  +1.00000000000000000000e+02',
    '</indep>',
    '<dep out.v frequency>',
    '  +1.0e+00+j0.0e+00',
    '  +5.0e-01-j5.0e-01',
    '  +1.0e-01-j3.0e-01',
    '</dep>',
    '',
  ].join('\n');
  let r = await run('addpath /share/qucs-s/octave', { files });
  assert.equal(r.status, 0, r.stderr);
  r = await run("cd /work; data = loadQucsDataSet('rc.dat'); v = getQucsVariable(data, 'out.v'); f = getQucsVariable(data, 'frequency'); printf('%g ', [f(:); abs(v(:))]);");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^1 10 100 1 0\.707107 0\.316228\s*$/);
});

test('quit ends the session with its exit status', async () => {
  const r = await run('exit(3)');
  assert.equal(r.status, 1003);
});
