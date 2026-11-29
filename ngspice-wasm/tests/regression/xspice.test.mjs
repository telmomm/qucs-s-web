// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// XSPICE: event-driven simulation and the statically linked code models
// (patch 0004, src/bindings/codemodels.c). Each expected value was checked
// against a native ngspice-44.2 (Homebrew, with its .cm libraries) running
// the same netlist; the 555 test compares with a native ngspice-47.
//
// Run: npm test (after emscripten/build.sh)

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { NgspiceWasm } from '../../dist/api/ngspice-wasm.mjs';
import { parseRaw } from '../helpers/rawfile.mjs';

const WORKDIR = '/home/web_user/QucsWorkspace/spice4qucs';
const ngspice = new NgspiceWasm({ timeoutMs: 120_000 });
after(() => ngspice.terminate());

const run = (netlist, name = 'xspice.cir') => ngspice.runBatch({
  args: ['-b', name], cwd: WORKDIR, files: { [name]: netlist },
});

// Lines "<tag> <fields...>" echoed by the netlists below.
const echoed = (output, tag) => output.split('\n')
  .filter((l) => l.startsWith(`${tag} `)).map((l) => l.trim().split(/\s+/).slice(1));

test('spinit registers the built-in code model libraries', async () => {
  const r = await run(['code models', 'V1 1 0 1', 'R1 1 0 1', '.control', 'devhelp', 'op', '.endc', '.end'].join('\n'));
  assert.equal(r.exitCode, 0, r.output);
  assert.doesNotMatch(r.output, /Error opening code model/);
  // One model from each library: spice2poly, digital, analog, xtradev,
  // xtraevt, table, tlines.
  for (const m of ['spice2poly', 'd_and', 'd_dff', 'adc_bridge', 'aswitch', 'core',
    'real_gain', 'table2d', 'cpline']) {
    assert.match(r.output, new RegExp(`^\\s*${m}\\s`, 'm'), `${m} missing from devhelp`);
  }
});

test('a code model library that is not built in fails with a clear message', async () => {
  const r = await run(['user code model', 'R1 1 0 1', '.control',
    'codemodel /home/web_user/mylib.cm', 'op', '.endc', '.end'].join('\n'));
  assert.match(r.stderr, /Error opening code model "\/home\/web_user\/mylib\.cm": this WebAssembly build cannot load code model libraries at run time/);
  assert.match(r.stderr, /Built in: spice2poly\.cm digital\.cm analog\.cm xtradev\.cm xtraevt\.cm table\.cm tlines\.cm/);
});

test('digital gates: AND, OR, XOR, NAND, NOT truth tables through ADC/DAC bridges', async () => {
  const r = await run(`XSPICE digital gates: truth table
VA a 0 PULSE(0 5 1u 1n 1n 1u 2u)
VB b 0 PULSE(0 5 2u 1n 1n 2u 4u)
aadc [a b] [da db] adc
.model adc adc_bridge(in_low=2.5 in_high=2.5)
aand [da db] dand and1
.model and1 d_and(rise_delay=1n fall_delay=1n)
aor [da db] dor or1
.model or1 d_or(rise_delay=1n fall_delay=1n)
axor [da db] dxor xor1
.model xor1 d_xor(rise_delay=1n fall_delay=1n)
anand [da db] dnand nand1
.model nand1 d_nand(rise_delay=1n fall_delay=1n)
anot da dnota not1
.model not1 d_inverter(rise_delay=1n fall_delay=1n)
adac [dand dor dxor dnand dnota] [vand vor vxor vnand vnota] dac
.model dac dac_bridge(out_low=0 out_high=5)
.control
tran 10n 4u
foreach g vand vor vxor vnand vnota
  foreach t 0.5u 1.5u 2.5u 3.5u
    meas tran x find v($g) at=$t
    echo "TT $g $t $&x"
  end
end
.endc
.end
`);
  assert.equal(r.exitCode, 0, r.output);
  // (A, B) = (0,0) (1,0) (0,1) (1,1) at 0.5, 1.5, 2.5, 3.5 us.
  const expected = {
    vand: [0, 0, 0, 1], vor: [0, 1, 1, 1], vxor: [0, 1, 1, 0],
    vnand: [1, 1, 1, 0], vnota: [1, 0, 1, 0],
  };
  const rows = echoed(r.output, 'TT');
  assert.equal(rows.length, 20, r.output);
  for (const [g, t, v] of rows) {
    const k = ['0.5u', '1.5u', '2.5u', '3.5u'].indexOf(t);
    assert.equal(Number(v), 5 * expected[g][k], `${g} at ${t}`);
  }
});

