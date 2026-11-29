#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Screens upstream Qucs-S examples for Xyce in the browser (docs/EXAMPLES.md):
// every schematic is simulated by a native Qucs-S build with its own Xyce
// driver (`qucs-s -n --run --xyce`: one Xyce run per analysis, then the
// conversion to a Qucs dataset, as in the GUI), where the `Xyce` it starts
// is xyce-wasm in Node (xyce-wasm/bin/Xyce). Prints one tab-separated line per
// schematic: path, status, details.
//
//   status ok         ran and the dataset has results
//          no-output  ran, no analysis (subcircuit or symbol: not a demo)
//          fail       Qucs-S or Xyce reported an error, or no dataset
//
// Usage: node scripts/screen-examples-xyce.mjs <qucs-s binary> <examples dir> [work dir]
// Needs xyce-wasm/dist (xyce-wasm/emscripten/build.sh). Uses Qucs-S's own
// work directory (S4Q_workdir) for the Xyce netlists, as the desktop does.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [qucs, src, workArg] = process.argv.slice(2);
if (!qucs || !src) {
  console.error('usage: screen-examples-xyce.mjs <qucs-s binary> <examples dir> [work dir]');
  process.exit(2);
}
const work = workArg || mkdtempSync(path.join(tmpdir(), 'qucs-s-web-xyce-examples-'));
cpSync(src, work, { recursive: true });
const env = {
  ...process.env,
  QT_QPA_PLATFORM: 'offscreen',
  // Qucs-S's default XyceExecutable is "Xyce", found on PATH.
  PATH: `${path.join(root, 'xyce-wasm/bin')}${path.delimiter}${process.env.PATH}`,
};

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = path.join(d, n);
  return statSync(p).isDirectory() ? walk(p) : (p.endsWith('.sch') ? [p] : []);
});
const ERROR = /error|fatal|failed|not found|timed out/i;

for (const sch of walk(work).sort()) {
  const rel = path.relative(work, sch);
  const dat = sch.replace(/\.sch$/, '.screen.dat');
  const r = spawnSync(qucs, ['-n', '--run', '--xyce', '-i', sch, '-o', dat],
    { cwd: path.dirname(sch), env, timeout: 900_000, encoding: 'utf8' });
  const log = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const text = existsSync(dat) ? readFileSync(dat, 'utf8') : '';
  const vars = (text.match(/^<(?:indep|dep) /gm) ?? []).length;
  const firstError = log.split('\n').find((l) => ERROR.test(l))?.trim().slice(0, 160) ?? '';
  let status;
  if (r.status !== 0 || r.error) status = 'fail';
  else if (vars > 0) status = firstError ? 'warn' : 'ok';
  else if (/No simulation found/i.test(log) || !firstError) status = 'no-output';
  else status = 'fail';
  console.log([rel, status, vars ? `${vars} variables` : '', firstError].join('\t'));
}
