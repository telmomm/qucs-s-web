#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Screens upstream Qucs-S examples for the browser (docs/EXAMPLES.md): every
// schematic is netlisted by a native Qucs-S build and the netlist is run with
// the in-browser engine (Node), with the files it includes. Prints one
// tab-separated line per schematic: path, status, details.
//
//   status ok         ran and wrote results
//          no-output  ran, no analysis (subcircuit or symbol: not a demo)
//          warn       ran with error messages in the output
//          fail       non-zero exit (XSPICE, OSDI, invalid netlist...)
//          netlist-fail  Qucs-S could not netlist it
//
// Usage: node scripts/screen-examples.mjs [--qucsator] <qucs-s binary> <examples dir> [work dir]
// Default: ngspice netlists run with ngspice-wasm (needs ngspice-wasm/dist).
// --qucsator: Qucsator netlists run with qucsator-wasm, as the Qucsator
// simulator choice does (needs qucsator-wasm/dist).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const qucsator = argv[0] === '--qucsator';
if (qucsator) argv.shift();
const [qucs, src, workArg] = argv;
if (!qucs || !src) {
  console.error('usage: screen-examples.mjs [--qucsator] <qucs-s binary> <examples dir> [work dir]');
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
const QUOTED = /"(\/[^"]+)"/g;   // what the launcher sends with a Qucsator netlist
const ERROR = /error|unknown|unable to find|could not find|not found|no such/i;

const netlist = (sch, out) => execFileSync(qucs, ['-n', '-i', sch, '-o', out, ...(qucsator ? [] : ['--ngspice'])],
  { cwd: path.dirname(sch), env: { ...process.env, QT_QPA_PLATFORM: 'offscreen' }, timeout: 60_000, stdio: 'pipe' });

// ngspice: run spice4qucs.cir in the Qucs-S work directory, with the files
// it includes.
async function runNgspice(engine, dir, net) {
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
  const r = await engine.runBatch({ args: ['spice4qucs.cir'], cwd: '/home/web_user/QucsWorkspace/spice4qucs', files });
  return { r, log: r.output ?? r.stdout + r.stderr, outputs: Object.keys(r.files).length };
}

// Qucsator: "qucsator_rf -b -g -i <netlist> -o <dataset>" with absolute
// paths, plus the files the netlist names (File="/..." of SPfile, Vfile...).
async function runQucsator(engine, cir, net) {
  const dataset = cir.replace(/\.txt$/, '.dat');
  const files = { [cir]: net };
  for (const m of net.matchAll(QUOTED)) {
    if (existsSync(m[1]) && statSync(m[1]).isFile()) files[m[1]] = readFileSync(m[1]);
  }
  const r = await engine.runBatch({ args: ['-b', '-g', '-i', cir, '-o', dataset], cwd: path.dirname(cir),
    files, outputs: [dataset] });
  const data = r.files[dataset] ? Buffer.from(r.files[dataset]).toString() : '';
  // Variables in the dataset (an empty one has only its header line).
  const outputs = data.split('\n').filter((l) => /^<(indep|dep) /.test(l)).length;
  return { r, log: r.stderr, outputs };
}

const engine = qucsator
  ? new (await import(path.join(root, 'qucsator-wasm/dist/api/qucsator-wasm.mjs'))).QucsatorWasm({ timeoutMs: 120_000 })
  : new (await import(path.join(root, 'ngspice-wasm/dist/api/ngspice-wasm.mjs'))).NgspiceWasm({ timeoutMs: 120_000 });
for (const sch of walk(work).sort()) {
  const rel = path.relative(work, sch);
  const cir = path.join(path.dirname(sch), qucsator ? '__screen.txt' : '__screen.cir');
  try {
    netlist(sch, cir);
  } catch (e) {
    console.log([rel, 'netlist-fail', String(e.stderr || e).split('\n')[0]].join('\t'));
    continue;
  }
  const net = readFileSync(cir, 'utf8');
  let status = 'ok';
  let detail = '';
  try {
    const { r, log, outputs } = qucsator
      ? await runQucsator(engine, cir, net)
      : await runNgspice(engine, path.dirname(sch), net);
    const errors = log.split('\n').filter((l) => ERROR.test(l));
    if (r.exitCode !== 0 || r.exitStatus === 'crash') status = 'fail';
    else if (errors.length) status = 'warn';
    else if (!outputs) status = 'no-output';
    const unit = qucsator ? 'dataset variable(s)' : 'output file(s)';
    detail = `${errors.slice(0, 2).join(' | ')} [${outputs} ${unit}]`.trim();
  } catch (e) {
    status = 'fail';
    detail = String(e);
  }
  console.log([rel, status, detail].join('\t'));
}
engine.terminate();
