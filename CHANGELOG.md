# Changelog
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: SemVer (PROJECT.md §15.2).

## [Unreleased]

## [0.3.1] - 2026-12-21 (experimental)
Same engines and Qt as 0.3.0.

### Fixed
- **On a Mac, the Control key** gives the shortcuts the browser keeps:
  Control+W draws a wire, Control+N opens a new document, ... (the menus'
  "Ctrl+W"). It replaces Cmd+Option+W, which Safari and Edge keep for
  themselves and which never reached Qucs-S: Option changes the key, and the
  JavaScript fix for it had no effect, as Qt for WebAssembly ignores keyboard
  events made in JavaScript. Windows and Linux keep Ctrl+Alt+W. The status
  bar message in full screen says so.

### Added
- **Documentation site for Read the Docs** (`docs/conf.py`,
  `.readthedocs.yaml`): Sphinx with MyST and the Furo theme, one build per
  branch and tag. Three parts: a new **user manual** (`docs/user/`) about
  what is different in the browser (files and storage, simulators, keyboard
  shortcuts, links, tools, Octave, limits, troubleshooting), the
  **developer guide** and the **project records**. Documents outside
  `docs/` (README, CHANGELOG, the engines' READMEs, ...) are included, not
  copied; their links to source files go to GitHub. CI builds it with
  warnings as errors.
  Published at <https://qucs-s-web.readthedocs.io/>.
- **Links to the documentation:** *Help > Qucs-S Web Manual* at the top of
  the app's Help menu (upstream's Qucs-S help stays below it), a
  *Documentation* link in the app's footer, and the README and the landing
  page point to Read the Docs.

### Changed
- `docs/USER_GUIDE.md` moved into the user manual (`docs/user/`); the file
  remains as a list of the new pages.
- ROADMAP: Phase 8 and milestone M9 are done (published on GitHub Pages
  since 2026-11-28; releases 0.2.0, 0.3.0 and 0.3.1).

### Removed
- `adapters/browser/qucs_web_version.cpp`: an unused version string stuck
  at 0.1.0 (the version shown comes from `CMakeLists.txt`).

## [0.3.0] - 2026-12-21 (experimental)
Qucs-S 26.1.1 (`b88d6fe`) + 2 patches, Qt 6.10.3, Emscripten 4.0.7,
ngspice 47 (+4 patches), Qucsator-RF 1.0.7 (+3 patches), Xyce 7.10.0 with
Trilinos 14.4.0 (+3 patches), GNU Octave 10.3.0 (emscripten-forge).

### Added
- **Xyce runs in the browser** (`xyce-wasm/`, ADR-0016): Xyce 7.10.0
  (serial), Trilinos 14.4.0, SuiteSparse AMD and CLAPACK compiled to
  WebAssembly with native exceptions. Select *Xyce* in the simulator
  selector: DC and parameter sweeps, AC, transient, noise, S-parameters,
  harmonic balance, DC and transient sensitivity and Xyce scripts run in a
  Web Worker. `xyce.wasm` is downloaded (6.7 MB compressed) when the first
  Xyce simulation starts. Output files match a native Xyce built from the
  same sources. Parallel Xyce (MPI) is refused with an explanation; Xyce
  plugins (Verilog-A) are not available.
- **GNU Octave runs in the browser** (`octave-wasm/`): *View > Octave Window*
  opens the upstream Octave dock on GNU Octave 10.3.0 (the emscripten-forge
  WebAssembly build, pinned by SHA-256, plus a small driver compiled here).
  Variables persist, multi-line statements and errors behave as in the
  desktop dock, and Qucs-S's dataset scripts (`loadQucsDataSet`,
  `getQucsVariable`, ...) are on Octave's path. Octave sees the files of the
  browser storage (`QucsWorkspace`) and files it writes come back. It is
  downloaded (about 24 MB compressed) only when the window is first opened.
  No plotting, FFTW or Octave Forge packages.
- **XSPICE in the browser:** ngspice-wasm is built with XSPICE, and the
  seven standard code model libraries (`spice2poly`, `digital`, `analog`,
  `xtradev`, `xtraevt`, `table`, `tlines`) are linked into `ngspice.wasm`
  (ngspice-wasm patch 0004, `src/bindings/codemodels.c`). Qucs-S digital
  gates and flip-flops, ADC/DAC bridges, analog code models (switch,
  magnetic core, s-domain transfer function, file sources) and `POLY`
  sources now simulate. `ngspice.wasm` grows by 343 KB (+7 %; +118 KB
  gzipped) and is still loaded only when a simulation starts.
  Other `.cm` libraries cannot be loaded at run time; `codemodel` reports
  that with the list of built-in libraries.
- **Open a circuit from a link:** `qucs-s.html?example=<path>` opens a
  bundled example and selects the simulator it needs; `?open=<https URL>`
  downloads a `.sch`, `.dpl` or project `.zip` (GitHub blob links become raw
  links; 10 MB limit); `&sim=` selects ngspice, qucsator or xyce. For lab
  sheets, books and issue reports (docs/USER_GUIDE.md).
