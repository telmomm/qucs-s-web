# Demo examples (File > Examples)

**File > Examples** opens a folder of ready-to-simulate schematics, as on
desktop Qucs-S. They are the upstream Qucs-S 26.1.1 examples that run in the
browser:

- `ngspice/`, `templates_ngspice/`: 114 schematics that run with
  ngspice-wasm, including 104 demos with analyses. The other 10 are
  subcircuits or symbols that the demos use.
- `qucsator/`: 76 schematics that run with qucsator-wasm (Qucsator-RF),
  including 67 demos (S-parameters, AC, DC, transient, harmonic balance,
  noise). The other 9 are subcircuits. **Select Qucsator** in the simulator
  selector of the toolbar **before opening** one of them: the default
  simulator of the browser build is ngspice, and as on the desktop,
  Qucsator-only components are not loaded while Ngspice is selected.
- `xyce/`: 32 schematics that run with xyce-wasm, including 27 demos (DC and
  parameter sweeps, AC, transient, harmonic balance, S-parameters, DC and
  transient sensitivity, Xyce scripts, a diode PDE model). The other 5 are
  subcircuits. **Select Xyce** in the simulator selector before opening one
  of them, for the same reason.

For a short classroom activity with a prebuilt circuit, see the
[RC low-pass filter lab](labs/rc-low-pass.md).

## Where they come from
- Source: `upstream/qucs_s/examples/ngspice`,
  `upstream/qucs_s/examples/templates_ngspice` and
  `upstream/qucs_s/examples/qucsator` and `upstream/qucs_s/examples/xyce` of the pinned Qucs-S checkout
  (`toolchain.lock`). They are part of Qucs-S and are distributed under its
  licence, GPL-2.0-or-later (`upstream/qucs_s/COPYING`).
- The curated list is in `cmake/modules/QucsWebExamples.cmake`. Configuring
  the build copies the selected files into `<build>/web-examples`, and the
  build preloads that folder at `/share/qucs-s/examples-dist`. That adds
  about 410 KB (ngspice) plus 240 KB (Qucsator), uncompressed, to
  `qucs-s.data`. The Qucsator examples are only included when the build
  ships `qucsator-wasm/dist`, the Xyce examples only when it ships
  `xyce-wasm/dist`.
- The same commit also preloads `library/spicelibrary` at
  `/share/qucs-s/spicelibrary`, upstream's `SpiceLibDir`. Several SPICE
  components use those subcircuits: the relay (`spdt.cir`), the magnetic
  winding and core, the transformer and the coax line. Without them, the relay
  and magnetic core examples failed with "Could not find include file".

## How they work
- At start-up, `adapters/browser/qucsweb_startup.cpp` copies every example
  file you do not already have into `QucsWorkspace/examples`. Then it points
  upstream's examples folder, `/share/qucs-s/examples`, at that copy with a
  symbolic link.
- That means an opened example is an ordinary file in your browser storage.
  You can edit, save and simulate it. Results are written next to the
  schematic, for example `<name>.dat.ngspice`, and survive a reload.
- If you change an example and want the original back, delete it from
  `QucsWorkspace/examples` and reload the page. The missing file is copied
  again. Your other files there are left alone.
- To keep a copy of an example on your computer, use *Browser > Download
  file* (or the folder as a .zip).
- `tests/smoke/examples.spec.mjs` checks the whole path in Chromium. It
  confirms that the examples are seeded, opens two of them with File >
  Examples (`templates_ngspice/AC_Passive_analysis.sch` and
  `ngspice/Devices/diode.sch`), simulates them, and checks that the dataset
  is stored next to the schematic.

## What is left out, and why
Every upstream ngspice example was netlisted by Qucs-S 26.1.1 for ngspice
and run with ngspice-wasm, and every Qucsator example was netlisted for
Qucsator and run with qucsator-wasm, using `scripts/screen-examples.mjs`
(see *Re-screening*).

