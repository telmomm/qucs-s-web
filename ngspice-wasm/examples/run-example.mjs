#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Run an example netlist with ngspice-wasm, the way Qucs-S runs ngspice:
//   cwd = work directory, argv = ["spice4qucs.cir"], stdin not a terminal.
//
// Usage: node examples/run-example.mjs examples/ac [--out DIR]
// Requires a build (emscripten/build.sh) so that dist/ exists.

import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NgspiceWasm } from '../dist/api/ngspice-wasm.mjs';

const [dirArg, ...rest] = process.argv.slice(2);
if (!dirArg) {
  console.error('usage: run-example.mjs <example-dir> [--out DIR]');
  process.exit(2);
}
const outIdx = rest.indexOf('--out');
const outDir = outIdx >= 0 ? resolve(rest[outIdx + 1]) : null;

const dir = resolve(dirArg);
const files = {};
for (const name of await readdir(dir)) {
  if (name.endsWith('.cir') || name === '.spiceinit') files[name] = await readFile(join(dir, name));
}

const ngspice = new NgspiceWasm();
try {
  const r = await ngspice.runBatch({
    args: ['spice4qucs.cir'],
    cwd: '/home/web_user/QucsWorkspace/spice4qucs',
    files,
  });
  process.stdout.write(r.output);
  console.log(`\nexit code ${r.exitCode} (${r.exitStatus}), ${r.durationMs.toFixed(1)} ms`);
  for (const [name, bytes] of Object.entries(r.files)) {
    console.log(`  output file ${name}: ${bytes.byteLength} bytes`);
    if (outDir) {
      await mkdir(outDir, { recursive: true });
      await writeFile(join(outDir, name), bytes);
    }
  }
  process.exitCode = r.exitCode;
} finally {
  ngspice.terminate();
}
