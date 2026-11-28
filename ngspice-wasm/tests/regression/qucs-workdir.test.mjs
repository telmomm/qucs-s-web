// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// The Qucs-S GUI work-directory pattern (extsimkernels/ngspice.cpp):
//  - spice4qucs.cir with an absolute .INCLUDE of ngspice_mathfunc.inc,
//  - a .spiceinit in the work directory (compatibility mode),
//  - several analyses in one .control block, each `write`/`print`ing into
//    files named spice4qucs.<sim>.* in the work directory,
//  - the "DC OP only" variant (set filetype=ascii, print all > *.dc_op).
// Every output file must come back in result.files with its relative name.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { NgspiceWasm } from '../../dist/api/ngspice-wasm.mjs';
import { parseRaw } from '../helpers/rawfile.mjs';

const WORKDIR = '/home/web_user/QucsWorkspace/spice4qucs';
// Where the Qucs-S Web build ships the include (any absolute path works).
const MATHFUNC = '/qucs-s/share/qucs-s/xspice_cmlib/include/ngspice_mathfunc.inc';
// Same content as upstream qucs/extsimkernels/xspice/include/ngspice_mathfunc.inc
const MATHFUNC_INC = `* Ngspice functions

.func limexp(x) {x<80.0?exp(x):exp(80)*(x-80)}
.func step(x) {u(x)}
.func stp(x)  {u(x)}
`;

const ngspice = new NgspiceWasm({ timeoutMs: 60_000 });
after(() => ngspice.terminate());

test('multi-analysis netlist: every output file comes back from the work directory', async () => {
  const netlist = `* Qucs 26.1.1  multi.sch
.INCLUDE "${MATHFUNC}"
V1 in 0 DC 1 AC 1
R1 in out  {limexp(0)*1k}
C1 0 out  100N
B1 b 0 V = step(1)
R3 b 0 1k

.control

op
print v(in) v(out) v(b) > spice4qucs.dc1.ngspice.dc.print
destroy all
reset

ac dec 10 10 100k
write spice4qucs.ac1.plot v(in) v(out)
destroy all
reset

tran 1e-05 0.001 0
write spice4qucs.tr1.plot v(in) v(out)
destroy all
reset

exit
.endc
.END
`;
  const r = await ngspice.runBatch({
    args: ['spice4qucs.cir'],
    cwd: WORKDIR,
    files: {
      'spice4qucs.cir': netlist,
      '.spiceinit': 'set ngbehavior=ltpsa\n\n',
      [MATHFUNC]: MATHFUNC_INC,
    },
  });
  assert.equal(r.exitCode, 0, r.output);
  // .spiceinit in cwd was read (desktop ngspice prints the same note).
  assert.match(r.stdout, /Compatibility modes selected: ps lt a/);
  assert.deepEqual(Object.keys(r.files).sort(), [
    'spice4qucs.ac1.plot',
    'spice4qucs.dc1.ngspice.dc.print',
    'spice4qucs.tr1.plot',
  ]);
  for (const bytes of Object.values(r.files)) assert.ok(bytes instanceof Uint8Array);
  const dc = new TextDecoder().decode(r.files['spice4qucs.dc1.ngspice.dc.print']);
  assert.match(dc, /v\(b\) = 1\.000000e\+00/); // step(1) from the include
  const [ac] = parseRaw(r.files['spice4qucs.ac1.plot']);
  assert.equal(ac.variables.length, 3);
  assert.equal(ac.data.frequency.re.length, 41);
  const [tr] = parseRaw(r.files['spice4qucs.tr1.plot']);
  assert.ok(tr.data.time.length > 10);
});

test('DC-OP-only variant (ascii, print all > spice4qucs.cir.dc_op)', async () => {
  const netlist = `* Qucs 26.1.1  divider.sch
V1 in 0 DC 10
R1 in out  1K tc1=0.0 tc2=0.0
R2 0 out  3K tc1=0.0 tc2=0.0
.control
set filetype=ascii
op
print all > spice4qucs.cir.dc_op
destroy all
quit
.endc
.end
`;
  const r = await ngspice.runBatch({ args: ['spice4qucs.cir'], cwd: WORKDIR, files: { 'spice4qucs.cir': netlist } });
  assert.equal(r.exitCode, 0, r.output);
  const text = new TextDecoder().decode(r.files['spice4qucs.cir.dc_op']);
  assert.match(text, /^out = 7\.500000e\+00$/m);
  assert.match(text, /^v1#branch = -2\.50000e-03$/m);
});

test('ASCII raw output, files in subdirectories, and changed inputs are returned', async () => {
  const netlist = `* ascii
V1 in 0 DC 2
R1 in 0 1k
.control
set filetype=ascii
op
write results/op.raw all
echo changed > notes.txt
exit
.endc
.end
`;
  const r = await ngspice.runBatch({
    args: ['-b', 'n.cir'],
    cwd: '/work',
    files: {
      'n.cir': netlist,
      'results/.keep': new Uint8Array(0),
      'notes.txt': 'original\n',
      'unchanged.lib': new TextEncoder().encode('* untouched\n').buffer,
    },
  });
  assert.equal(r.exitCode, 0, r.output);
  assert.deepEqual(Object.keys(r.files).sort(), ['notes.txt', 'results/op.raw']);
  const raw = new TextDecoder().decode(r.files['results/op.raw']);
  assert.match(raw, /^Values:$/m);
  const [plot] = parseRaw(r.files['results/op.raw']);
  assert.equal(plot.data['v(in)'][0], 2);
  assert.equal(new TextDecoder().decode(r.files['notes.txt']), 'changed\n');
});