- **Shortcuts the browser keeps for itself** (Ctrl+W closes the tab, Ctrl+N,
  Ctrl+PgUp/PgDn, ...) also answer with Alt added: Ctrl+Alt+W draws a wire
  (Cmd+Option+W on macOS). *View > Full Screen with Desktop Shortcuts* (F11)
  lets Chrome and Edge pass the desktop shortcuts themselves to Qucs-S.
- **Tools > Data files converter** works: qucsator-wasm also builds
  Qucsator-RF's converter `qucsconv_rf` (`qucsconv.wasm`, 0.36 MB, loaded on
  first use; qucsator-wasm patch 0003), for SPICE, Touchstone, CSV, CITI,
  ZVR, MDL and Qucs datasets in browser storage.
- File > Examples: the upstream **Qucsator examples** that run with
  qucsator-wasm (76 schematics in `examples/qucsator`, 67 of them demos;
  select Qucsator before opening them), the **Xyce examples** that run with
  xyce-wasm (32 schematics, 27 demos), and the digital flip-flop example, the
  555 timer, the Gilbert mixer and the five op-amp templates (114 schematics,
  104 demos). Screened with `scripts/screen-examples.mjs` (docs/EXAMPLES.md).
- Landing page at the site root (`web/landing/`): what works, getting started,
  screenshots, current limits and links to the documentation. The app moves
  to `qucs-s.html`, and its header logo links back to the landing page.
- **Local limits measured** (`scripts/measure-limits.mjs`,
  docs/COMPATIBILITY.md "Local limits"): time and memory per transient
  point for both engines, and the 4 GB memory ceiling, where ngspice ends
  with a clear error instead of crashing.
- Usage statistics without cookies (GoatCounter; respects Do Not Track and
  Global Privacy Control): page views and one event per simulation engine
  used, never circuit data (ADR-0017, docs/PRIVACY.md). Added by the Pages
  workflow only when `GOATCOUNTER_CODE` is set.
- The QProcess facade forwards `write()` to a launcher's input handler
  (interactive programs; ADR-0014).
- Smoke tests: optional `firefox-stock` project (a release Firefox over
  WebDriver BiDi, `QUCS_WEB_FIREFOX`); write-back tested with real file
  handles (origin private file system); converter, Ctrl+V paste, link,
  shortcut, tool window and save prompt checks.

### Changed
- **Saving asks only for a name.** Saving a document that has no file name
  yet (Save, Save as, closing or simulating it) no longer opens a file dialog
  on the virtual file system (`/home/web_user/QucsWorkspace`): a small prompt
  asks for the name, and the document is saved in the open project or in
  `QucsWorkspace`. *Open from browser storage* starts in `QucsWorkspace`.
- **Tool windows stay above the schematic** (Tools menu): clicking the
  schematic no longer hides them behind the main window, and choosing a tool
  that is already open brings it to the front instead of opening a hidden
  second copy. Windows larger than the page are fitted into it, so their
  title bar and close button stay reachable.
- Download sizes shown on the landing page, the loading screen and in the
  user guide match what GitHub Pages actually serves (about 12 MB for the app;
  simulators and Octave on first use).
- ROADMAP: the remote-backend items (Phases 4 and 6) are marked as closed,
  won't do (ADR-0015); Q8 (Qucsator-RF in WebAssembly) is closed.
- E15 (doubled keystrokes in Firefox) is closed as an artefact of
  Playwright's patched Firefox: a stock Firefox types correctly, and the
  persistence test passes there.

### Fixed
- Closing the S-parameter Viewer & RF Circuit Synthesis no longer freezes
  Qucs-S until the page is reloaded: deleting its window crashed WebAssembly
  ("function signature mismatch"). The window is now kept hidden and opens
  again as it was left.
- The S-parameter viewer's window (about 1440 px wide) no longer opens with
  its title bar outside a laptop-sized page.
- Ctrl+V (Cmd+V) pastes in Firefox and Safari, also what a tool such as
  filter synthesis put on the clipboard: Qt 6.10 never received the
  browser's paste event there.
- Docker/CI link failure `undefined symbol: qResourceFeatureZstd()`: the
  Tools menu resources are now generated with `rcc --no-zstd` (the Linux host
  rcc compresses with zstd, which the WASM Qt kit does not support).

## [0.2.0] - 2026-11-28 (experimental)
Qucs-S 26.1.1 (`b88d6fe`) + 2 patches, Qt 6.10.3, Emscripten 4.0.7,
ngspice 47 (+3 patches), Qucsator-RF 1.0.7 (+2 patches).

### Added
- **File > Open** opens files from your computer (several at once, or a
  project `.zip`), copying them into browser storage where Qucs-S and the
  simulator work. The previous dialog is **File > Open from browser storage**.