test('d flip-flops: 3-bit ripple counter counts clock edges modulo 8', async () => {
  const r = await run(`XSPICE d flip-flops: 3-bit ripple counter
Vclk clk 0 PULSE(0 5 0.5u 1n 1n 0.5u 1u)
aclk [clk] [dclk] adc
.model adc adc_bridge(in_low=2.5 in_high=2.5)
a0 nq0 dclk null null q0 nq0 dff
a1 nq1 nq0 null null q1 nq1 dff
a2 nq2 nq1 null null q2 nq2 dff
.model dff d_dff(clk_delay=10n set_delay=10n reset_delay=10n ic=0)
adac [q0 q1 q2] [v0 v1 v2] dac
.model dac dac_bridge(out_low=0 out_high=1)
.control
tran 10n 10u
let count = v(v0) + 2*v(v1) + 4*v(v2)
foreach t 0.2u 1.2u 2.2u 3.2u 4.2u 5.2u 6.2u 7.2u 8.2u 9.2u
  meas tran x find count at=$t
  echo "CNT $t $&x"
end
.endc
.end
`);
  assert.equal(r.exitCode, 0, r.output);
  const counts = echoed(r.output, 'CNT').map(([, v]) => Number(v));
  assert.deepEqual(counts, [0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
});

test('ADC/DAC bridges (thresholds, unknown state) and a POLY source (spice2poly)', async () => {
  const r = await run(`XSPICE ADC/DAC bridges and a POLY source
Vin in 0 PWL(0 0 5u 5)
aadc [in] [d] adc
.model adc adc_bridge(in_low=2 in_high=3 rise_delay=1n fall_delay=1n)
adac [d] [out] dac
.model dac dac_bridge(out_low=0.5 out_high=4.5 out_undef=2.5 t_rise=10n t_fall=10n)
Ep p 0 POLY(2) in 0 out 0 1 2 0 0 0.5
.control
tran 10n 5u
foreach t 1u 1.99u 2.5u 2.99u 3.1u 4.5u
  meas tran x find v(out) at=$t
  meas tran y find v(p) at=$t
  meas tran z find v(in) at=$t
  echo "BR $t $&z $&x $&y"
end
meas tran tup when v(out)=3.5 rise=1
echo "TUP $&tup"
.endc
.end
`);
  assert.equal(r.exitCode, 0, r.output);
  const rows = echoed(r.output, 'BR').map((f) => f.slice(1).map(Number));
  // Below 2 V: low (0.5 V); 2..3 V: unknown (2.5 V); above 3 V: high (4.5 V).
  assert.deepEqual(rows.map(([, out]) => out), [0.5, 0.5, 2.5, 2.5, 4.5, 4.5]);
  for (const [vin, out, p] of rows) {
    const want = 1 + 2 * vin + 0.5 * vin * out;
    assert.ok(Math.abs(p - want) < 1e-6 * Math.abs(want), `POLY: ${p} vs ${want} at v(in)=${vin}`);
  }
  // The input crosses 3 V at 3 us; native ngspice: 3.0123e-06 s.
  const [[tup]] = echoed(r.output, 'TUP');
  assert.ok(Math.abs(Number(tup) - 3.0123e-6) < 2e-9, `t(out = 3.5 V) = ${tup}`);
});

// The Qucs-S example examples/ngspice/General Electronics/555timer_osc.sch:
// a TLC555 (TI model, adapted for ngspice by Holger Vogt; its discharge
// switch is an XSPICE `aswitch`) in an astable circuit. The model is taken
// from the Qucs-S library in the upstream checkout; the circuit lines are
// those Qucs-S 26.1.1 writes for the example, run for 20 ms instead of 5.
//
// The operating point of this circuit does not converge (gmin and source
// stepping fail, natively too) and ngspice falls back to a pseudo-transient
// operating point. Its result depends on rounding, so the first cycles
// differ between builds: in the 5 ms of the example the edges of native
// ngspice-47 and ngspice-wasm are up to 0.8 ms apart, because the CONT pin
// (10 nF) starts from a different voltage (native 0.34 V, WASM 1.78 V) and
// settles to 2/3 Vcc within a few ms. The steady oscillation is the same:
// compared here.
const LIB_555 = new URL('../../../upstream/qucs_s/library/555_timer.lib', import.meta.url);

test('555 astable with the TI TLC555 model (XSPICE switch): steady state matches native ngspice-47', {
  skip: existsSync(LIB_555) ? false : 'upstream/qucs_s not checked out',
}, async () => {
  const lib = readFileSync(LIB_555, 'utf8');
  const comp = lib.slice(lib.indexOf('<Component TLC555ng>'));
  const model = comp.slice(comp.indexOf('<Spice>') + 7, comp.indexOf('</Spice>'));
  const netlist = `* 555 timer astable (Qucs-S example 555timer_osc.sch)
${model}
V1 _net0 0 DC 5
R3 _net1 _net0  1K tc1=0.0 tc2=0.0
R2 _net2 _net1  5K tc1=0.0 tc2=0.0
C1 0 _net3  0.01U
XSUB1 0 _net2 _net3 _net2 _net0 out _net1 _net0 0 n555_timer_TLC555ng
R1 out _net0  4.7K tc1=0.0 tc2=0.0
C2 0 _net2  0.22U

.control

tran 2.5e-06 0.02 0
write spice4qucs.tr1.plot v(out) v(_net3)
destroy all
reset

exit
.endc
.END
`;
  const r = await ngspice.runBatch({ args: ['spice4qucs.cir'], cwd: WORKDIR, files: { 'spice4qucs.cir': netlist } });
  assert.equal(r.exitCode, 0, r.output);
  assert.match(r.output, /Reducing trtol to 1 for xspice 'A' devices/);
  const [plot] = parseRaw(r.files['spice4qucs.tr1.plot']);
  const t = plot.data.time;
  const v = plot.data['v(out)'];
  const edges = [];
  for (let i = 1; i < t.length; i++) {
    if ((v[i - 1] < 2.5) !== (v[i] < 2.5)) {
      edges.push(t[i - 1] + (2.5 - v[i - 1]) / (v[i] - v[i - 1]) * (t[i] - t[i - 1]));
    }
  }
  // Native ngspice-47 (same tarball, built with --enable-xspice on macOS),
  // last cycles of a 30 ms run: high 1.342 ms, low 1.048 ms; CONT 3.333 V.
  // Tolerance 1 % (time steps differ between builds).
  const last = edges.slice(-5);
  assert.ok(edges.length >= 14, `only ${edges.length} edges`);
  const halves = last.slice(1).map((e, i) => e - last[i]);
  const high = v[t.findIndex((x) => x > (last[3] + last[4]) / 2)] > 2.5;
  const [a, b] = high ? [halves[3], halves[2]] : [halves[2], halves[3]];   // [high, low]
  assert.ok(Math.abs(a - 1.342e-3) < 0.01 * 1.342e-3, `high phase ${a} s`);
  assert.ok(Math.abs(b - 1.048e-3) < 0.01 * 1.048e-3, `low phase ${b} s`);
  assert.ok(Math.abs(plot.data['v(_net3)'].at(-1) - 5 * 2 / 3) < 0.01);
  assert.ok(Math.max(...v) > 4.9 && Math.min(...v) < 0.1);
});
