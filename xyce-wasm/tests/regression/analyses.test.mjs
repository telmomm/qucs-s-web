// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Regression tests: every analysis family Qucs-S drives Xyce with, on
// netlists written by desktop Qucs-S 26.1.1 from upstream example
// schematics (examples/<case>/), run through the public worker API as
// Qucs-S runs Xyce (`Xyce -a <netlist>` in the work directory), and compared
// file by file with what a native Xyce built from the same pinned sources
// writes (examples/make-references.sh).
//
// Run: npm test (after emscripten/build.sh)

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { XyceWasm } from '../../dist/api/xyce-wasm.mjs';
import { parseOutput, compareOutputs } from '../helpers/outputs.mjs';

const exampleUrl = (name, file) => new URL(`../../examples/${name}/${file}`, import.meta.url);

const xyce = new XyceWasm({ timeoutMs: 300_000 });
after(() => xyce.terminate());

// Qucs-S's work directory (QucsSettings.S4Qworkdir) in the browser.
const WORK = '/home/web_user/.cache/qucs-s/spice4qucs';

// [case, tolerances]. Same sources, same basic FFT; the native reference
// uses the platform BLAS/LAPACK and libm, so results agree to rounding,
// amplified by Newton iterations and adaptive time steps.
const CASES = [
  ['dc_bjt_param_sweep', { rtol: 1e-6, atol: 1e-15 }],
  ['ac_bessel_filter', { rtol: 1e-6, atol: 1e-12 }],
  ['tran_diode_clipper', { rtol: 1e-4, atol: 1e-9 }],
  ['hb_diode', { rtol: 1e-6, atol: 1e-12 }],
  ['noise_bjt_amplifier', { rtol: 1e-6, atol: 1e-20 }],
  ['sparam_lc_filter', { rtol: 1e-6, atol: 1e-12 }],
  ['sens_dc', { rtol: 1e-6, atol: 1e-12 }],
  ['sens_tran', { rtol: 1e-4, atol: 1e-9 }],
];

for (const [name, tol] of CASES) {
  test(`${name}: matches native Xyce`, async () => {
    const netlist = await readFile(exampleUrl(name, 'netlist.cir'), 'utf8');
    const r = await xyce.runBatch({
      args: ['-a', `${WORK}/netlist.cir`],
      cwd: WORK,
      files: { 'netlist.cir': netlist },
    });
    assert.equal(r.exitStatus, 'normal', r.output);
    assert.equal(r.exitCode, 0, r.output);
    const refs = await readdir(exampleUrl(name, 'reference/'));
    assert.ok(refs.length > 0, 'no reference files');
    assert.deepEqual(Object.keys(r.files).sort(), refs.sort());
    for (const f of refs) {
      const web = parseOutput(new TextDecoder().decode(r.files[f]));
      const ref = parseOutput(await readFile(exampleUrl(name, `reference/${f}`), 'utf8'));
      assert.ok(ref.numbers.length > 0, `${f}: no numbers in the reference`);
      assert.deepEqual(compareOutputs(web, ref, tol), [], f);
    }
  });
}
