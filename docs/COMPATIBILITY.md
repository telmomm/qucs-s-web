# Compatibility matrix

Status values: Pending · Works · Partial · Broken · Excluded. Each "Works" needs a test in `tests/`.

| Feature | Initial target | Status | Test | Notes |
|---|---|---|---|---|
| GUI start | Yes | **Works** (Edge, Firefox) | `tests/smoke/startup.spec.mjs` | M1. Opens straight into the main window (browser defaults seeded at start-up) |
| Schematic editor | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | M2: place, wire, properties dialog, undo/redo, zoom |
| Add components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Resistor placement verified by a screen-region change |
| Edit properties | Yes | Partial | `tests/smoke/editor.spec.mjs` | Modal dialog opens/cancels (Asyncify). Editing values not yet tested |
| Connect components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Wire tool between two resistors; undo/redo verified |
| Save schematic | Yes | **Works** (Edge) | `tests/smoke/persistence.spec.mjs`, `localfiles.spec.mjs` | Saves into browser storage. *Save to computer* puts a copy on the computer (save dialog in Chromium, download elsewhere). In Chromium, Save also writes back a file opened from the computer (File System Access API; tested with an in-page fake, the real picker is checked manually). Firefox typing: E15 |
| Open schematic | Yes | **Works** (Edge, Firefox) | `tests/smoke/localfiles.spec.mjs`, `persistence.spec.mjs` | *File > Open* reads files (several, or a .zip) from the computer; *Open from browser storage* is upstream's dialog |
| Interchange with desktop Qucs-S 26.1.1 | Yes | **Works** (Edge) | `tests/smoke/compat-desktop.spec.mjs` (needs `QUCS_S_DESKTOP`) | Same ngspice netlist both ways. Byte diffs: version header, `<View>`, marker format, one label offset (Q14) |
| Import/export project | Yes | Partial (Edge, Firefox) | `tests/smoke/files.spec.mjs` | Browser menu: upload a file, download a file, download a folder as .zip (byte-identical round trip). Uploading a .zip extracts a project safely. Chromium's native picker is tested manually only |
| Persistence across reload | Yes | **Works** (Edge) | `tests/smoke/persistence.spec.mjs` | IndexedDB (IDBFS, autoPersist), per browser profile. Persistent storage is requested at start-up (result shown in the Browser menu) |
| Unsaved-changes warning | Yes | **Works** (Chromium) | `tests/smoke/session.spec.mjs` | Closing or reloading the tab with modified documents asks for confirmation |
| Examples (File > Examples) | Yes | **Works** (Chromium) | `tests/smoke/examples.spec.mjs` | 96 upstream ngspice demos ([EXAMPLES.md](EXAMPLES.md)) |
| Component library | Evaluate | **Works** (open/save) | `compat-desktop.spec.mjs` | Palette renders. `library/` preloaded (3.8 MB). `555timer_osc.sch` round trip |
| External models (`.include` / `.lib`) | Evaluate | **Works** | `ngspice-wasm/tests`, `examples.spec.mjs` | Included files are sent to the engine with the netlist. Unknown model parameters only warn, as in native ngspice (ngspice-wasm patch 0003) |
| DC analysis | Yes (in browser) | **Works** | `tests/smoke/simulation.spec.mjs`, `ngspice-wasm/tests` | BJT DC sweep matches desktop within rtol 1e-4 |
| AC analysis | Yes (in browser) | **Works** | `tests/smoke/simulation.spec.mjs`, `ngspice-wasm/tests` | Passive filter matches desktop within rtol 1e-6 |
| Transient analysis | Yes (in browser) | **Works** | `tests/smoke/simulation.spec.mjs`, `ngspice-wasm/tests` | `RC_filter_FFT.sch` matches desktop: the waveform is interpolated at the desktop time points and agrees within 1e-4 of its peak (measured: 6e-6). FFT: same peak frequency; bins differ because ngspice-wasm has no FFTW (power-of-two padding) |
| Plots / diagrams | Yes | **Works** | `simulation.spec.mjs` screenshots | Diagrams on the schematic update after a run |
| Subcircuits | Evaluate | **Works** (open/save) | `compat-desktop.spec.mjs` | `example_sub_subcircuit.sch` |
| Printing | No (Qt WASM limitation) | Excluded | | Replace with PDF/SVG download |
| OSDI / Verilog-A models (`QLibrary`) | No | Excluded | | Q11 |
| Octave integration (*View > Octave Window*, dataset scripts) | Evaluate | **Works** (no plots) | `octave-wasm/tests`, `tests/smoke/octave.spec.mjs` | Q12. GNU Octave 10.3.0 in a Web Worker (`octave-wasm/`), loaded on first use (~24 MB compressed, 10-40 s to start). The dock's input line is Octave's stdin; `loadQucsDataSet`/`getQucsVariable` read datasets from browser storage. No graphics toolkit (`plot` fails), no FFTW (`fft` fails), no SuiteSparse, no Octave Forge packages, no `system()`. Disabled with an explanation in builds without `octave-wasm/dist` |
| Companion tools (Tools menu) | Yes | **Works** (Chromium) | `tests/smoke/tools.spec.mjs` | Filter, active filter, line calculation, attenuator, power combining, S-parameter viewer and RxCalc are built into the binary and open in-process (`adapters/tools/`). Matching circuit, text editor and Verilog-A module export are upstream in-process features. Filter synthesis → clipboard → paste verified |
| Tools > RF Layout | No | Excluded | `tests/smoke/tools.spec.mjs` | Separate desktop program (Qucs-RFLayout): menu entry disabled with an explanation |
| Tools > Data files converter | With Qucsator-RF | Excluded | `tests/smoke/tools.spec.mjs` | Runs `qucsconv_rf` (Qucsator-RF): disabled; the Qucsator-RF WebAssembly build does not ship the converter yet |
| Qucsator-RF engine (S-parameters, AC, DC, transient, harmonic balance, noise) | Yes (in browser) | **Works** | `qucsator-wasm/tests`, `tests/smoke/qucsator.spec.mjs` | Matches native Qucsator-RF (rtol 1e-9 linear, 1e-6 transient/HB). No run-time Verilog-A modules, digital simulation or ASCO |
| XSPICE (digital gates and flip-flops, ADC/DAC bridges, analog code models, file sources, magnetic cores, `POLY` sources) | Yes (in browser) | **Works** | `ngspice-wasm/tests/regression/xspice.test.mjs`, `tests/smoke/simulation.spec.mjs` (555 timer) | The seven standard code model libraries are linked into ngspice-wasm (`ngspice-wasm/docs/LIMITATIONS.md`). Truth tables, counter and bridges match native ngspice; the TLC555 oscillator settles to the same period as native ngspice-47 (1 %); its first cycles differ because its operating point does not converge (natively too). The flip-flop example, the Gilbert mixer and the op-amp templates match native ngspice 44.2 (edge timing only; 3e-3 and 5e-7 of peak). Other `.cm` libraries cannot be loaded (clear error); user C code models are not built (disabled upstream in Qucs-S 26.1.1 as well) |
| Xyce | Future | Not started | | |
| External scripts | Not by default | Excluded | | Security §12.3 |
| Hardware integration | Future / REMELEC | Excluded from core | | |

## Browsers
| Browser | Version | Status |
|---|---|---|
| Chromium-based | MS Edge (Playwright channel) | Works (M1) |
| Firefox | Playwright Firefox 1.57 (144) | Works. Automated input needs a pointerType shim (E14). Manual check in a real Firefox pending |
| Safari | — | After validation |
