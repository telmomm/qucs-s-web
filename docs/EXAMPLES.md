# Demo examples (File > Examples)

**File > Examples** opens a folder of ready-to-simulate schematics, as on
desktop Qucs-S. They are the upstream Qucs-S 26.1.1 ngspice examples that
run with ngspice-wasm: 106 schematics, including 96 demos with analyses. The
other 10 are subcircuits or symbols that the demos use.

## Where they come from
- Source: `upstream/qucs_s/examples/ngspice` and
  `upstream/qucs_s/examples/templates_ngspice` of the pinned Qucs-S checkout
  (`toolchain.lock`). They are part of Qucs-S and are distributed under its
  licence, GPL-2.0-or-later (`upstream/qucs_s/COPYING`).
- The curated list is in `cmake/modules/QucsWebExamples.cmake`. Configuring
  the build copies the selected files into `<build>/web-examples`, and the
  build preloads that folder at `/share/qucs-s/examples-dist`. That adds
  about 410 KB, uncompressed, to `qucs-s.data`.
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
Every upstream example was netlisted by Qucs-S 26.1.1 for ngspice and run
with ngspice-wasm, using `scripts/screen-examples.mjs` (see *Re-screening*).

| Left out | Reason |
|---|---|
| `examples/qucsator`, `examples/xyce` | Other simulators, which are not in the browser |
| `examples/Postprocessing`, `examples/external_interface`, `examples/symbols` | Need external programs, or are not simulations |
| `ngspice/Digital`, `ngspice/XSPICE_CM` | Need XSPICE (digital gates, code models) |
| `ngspice/General Electronics/555timer_osc.sch` | The TLC555 model uses an XSPICE switch (`a` device) |
| `ngspice/RF/Mixers/gilbert.sch` | XSPICE magnetics (`lcouple`, `core`) |
| `templates_ngspice/*OpAmp*.sch`, `AC_TRAN_Active_Filter_analysis.sch` | The generic op-amp model uses `POLY` sources, which need XSPICE |
| `ngspice/OpenVAF` | Verilog-A through OSDI: native code cannot be loaded in a browser |
| `ngspice/Devices/MESFETs/test*.sch` | The netlist is empty: the MESFET library parts have no SPICE model |
| `ngspice/Devices/XTAL/XTAL.sch`, `Devices/single_phase_transformer.sch`, `Miscellaneous/time_resistor.sch` | The netlist is invalid with desktop ngspice too (undefined parameter, malformed inductor lines) |
| `ngspice/RF/Amplifiers/Distortion simulations/Distortion.sch` | ngspice 47 reads the vector name `h2.out` as plot `h2`, so the `write` fails. ngspice 44 accepted it. |

The XSPICE exclusions will come back once ngspice-wasm includes XSPICE (see
`ngspice-wasm/docs/LIMITATIONS.md`).

## Re-screening (after an upstream or ngspice bump)
You need a native Qucs-S build (docs/BUILDING.md) and `ngspice-wasm/dist`:

```bash
node scripts/screen-examples.mjs <path to native qucs-s> upstream/qucs_s/examples/ngspice
node scripts/screen-examples.mjs <path to native qucs-s> upstream/qucs_s/examples/templates_ngspice
```

`ok` means the example ran and wrote results. `no-output` is a subcircuit or
symbol. `warn` and `fail` show the first ngspice messages. Update the
exclusion list in `cmake/modules/QucsWebExamples.cmake` to match.
