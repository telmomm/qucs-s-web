# Compatibility matrix

Status values: Pending · Works · Partial · Broken · Excluded. Each "Works" needs a test in `tests/`.

| Feature | Initial target | Status | Test | Notes |
|---|---|---|---|---|
| GUI start | Yes | **Works** (Edge, Firefox) | `tests/smoke/startup.spec.mjs` | M1. Opens straight into the main window (browser defaults seeded at start-up) |
| Schematic editor | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | M2: place, wire, properties dialog, undo/redo, zoom |
| Add components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Resistor placement verified by a screen-region change |
| Edit properties | Yes | Partial | `tests/smoke/editor.spec.mjs` | Modal dialog opens/cancels (Asyncify). Editing values not yet tested |
| Connect components | Yes | **Works** (Edge, Firefox) | `tests/smoke/editor.spec.mjs` | Wire tool between two resistors; undo/redo verified |
| Save schematic | Yes | **Works** (Edge, stock Firefox) | `tests/smoke/persistence.spec.mjs`, `localfiles.spec.mjs`, `browser-ux.spec.mjs` | Saves into browser storage. A document without a name asks only for the name (no file dialog; `adapters/filesystem/qucsweb_savename.cpp`) and goes to the open project or `QucsWorkspace`. *Save to computer* puts a copy on the computer (save dialog in Chromium, download elsewhere). In Chromium, Save also writes back a file opened from the computer (File System Access API; tested with real file handles from the origin private file system; only the picker dialog itself needs a manual check, see "Manual checks"). Firefox: typing works in a stock Firefox; Playwright's own Firefox doubles keystrokes (E15, a test-driver artefact) |
| Open schematic | Yes | **Works** (Edge, Firefox) | `tests/smoke/localfiles.spec.mjs`, `persistence.spec.mjs` | *File > Open* reads files (several, or a .zip) from the computer; *Open from browser storage* is upstream's dialog |
| Interchange with desktop Qucs-S 26.1.1 | Yes | **Works** (Edge) | `tests/smoke/compat-desktop.spec.mjs` (needs `QUCS_S_DESKTOP`) | Same ngspice netlist both ways. Byte diffs: version header, `<View>`, marker format, one label offset (Q14) |
| Import/export project | Yes | Partial (Edge, Firefox) | `tests/smoke/files.spec.mjs` | Browser menu: upload a file, download a file, download a folder as .zip (byte-identical round trip). Uploading a .zip extracts a project safely. Chromium's native picker dialog: see "Manual checks" |
| Persistence across reload | Yes | **Works** (Edge, stock Firefox) | `tests/smoke/persistence.spec.mjs` | IndexedDB (IDBFS, autoPersist), per browser profile. Persistent storage is requested at start-up (result shown in the Browser menu) |
| Keyboard shortcuts | Yes | **Works** (Edge, Chromium, Firefox) | `tests/smoke/browser-ux.spec.mjs` | Ctrl+C/X/V in the schematic (Firefox and Safari: Qt 6.10 misses the `paste` event, forwarded by `web/runtime/qucs-web-keys.js`). Shortcuts the browser reserves (Ctrl+W, Ctrl+N, Ctrl+PgUp/PgDn, ...) also answer with Alt added (Ctrl+Alt+W for Wire); on macOS, where browsers also keep Cmd+Option+W, the Control key does it (Control+W: Qt's Meta+W is resent as Ctrl+W; Qt for WebAssembly ignores keyboard events made in JavaScript, so this is done in Qt); *View > Full Screen with Desktop Shortcuts* passes the originals in Chrome and Edge (Keyboard Lock API) |
| Unsaved-changes warning | Yes | **Works** (Chromium) | `tests/smoke/session.spec.mjs` | Closing or reloading the tab with modified documents asks for confirmation |
| Examples (File > Examples) | Yes | **Works** (Chromium) | `tests/smoke/examples.spec.mjs` | 104 upstream ngspice demos and 67 Qucsator demos ([EXAMPLES.md](EXAMPLES.md)); the Qucsator ones need the Qucsator simulator selected |
| Open a circuit from a link (`?example=`, `?open=`, `&sim=`) | Web only | Works | `tests/smoke/links.spec.mjs`, `tests/runtime/link-query.test.mjs` | Bundled examples (selecting Qucsator/Xyce from the folder) and https `.sch`/`.dpl`/`.zip` files on CORS-enabled servers such as GitHub ([user manual](user/links.md)) |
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
| Companion tools (Tools menu) | Yes | **Works** (Chromium) | `tests/smoke/tools.spec.mjs` | Filter, active filter, line calculation, attenuator, power combining, S-parameter viewer and RxCalc are built into the binary and open in-process (`adapters/tools/`). Matching circuit, text editor and Verilog-A module export are upstream in-process features. Filter synthesis → clipboard → *Edit > Paste* and *Ctrl+V* verified. Tool windows are `Qt::Tool` windows of the main window, so they stay above it (`tests/smoke/browser-ux.spec.mjs`); opening a tool that is already open raises it |
| Tools > RF Layout | No | Excluded | `tests/smoke/tools.spec.mjs` | Separate desktop program (Qucs-RFLayout): menu entry disabled with an explanation |
| Tools > Data files converter | With Qucsator-RF | **Works** (Chromium) | `tests/smoke/tools.spec.mjs`, `qucsator-wasm/tests/regression/converter.test.mjs` | `qucsconv_rf` is built into qucsator-wasm (`qucsconv.wasm`, 0.36 MB, loaded on first use) and run by the simulation launcher on files in browser storage: SPICE → Qucs library verified in the UI; Touchstone → dataset → CSV in Node. A *SPICE netlist* component under Qucsator still cannot convert (upstream waits for the process synchronously) |
| Qucsator-RF engine (S-parameters, AC, DC, transient, harmonic balance, noise) | Yes (in browser) | **Works** | `qucsator-wasm/tests`, `tests/smoke/qucsator.spec.mjs` | Matches native Qucsator-RF (rtol 1e-9 linear, 1e-6 transient/HB). No run-time Verilog-A modules, digital simulation or ASCO |
| XSPICE (digital gates and flip-flops, ADC/DAC bridges, analog code models, file sources, magnetic cores, `POLY` sources) | Yes (in browser) | **Works** | `ngspice-wasm/tests/regression/xspice.test.mjs`, `tests/smoke/simulation.spec.mjs` (555 timer) | The seven standard code model libraries are linked into ngspice-wasm (`ngspice-wasm/docs/LIMITATIONS.md`). Truth tables, counter and bridges match native ngspice; the TLC555 oscillator settles to the same period as native ngspice-47 (1 %); its first cycles differ because its operating point does not converge (natively too). The flip-flop example, the Gilbert mixer and the op-amp templates match native ngspice 44.2 (edge timing only; 3e-3 and 5e-7 of peak). Other `.cm` libraries cannot be loaded (clear error); user C code models are not built (disabled upstream in Qucs-S 26.1.1 as well) |
| Xyce engine (DC and sweeps, AC, transient, noise, S-parameters, harmonic balance, DC/transient sensitivity, Xyce scripts) | Evaluate | **Works** (serial) | `xyce-wasm/tests`, `tests/smoke/xyce.spec.mjs` | Xyce 7.10.0 + Trilinos 14.4.0 compiled to WebAssembly (`xyce-wasm/`, ADR-0016), loaded on the first Xyce run (6.7 MB compressed). Output files match a native Xyce built from the same sources (`xyce-wasm/tests/regression`). Not available: parallel Xyce (MPI: the launcher refuses `mpirun`, and the serial engine is the default), run-time plugins (Verilog-A through ADMS), Stokhos/ROL/Amesos2 features (`.PCE`, `.EMBEDDEDSAMPLING`), FFTW (Xyce's basic FFT is used). One thread: large circuits run slower than native |
| External scripts | Not by default | Excluded | | Security §12.3 |
| Hardware integration | Future / REMELEC | Excluded from core | | |

## Browsers
| Browser | Version | Status |
|---|---|---|
| Chromium-based | MS Edge (Playwright channel) | Works (M1) |
| Firefox | Stock Firefox 161 (WebDriver BiDi); Playwright Firefox 1.57 (144) | Works. Editor, save and persistence pass in a stock Firefox (`firefox-stock` project). Playwright's patched Firefox needs a pointerType shim (E14) and doubles typed characters (E15), so tests that type skip it |
| Safari | — | After validation |

## Local limits (in-browser simulation)

Simulation runs on the user's own CPU, in one Web Worker per engine, a fresh
WebAssembly instance per run. There is no server-side quota (ADR-0015); these
are the limits a user meets. Measured 2026-12-02 with
`node scripts/measure-limits.mjs full` and `... ceiling` on an Apple M2
(8 GB RAM), Node 23 (V8, the engine of Chromium browsers), the same
`ngspice.wasm` and `qucsator.wasm` the site serves. Firefox and Safari run
the same code with their own WebAssembly compilers; expect the same order of
magnitude.

Workload: an RC ladder (N stages) driven by a 1 kHz sine, 1 ms transient with
the given number of output points, every node written to the dataset as Qucs-S
does (ngspice: ASCII `write` of all vectors; Qucsator: its dataset).

| Engine | Stages | Points | Time | µs / point | Peak WASM memory | Output file |
|---|---|---|---|---|---|---|
| ngspice | 10 | 10⁴ | 0.07 s | 7 | 32 MB (initial) | 3 MB |
| ngspice | 10 | 10⁵ | 0.6 s | 6 | 38 MB | 30 MB |
| ngspice | 10 | 10⁶ | 9.7 s | 10 | 344 MB | 298 MB |
| ngspice | 100 | 10⁴ | 0.5 s | 53 | 32 MB | 23 MB |
| ngspice | 100 | 10⁵ | 4.9 s | 49 | 286 MB | 230 MB |
| ngspice | 1000 | 10³ | 0.8 s | 813 | 32 MB | 23 MB |
| Qucsator | 10 | 10⁴ | 0.6 s | 55 | 32 MB | 4 MB |
| Qucsator | 10 | 10⁵ | 2.7 s | 27 | 46 MB | 37 MB |
| Qucsator | 10 | 10⁶ | 48 s | 48 | 344 MB | 372 MB |
| Qucsator | 100 | 10⁴ | 29 s | 2 894 | 32 MB | 30 MB |
| Qucsator | 100 | 10⁵ | 759 s | 7 591 | 239 MB | 295 MB |

What follows from it:
- **Memory ceiling: 4 GB per run** (`MAXIMUM_MEMORY` of both engines; the
  instance starts at 32 MB and grows). Results stay in memory until the run
  ends, so memory grows with *nodes × points*: about 30 bytes per stored value
  for ngspice (344 MB for 11 vectors × 10⁶ points). A transient with about
  10⁸ stored values (for example 100 nodes × 10⁶ points) reaches the ceiling.
  At the ceiling ngspice stops with "Not enough memory or heap corruption" and
  exit code 1, which Qucs-S shows as a failed simulation; the page itself
  keeps working (measured: a 1.2 GB control vector peaked at 3.4 GB, the next
  step failed cleanly). Browsers may refuse growth earlier on devices with
  little RAM; the run then ends as a crash (QProcess `CrashExit`).
- The result file is then copied to the page and into browser storage
  (IndexedDB), and Qucs-S loads it for its diagrams: a dataset of a few
  hundred MB works but takes seconds to load and uses the same amount again
  in the page. Keep the number of saved points to what the diagram needs.
- **CPU time:** no limit; *Stop* in the simulation window ends a run at any
  time (the worker is terminated). ngspice handles 10⁶ points of a small
  circuit in about 10 s. Qucsator's default solver is a dense LU
  (`Solver="CroutLU"`), so its time grows quickly with circuit size:
  100 nodes cost about 50 times more per point than 10 nodes, and 1000 nodes
  are impractical (over 25 minutes for 10³ points). Use ngspice for large
  circuits.
- Single-threaded: one run at a time per engine, on one CPU core
  (no `SharedArrayBuffer` on GitHub Pages, ADR-0015). The UI stays responsive
  while the worker computes.

## Manual checks

What automation cannot reach, and why:

- **Chromium's native file picker dialog** (`showOpenFilePicker`,
  `showSaveFilePicker`) and the permission prompt for writing to a file on
  disk: they are browser UI outside the page, which Playwright cannot drive.
  Everything after the dialog is automated with real `FileSystemFileHandle`
  objects (`localfiles.spec.mjs`, OPFS test). Checklist, in Chrome or Edge:
  1. *File > Open*, pick a `.sch` on disk: it opens.
  2. Edit it, *File > Save*: accept the write prompt; the file on disk
     changes (check its modification time or open it in a text editor).
  3. *File > Save to computer...*: the save dialog suggests the document
     name; the new file appears on disk.
- **Typing in Firefox (E15)** is no longer a manual check: it is covered by
  the `firefox-stock` Playwright project.

