#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Screens upstream Qucs-S examples for the browser (docs/EXAMPLES.md): every
// schematic is netlisted for ngspice by a native Qucs-S build and the netlist
// is run with ngspice-wasm (Node), with the files it includes. Prints one
// tab-separated line per schematic: path, status, details.
//
//   status ok         ran and wrote results
//          no-output  ran, no analysis (subcircuit or symbol: not a demo)
//          warn       ran with error messages in the output
//          fail       non-zero exit (XSPICE, OSDI, invalid netlist...)
//          netlist-fail  Qucs-S could not netlist it
//
// Usage: node scripts/screen-examples.mjs <qucs-s binary> <examples dir> [work dir]
// Needs ngspice-wasm/dist (ngspice-wasm/emscripten/build.sh).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { NgspiceWasm } = await import(path.join(root, 'ngspice-wasm/dist/api/ngspice-wasm.mjs'));

const [qucs, src, workArg] = process.argv.slice(2);
if (!qucs || !src) {
  console.error('usage: screen-examples.mjs <qucs-s binary> <examples dir> [work dir]');
  process.exit(2);
}
const work = workArg || mkdtempSync(path.join(tmpdir(), 'qucs-s-web-examples-'));
cpSync(src, work, { recursive: true });   // Qucs-S may write next to the schematic
// The web build preloads library/spicelibrary at /share/qucs-s/spicelibrary.
const SPICELIB = path.join(root, 'upstream/qucs_s/library/spicelibrary');

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = path.join(d, n);
  return statSync(p).isDirectory() ? walk(p) : (p.endsWith('.sch') ? [p] : []);
});
const INCLUDE = /^\s*\.(?:include|inc|lib)\s+(?:"([^"]+)"|'([^']+)'|(\S+))/gim;
const ERROR = /error|unknown|unable to find|could not find|not found|no such/i;

const ng = new NgspiceWasm({ timeoutMs: 120_000 });
for (const sch of walk(work).sort()) {
  const rel = path.relative(work, sch);
  const dir = path.dirname(sch);
  const cir = path.join(dir, '__screen.cir');
  try {
    execFileSync(qucs, ['-n', '-i', sch, '-o', cir, '--ngspice'],
      { cwd: dir, env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' }, timeout: 60_000, stdio: 'pipe' });
  } catch (e) {
    console.log([rel, 'netlist-fail', String(e.stderr || e).split('\n')[0]].join('\t'));
    continue;
  }
  const net = readFileSync(cir, 'utf8');
  const files = { 'spice4qucs.cir': net };
  const queue = [net];
  while (queue.length) {
    for (const m of queue.shift().matchAll(INCLUDE)) {
      const ref = m[1] || m[2] || m[3];
      if (files[ref]) continue;
      let abs = ref.startsWith('/') ? ref : path.join(dir, ref);
      const at = abs.indexOf('/share/qucs-s/spicelibrary/');
      if (at >= 0) abs = path.join(SPICELIB, abs.slice(at + '/share/qucs-s/spicelibrary/'.length));
      if (!existsSync(abs) || !statSync(abs).isFile()) continue;
      files[ref] = readFileSync(abs, 'utf8');
      queue.push(files[ref]);
    }
  }
  let status = 'ok';
  let detail = '';
  try {
    const r = await ng.runBatch({ args: ['spice4qucs.cir'], cwd: '/home/web_user/QucsWorkspace/spice4qucs', files });
    const errors = (r.output ?? r.stdout + r.stderr).split('\n').filter((l) => ERROR.test(l));
    const outputs = Object.keys(r.files).length;
    if (r.exitCode !== 0 || r.exitStatus === 'crash') status = 'fail';
    else if (errors.length) status = 'warn';
    else if (!outputs) status = 'no-output';
    detail = `${errors.slice(0, 2).join(' | ')} [${outputs} output file(s)]`.trim();
  } catch (e) {
    status = 'fail';
    detail = String(e);
  }
  console.log([rel, status, detail].join('\t'));
}
ng.terminate();
