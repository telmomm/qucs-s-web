#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Measures the local simulation limits documented in docs/COMPATIBILITY.md
// ("Local limits"): run time and peak WebAssembly memory of ngspice-wasm and
// qucsator-wasm for growing transient netlists, and what happens at the
// 4 GB memory ceiling (MAXIMUM_MEMORY).
//
// Runs the engines in Node (same .wasm as the browser, V8 like Chromium),
// on the main thread, a fresh instance per run. Peak memory is the size of
// the instance's linear memory after the run (it only grows).
//
//   node scripts/measure-limits.mjs [quick|full|ceiling]
//
// quick (default): a few seconds per engine. full: up to 10^6 points.
// ceiling: ngspice allocates up to the 4 GB limit (needs about 4 GB of free RAM).
// Needs ngspice-wasm/dist and qucsator-wasm/dist.
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { NgspiceEngine } = await import(path.join(root, 'ngspice-wasm/dist/runtime/engine.mjs'));
const { QucsatorEngine } = await import(path.join(root, 'qucsator-wasm/dist/runtime/engine.mjs'));
const mode = process.argv[2] ?? 'quick';

// Capture the memory of the instance each engine creates.
let lastMemory = null;
const instantiate = WebAssembly.instantiate;
WebAssembly.instantiate = async (...args) => {
  const r = await instantiate.apply(WebAssembly, args);
  const instance = r.instance ?? r;
  lastMemory = Object.values(instance.exports).find((e) => e instanceof WebAssembly.Memory) ?? null;
  return r;
};
const MB = (b) => (b / 1048576).toFixed(0);

// RC ladder: a 1 kHz sine source driving `stages` RC sections, 1 ms.
function ngspiceLadder(stages, points) {
  const stop = 1e-3;
  const lines = ['* RC ladder', 'V1 n0 0 DC 0 SIN(0 1 1K)'];
  for (let i = 1; i <= stages; i++) {
    lines.push(`R${i} n${i - 1} n${i} 100`, `C${i} n${i} 0 1N`);
  }
  // As Qucs-S writes it (ngspice.cpp): ASCII output of every node.
  lines.push('.control', 'set filetype=ascii', `tran ${stop / points} ${stop} 0 ${stop / points}`,
    'write spice4qucs.tr1.plot all', 'destroy all', 'reset', 'exit', '.endc', '.END');
  return lines.join('\n') + '\n';
}

function qucsatorLadder(stages, points) {
  const lines = ['# RC ladder', 'Vac:V1 n0 gnd U="1 V" f="1 kHz" Phase="0" Theta="0"'];
  for (let i = 1; i <= stages; i++) {
    lines.push(`R:R${i} n${i - 1} n${i} R="100" Temp="26.85" Tc1="0.0" Tc2="0.0" Tnom="26.85"`,
      `C:C${i} n${i} gnd C="1 nF" V="0"`);
  }
  lines.push(`.TR:TR1 Type="lin" Start="0" Stop="1 ms" Points="${points + 1}" IntegrationMethod="Trapezoidal" Order="2" InitialStep="1 ns" MinStep="1e-16" MaxIter="150" reltol="0.001" abstol="1 pA" vntol="1 uV" Temp="26.85" LTEreltol="1e-3" LTEabstol="1e-6" LTEfactor="1" Solver="CroutLU" relaxTSR="no" initialDC="yes" MaxStep="0"`);
  return lines.join('\n') + '\n';
}

async function runNgspice(engine, netlist) {
  const t0 = performance.now();
  const r = await engine.runBatch({ args: ['-b', 'spice4qucs.cir'], cwd: '/work', files: { 'spice4qucs.cir': netlist } });
  const ms = performance.now() - t0;
  const out = Object.values(r.files).reduce((n, b) => n + b.length, 0);
  return { ok: r.exitCode === 0 && r.exitStatus === 'normal', ms, mem: lastMemory?.buffer.byteLength ?? 0, out, r };
}

async function runQucsator(engine, netlist) {
  const t0 = performance.now();
  const r = await engine.runBatch({ args: ['-b', '-i', '/work/net.txt', '-o', '/work/out.dat'], cwd: '/work',
    files: { '/work/net.txt': netlist }, outputs: ['/work/out.dat'] });
  const ms = performance.now() - t0;
  const out = r.files['/work/out.dat']?.length ?? 0;
  return { ok: r.exitCode === 0 && r.exitStatus === 'normal', ms, mem: lastMemory?.buffer.byteLength ?? 0, out, r };
}

console.log(`# ${os.cpus()[0].model}, ${MB(os.totalmem())} MB RAM, Node ${process.version}, ${mode}`);
const ngspice = await NgspiceEngine.create();
const qucsator = await QucsatorEngine.create();

if (mode === 'ceiling') {
  // ngspice vectors are arrays of doubles: 8 bytes per element.
  // `let` keeps temporary copies, so a vector needs a few times its size;
  // the last steps cannot fit in 4 GB and show how a run ends there.
  for (const millions of [50, 100, 150, 200, 250]) {
    const net = `* ceiling\nR1 1 0 1\n.control\nlet a = vector(${millions}e6)\nprint length(a)\n.endc\n.END\n`;
    const r = await runNgspice(ngspice, net);
    // No analysis in this netlist: batch ngspice exits 1 ("no simulations
    // run"), so success is the printed length.
    const ok = r.r.exitStatus === 'normal' && /length\(a\)\s*=\s*\d/.test(r.r.stdout);
    const tail = (r.r.stderr || r.r.stdout).trim().split('\n').slice(-1)[0];
    console.log(`ngspice\tvector ${millions}M doubles (${millions * 8} MB)\t${ok ? 'ok' : `${r.r.exitStatus} exit ${r.r.exitCode}`}\t${MB(r.mem)} MB\t${(r.ms / 1000).toFixed(1)} s\t${tail}`);
    if (!ok) break;
  }
  process.exit(0);
}

const cases = mode === 'full'
  ? [[10, 1e3], [10, 1e4], [10, 1e5], [10, 1e6], [100, 1e3], [100, 1e4], [100, 1e5], [1000, 1e3]]
  : [[10, 1e3], [10, 1e4], [100, 1e3], [100, 1e4]];
console.log('engine\tstages\tpoints\ttime s\tus/point\tpeak MB\toutput MB');
for (const [name, run, ladder] of [['ngspice', (n) => runNgspice(ngspice, n), ngspiceLadder],
  ['qucsator', (n) => runQucsator(qucsator, n), qucsatorLadder]]) {
  for (const [stages, points] of cases) {
    // Qucsator's default dense LU solver: 1000 stages take over 25 minutes.
    if (name === 'qucsator' && stages >= 1000) continue;
    const r = await run(ladder(stages, points));
    if (!r.ok) {
      console.log(`${name}\t${stages}\t${points}\tFAILED\t${(r.r.stderr || r.r.stdout).trim().split('\n').slice(-2).join(' | ')}`);
      continue;
    }
    console.log([name, stages, points, (r.ms / 1000).toFixed(2), (r.ms * 1000 / points).toFixed(1), MB(r.mem), (r.out / 1048576).toFixed(1)].join('\t'));
  }
}
