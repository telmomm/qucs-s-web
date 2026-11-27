# Upstream audit — Qucs-S 26.1.1

**Status:** preliminary (static inspection only; no build attempted yet).
**Commit:** `b88d6fe20d3c0803507f38cc7fdef67c174a40ed`.
**Method:** `grep`/manual reading of the shallow checkout. Numbers below are
lower bounds and must be refined in WP1.

## 1. Build system

- CMake ≥ 3.10, C++, top-level project `qucs-suite`; in-source builds forbidden.
- Top level: `find_package(Qt6 REQUIRED COMPONENTS Core Gui Widgets LinguistTools)`.
- `qucs/CMakeLists.txt`: `Qt6::Core Gui Widgets Svg SvgWidgets Xml PrintSupport`.
- Top-level `add_subdirectory` builds 8+ independent executables
  (qucs, activefilter, attenuator, filter, transcalc, powercombining,
  spar-viewer, rxcalc) plus `qucsator_rf` and `library`/`translations` data.
- Git submodules: `qucsator_rf`, `rxcalc`, `qucs-s-spar-viewer`.
- Uses `execute_process(git log)` at configure time (harmless).
- Upstream CI pins **Qt 6.10.3** (`deploy.yml`), with a 6.2.4 matrix entry.

- GUI target: `ADD_EXECUTABLE(${QUCS_NAME} …)` at `qucs/CMakeLists.txt:256`
  (target `qucs-s`). It is a plain CMake executable, **not**
  `qt_add_executable`. Qt for WASM generates the HTML shell and
  `qtloader.js` in `qt_finalize_target()`, so expect either a small patch or a
  `qt_finalize_target(qucs-s)` call from our superbuild.
- `qucs/geometry` adds a `test_geometry` executable. Disable it for WASM or
  tolerate it.

**WASM implication:** we need a wrapper `CMakeLists.txt` that builds only
`qucs/` (and the `library/` data) instead of the suite. Prefer doing this from
our superbuild (`add_subdirectory(upstream/qucs_s/qucs)`) rather than patching
the top-level file.

## 2. Qt modules vs Qt for WebAssembly 6.10

| Module | Used for | WASM status (Qt docs) | Risk |
|--------|----------|-----------------------|------|
| Core, Gui, Widgets | everything | Supported | Low |
| Svg, SvgWidgets | symbols/icons (`QSvgRenderer`, `QSvgWidget`) | Svg supported; SvgWidgets not explicitly listed | Low/medium |
| Xml | file formats | Not listed in tested modules | Medium (Q2) |
| PrintSupport | printing | "Printing is not supported" | **High** (Q1) |
| LinguistTools | translations (host tool) | Host-side only | Low |

## 3. Process execution (`QProcess`)

22 source files reference `QProcess`. Top occurrences:

| File | Refs | Role |
|------|------|------|
| `qucs/dialogs/simmessage.cpp` | 26 | Qucsator simulation run dialog |
| `qucs/qucs_actions.cpp` | 11 | Misc. external tools |
| `qucs/qucs.cpp` | 11 | Launching companion tools (filter, transcalc, …) |
| `qucs/components/spicefile.cpp` | 11 | SPICE file preprocessing |
| `qucs/components/spicedialog.cpp` | 8 | SPICE component dialog |
| `qucs/extsimkernels/externsimdialog.cpp` | 7 | External simulator dialog (ngspice/Xyce) |
| `qucs/extsimkernels/abstractspicekernel.cpp` | 6 | **Main SPICE kernel abstraction** |
| `qucs/octave_window.cpp` | 5 | Octave integration |
| `qucs/schematic_file.cpp` | 4 | Netlisting helpers |
| `qucs/extsimkernels/ngspice.cpp` | 3 | ngspice kernel |

Launch patterns: 23 `start()`, 6 `startDetached`, 2 `QProcess::execute`.

**WASM implication:** `QProcess` compiles but cannot spawn anything in the
browser. `extsimkernels/AbstractSpiceKernel` is the natural seam for a
`SimulationProvider` (Q7). Companion-tool launches (`startDetached`) must be
disabled or turned into links.

## 4. Modal event loops

At least 59 `->exec()`/`.exec()` calls in 25 files, plus static
`QMessageBox::*` and 35 static `QFileDialog::get*` calls.

**WASM implication:** requires Asyncify (or JSPI) — ADR-0013. Static
`QFileDialog::get*` calls return paths in MEMFS and cannot reach the user's
disk; they must be routed through `QFileDialog::getOpenFileContent()` /
`saveFileContent()` via the filesystem adapter (WP3).

## 5. Other desktop-only APIs

| API | Count | Plan |
|-----|-------|------|
| `QDesktopServices` | 10 | Opening URLs works (new tab); opening local files does not → guard |
| `QSettings` | 18 | Works on WASM (backed by IndexedDB/localStorage via Qt); verify persistence |
| `QLibrary` | 1 (`schematic_file.cpp:457`, OSDI models) | Disable on WASM (Q11) |
| Octave window | 1 module | Exclude (Q12) |

## 6. Data assets

- `library/`: ~4.0 MB of `.lib` component libraries → package into the
  Emscripten virtual FS (`--preload-file`) or Qt resources.
- `examples/`: ~1.5 MB → optional preload, useful for smoke tests.

## 7. Next steps (WP1)

- [ ] Full call-graph of simulation start → netlist → kernel → dataset load.
- [ ] Desktop native build of 26.1.1 as the behavioural reference.
- [ ] First `qt-cmake` configure with the WASM kit; log every failure in
      `docs/FEASIBILITY_REPORT.md`.
- [ ] Decide the first minimal patch set (`patches/series`).
