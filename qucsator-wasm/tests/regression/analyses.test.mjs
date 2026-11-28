// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Regression tests: every analysis family on netlists written by desktop
// Qucs-S 26.1.1 from upstream example schematics (examples/<case>/), run
// through the public worker API as Qucs-S runs qucsator_rf, and compared
// with reference.dat from a native qucsator_rf built from the same source
// (examples/make-references.sh).
//
// Run: npm test (after emscripten/build.sh)

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { QucsatorWasm } from '../../dist/api/qucsator-wasm.mjs';
import { parseQucsDataset, compareDatasets } from '../helpers/dataset.mjs';

const example = (name, file) => readFile(new URL(`../../examples/${name}/${file}`, import.meta.url), 'utf8');

const qucsator = new QucsatorWasm({ timeoutMs: 120_000 });
after(() => qucsator.terminate());

// Same arguments and absolute paths as Qucs-S (dialogs/simmessage.cpp).
const CACHE = '/home/web_user/.cache/qucs-s';
const DOC = '/home/web_user/QucsWorkspace/project';
const runLikeQucs = (netlist) => qucsator.runBatch({
  args: ['-b', '-g', '-i', `${CACHE}/netlist.txt`, '-o', `${DOC}/result.dat`],
  cwd: CACHE,
  files: { [`${CACHE}/netlist.txt`]: netlist },
  outputs: [`${DOC}/result.dat`],
});

// [case, tolerances, a variable that must be present]. The WebAssembly and
// native builds use the same source and compiler family; they differ in the
// C math library, so results agree to rounding, amplified by iterative
// solvers (Newton, harmonic balance, adaptive time steps).
const CASES = [
  ['sparam_wilkinson', { rtol: 1e-9, atol: 1e-12 }, 'S[2,1]'],
  ['sparam_microstrip_coupler', { rtol: 1e-9, atol: 1e-12 }, 'S[2,1]'],
  ['sparam_noise_fet', { rtol: 1e-9, atol: 1e-12 }, 'Fmin'],
  ['ac_active_lowpass', { rtol: 1e-9, atol: 1e-12 }, 'acfrequency'],
  // DC sweep down to picoampere currents: the solver's own convergence
  // tolerances (reltol 1e-3, abstol 1 pA, .DC defaults) are the bound; Beta
  // (Ic/Ib) at the lowest bias point differs by 8e-4 relative.
  ['dc_bjt_gummel', { rtol: 1e-3, atol: 1e-12 }, 'Ic'],
  ['tran_buck_converter', { rtol: 1e-6, atol: 1e-9 }, 'time'],
  ['hb_diode', { rtol: 1e-6, atol: 1e-12 }, 'hbfrequency'],
];

for (const [name, tol, variable] of CASES) {
  test(`${name}: matches native qucsator_rf`, async () => {
    const r = await runLikeQucs(await example(name, 'netlist.txt'));
    assert.equal(r.exitStatus, 'normal', r.output);
    assert.equal(r.exitCode, 0, r.output);
    const dat = r.files[`${DOC}/result.dat`];
    assert.ok(dat, `dataset missing; got ${Object.keys(r.files)}`);
    const web = parseQucsDataset(new TextDecoder().decode(dat));
    const ref = parseQucsDataset(await example(name, 'reference.dat'));
    assert.ok(variable in ref.variables, `${variable} not in the reference`);
    assert.deepEqual(Object.keys(web.variables).sort(), Object.keys(ref.variables).sort());
    assert.deepEqual(compareDatasets(web, ref, tol), []);
  });
}
