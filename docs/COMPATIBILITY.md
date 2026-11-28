# Compatibility matrix

Status values: Pending · Works · Partial · Broken · Excluded. Each "Works" needs a test in `tests/`.

| Feature | Initial target | Status | Test | Notes |
|---|---|---|---|---|
| GUI start | Yes | **Works** (Edge, Firefox) | `tests/smoke/startup.spec.mjs` | M1. Opens straight into the main window (browser defaults seeded at start-up) |
| Schematic editor | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | M2: place, wire, properties dialog, undo/redo, zoom |
| Add components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Resistor placement verified by a screen-region change |
| Edit properties | Yes | Partial | `tests/smoke/editor.spec.mjs` | Modal dialog opens/cancels (Asyncify). Editing values not yet tested |
| Connect components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Wire tool between two resistors; undo/redo verified |
| Save schematic | Yes | **Works** (Edge) | `tests/smoke/persistence.spec.mjs` | Qt's Save As dialog over the virtual FS. Firefox: E15 |
| Open schematic | Yes | **Works** (Edge) | `tests/smoke/persistence.spec.mjs` | |
| Interchange with desktop Qucs-S 26.1.1 | Yes | **Works** (Edge) | `tests/smoke/compat-desktop.spec.mjs` (needs `QUCS_S_DESKTOP`) | Same ngspice netlist both ways. Byte diffs: version header, `<View>`, marker format, one label offset (Q14) |
| Import/export project | Yes | Partial (Edge, Firefox) | `tests/smoke/files.spec.mjs` | Browser menu: upload a file, download a file, download a folder as .zip (byte-identical round trip). Uploading a .zip extracts a project safely. Chromium's native picker is tested manually only |
| Persistence across reload | Yes | **Works** (Edge) | `tests/smoke/persistence.spec.mjs` | IndexedDB (IDBFS, autoPersist), per browser profile |
| Component library | Evaluate | **Works** (open/save) | `compat-desktop.spec.mjs` | Palette renders. `library/` preloaded (3.8 MB). `555timer_osc.sch` round trip |
| External models | Evaluate | Pending | | |
| DC analysis | Yes (in browser) | **Works** | `tests/smoke/simulation.spec.mjs`, `ngspice-wasm/tests` | BJT DC sweep matches desktop within rtol 1e-4 |
| AC analysis | Yes (in browser) | **Works** | `tests/smoke/simulation.spec.mjs`, `ngspice-wasm/tests` | Passive filter matches desktop within rtol 1e-6 |
| Transient analysis | Yes (in browser) | **Works** (engine) | `ngspice-wasm/tests` | RC step within 0.005. UI-level test pending |
| Plots / diagrams | Yes | **Works** | `simulation.spec.mjs` screenshots | Diagrams on the schematic update after a run |
| Subcircuits | Evaluate | **Works** (open/save) | `compat-desktop.spec.mjs` | `example_sub_subcircuit.sch` |
| Printing | No (Qt WASM limitation) | Excluded | | Replace with PDF/SVG download |
| OSDI / Verilog-A models (`QLibrary`) | No | Excluded | | Q11 |
| Octave integration | No | Excluded | | Q12 |
| Companion tools (Tools menu) | Later | **Works** (Chromium) | `tests/smoke/tools.spec.mjs` | Filter, active filter, line calculation, attenuator, power combining, S-parameter viewer and RxCalc are built into the binary and open in-process (`adapters/tools/`). Matching circuit, text editor and Verilog-A module export are upstream in-process features. Filter synthesis → clipboard → paste verified |
| Tools > RF Layout | No | Excluded | `tests/smoke/tools.spec.mjs` | Separate desktop program (Qucs-RFLayout): menu entry disabled with an explanation |
| Tools > Data files converter | With Qucsator-RF | Excluded | `tests/smoke/tools.spec.mjs` | Runs `qucsconv_rf` (Qucsator-RF): disabled until the Qucsator-RF WebAssembly build ships it |
| Qucsator-RF engine | Evaluate | Not started | | Q8 |
| XSPICE code models (digital, file sources, magnetic cores) | Later | Not started | | No `dlopen`/`cmpp` in WASM yet (`ngspice-wasm/docs/LIMITATIONS.md`) |
| Xyce | Future | Not started | | |
| External scripts | Not by default | Excluded | | Security §12.3 |
| Hardware integration | Future / REMELEC | Excluded from core | | |

## Browsers
| Browser | Version | Status |
|---|---|---|
| Chromium-based | MS Edge (Playwright channel) | Works (M1) |
| Firefox | Playwright Firefox 1.57 (144) | Works. Automated input needs a pointerType shim (E14). Manual check in a real Firefox pending |
| Safari | — | After validation |