- **File > Save to computer...** puts a copy of the current document on your
  computer (save dialog in Chromium browsers, download elsewhere).
- In Chromium browsers, **Save** and **Save All** also write back to the file
  on your computer that a document was opened from (File System Access API).
- **Qucsator-RF runs in the browser** (`qucsator-wasm/`): choose Qucsator as
  simulator for S-parameters, AC, DC, transient, harmonic balance and noise;
  results match a native Qucsator-RF build.
- File > Examples shows 106 upstream Qucs-S ngspice examples that run in the
  browser, copied into `QucsWorkspace/examples` so they can be edited and
  simulated (`docs/EXAMPLES.md`, `scripts/screen-examples.mjs`).
- Closing or reloading the tab with unsaved changes asks for confirmation.
- Persistent storage is requested at start-up; the Browser menu shows the result.
- UI-level transient simulation test, compared with desktop Qucs-S.
- **Tools menu**: filter synthesis, active filter synthesis, line
  calculation, attenuator synthesis, power combining, the S-parameter viewer
  and RxCalc run in the browser, in-process (`adapters/tools/`). RF Layout and
  the data files converter are disabled with an explanation.

### Fixed
- Simulation did not send files pulled in with `.include` / `.lib` to the
  engine: EM_JS had mangled the include pattern (`\s` became `s`).
- ngspice-wasm: a model card with a parameter the model does not know (common
  in vendor PSPICE models) ended the run with "strtod: Invalid argument"
  instead of a warning (musl `errno`; `ngspice-wasm/patches/0003`).
- *View > Octave Window* is disabled with an explanation instead of failing
  with `ERROR: Failed to execute "octave"`.
- SPICE components that use `share/qucs-s/spicelibrary` subcircuits (relay,
  magnetic winding and core, transformer, coax) failed with "Could not find
  include file": the folder is now part of the build.

## [0.1.0] - 2026-11-28 (experimental)
First public development release. Qucs-S 26.1.1 (`b88d6fe`) + 2 patches,
Qt 6.10.3 (WebAssembly, single-threaded), Emscripten 4.0.7, ngspice 47.

Highlights:
- The original Qucs-S GUI runs in Chromium-based browsers and Firefox, with no installation.
- Projects persist in the browser (IndexedDB). Upload and download files, and folders as .zip.
- Simulation runs in the browser with ngspice compiled to WebAssembly. DC/AC
  results match desktop Qucs-S + native ngspice within the stated tolerances.
- Files are interchangeable with desktop Qucs-S (10 reference projects give
  identical netlists).
- Static hosting (GitHub Pages workflow), a reproducible Docker build and a
  generated licence bundle.

Known limitations: XSPICE code models (digital parts, file sources, magnetic
cores), printing, OSDI/Verilog-A, external tools, Safari not validated, and
doubled keystrokes seen under automated Firefox (E15). See docs/COMPATIBILITY.md.

### Added
- Phase 5: ngspice-47 compiled to WebAssembly (`ngspice-wasm/`, Web Worker `runBatch` API, bit-identical reproducible builds) and wired into Qucs-S Web. Simulation > Simulate works in the browser; results match desktop Qucs-S + native ngspice.
- Phase 3: local simulation seam (QProcess facade launcher, `docs/SIMULATION_API.md`).
- Phase 8: GitHub Pages workflow, licence bundle generated from Qt SBOMs, user and deployment guides, upstream bump rehearsal (M8).
- Phase 2: opens straight into the editor (browser defaults seeded at start-up). Projects persist in IndexedDB (IDBFS, start-up hook). New "Browser" menu to upload files, download files and download a folder as .zip. Smoke tests for persistence and file round trip. Project .zip upload with safe extraction. Interchange test with desktop Qucs-S (identical netlists).
- First working WebAssembly build: the Qucs-S 26.1.1 GUI starts in MS Edge and Firefox (milestone M1).
- QProcess facade for WASM (ADR-0014). WASM target finalisation for upstream's plain executable.
- Patches 0001 and 0002: no QSettings/QLocale use during static initialisation.
- Playwright smoke tests (`tests/smoke/`), feasibility report.
- Multi-arch Docker build image (native arm64 on Apple Silicon): Ubuntu 24.04 with `/emsdk` from the official image. `scripts/docker-build.sh` runs the whole build in one command.
### Changed
- Build calls cmake with Qt's WASM toolchain file directly (the kit's `qt-cmake` is not usable on macOS/Linux).
- `toolchain.lock`: no `qtsvg` module flag (part of the base install in Qt 6.10).
### Added (Phase 0)
- Repository skeleton (temporary monorepo), documentation, ADR-0001 to ADR-0013, roadmap.
- Qucs-S 26.1.1 (`b88d6fe`) pinned as submodule; `toolchain.lock` (Qt 6.10.3, Emscripten 4.0.7).
- Superbuild CMake, Docker build image, build/patch/sync/serve scripts.