| Left out | Reason |
|---|---|
| `xyce/XyceDigital` | The netlists include `XyceDigital.lib` from a Windows path (`C:/QUCS-S 24.3.0/...`) that exists nowhere else, so they fail on the desktop too |
| `xyce/Xyce_Examples/09-Lorenz` | Includes op-amp and multiplier libraries from another user's home folder (`/users/russo/.qucs/user_lib`) |
| `qucsator/General Electronics/Waveform generation/sawtooth-discreet.sch` | Old diode property layout: Qucsator's netlist checker rejects it (`no such variable 'normal'`), as on the desktop |
| `qucsator/RF/Filters/filter_optimization.sch` | Needs ASCO optimisation, an external program |
| `qucsator/RF/Amplifiers/Distortion Simulation/Amp_Two_Tone.sch` | Native Qucsator-RF 1.0.7 fails too, after about 6 minutes ("Jacobian singular"); qucsator-wasm hit the 2-minute screening limit |
| `examples/Postprocessing`, `examples/external_interface`, `examples/symbols` | Need external programs, or are not simulations |
| `ngspice/XSPICE_CM` | A user C code model (`DiodeCap_prj`): Qucs-S 26.1.1 no longer builds them (its XSPICE CMbuilder is disabled upstream), and `testRFind.sch` gives an empty netlist on the desktop too |
| `ngspice/OpenVAF` | Verilog-A through OSDI: native code cannot be loaded in a browser |
| `ngspice/Devices/MESFETs/test*.sch` | The netlist is empty: the MESFET library parts have no SPICE model |
| `ngspice/Devices/XTAL/XTAL.sch`, `Devices/single_phase_transformer.sch`, `Miscellaneous/time_resistor.sch` | The netlist is invalid with desktop ngspice too (undefined parameter, malformed inductor lines) |
| `ngspice/RF/Amplifiers/Distortion simulations/Distortion.sch` | ngspice 47 reads the vector name `h2.out` as plot `h2`, so the `write` fails. ngspice 44 accepted it. |

Since ngspice-wasm includes XSPICE (`ngspice-wasm/docs/LIMITATIONS.md`), the
digital example (`ngspice/Digital/flip_flops_truth_tables.sch`), the 555
timer, the Gilbert mixer (XSPICE magnetics) and the five op-amp templates
(`POLY` sources) are included again (screened 2026-11-29: all `ok`).

## Re-screening (after an upstream or ngspice bump)
You need a native Qucs-S build (docs/BUILDING.md) and `ngspice-wasm/dist`:

```bash
node scripts/screen-examples.mjs <path to native qucs-s> upstream/qucs_s/examples/ngspice
node scripts/screen-examples.mjs <path to native qucs-s> upstream/qucs_s/examples/templates_ngspice
node scripts/screen-examples.mjs --qucsator <path to native qucs-s> upstream/qucs_s/examples/qucsator
node scripts/screen-examples-xyce.mjs <path to native qucs-s> upstream/qucs_s/examples/xyce
```

`screen-examples-xyce.mjs` needs `xyce-wasm/dist`: desktop Qucs-S runs its
own Xyce driver with `xyce-wasm/bin/Xyce` (xyce-wasm in Node) as `Xyce`.
The command line cannot screen the S-parameter examples: Qucs-S chooses the
S-parameter variable names from the desktop's default simulator setting,
which `--xyce` does not change, so the netlist asks Xyce for ngspice names.
The six S-parameter examples were netlisted, given the Xyce names (as the
browser writes them with Xyce selected) and run with xyce-wasm by hand
(2026-12-04: all ran; `s_param_lc_filter.sch` is also checked in the
browser by `tests/smoke/xyce.spec.mjs`).

`--qucsator` needs `qucsator-wasm/dist`. `ok` means the example ran and wrote
results. `no-output` is a subcircuit or symbol (with `--qucsator` a
subcircuit shows as `fail` with "no actions defined: nothing to do").
`warn` and `fail` show the first engine messages. Update the
exclusion list in `cmake/modules/QucsWebExamples.cmake` to match.
