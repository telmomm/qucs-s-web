# Initial decisions and open questions

This document closes the questions that `docs/PROJECT.md` (v0.1.0) left open
at project start. Each resolved item links to the ADR that records it. Open
items have an owner work package and the evidence needed to close them.

Last updated: 2026-11-27.

## Resolved

| # | Question | Decision | Evidence / rationale | ADR |
|---|----------|----------|----------------------|-----|
| D1 | Which Qucs-S version is the baseline? | Tag **26.1.1**, commit `b88d6fe2`, latest release on 2026-11-27 | `git ls-remote --tags` | [0001](adr/0001-keep-qucs-s-as-upstream.md) |
| D2 | Which Qt version? | **Qt 6.10.3**, the same minor version as upstream CI | `upstream/.github/workflows/deploy.yml` sets `QT_VERSION: 6.10.3`. Matching it separates WASM problems from Qt-version problems. | [0009](adr/0009-qt-6-10-emscripten-4-0-7.md) |
| D3 | Which Emscripten version? | **4.0.7** | Mandated by Qt 6.10 (doc.qt.io/qt-6.10/wasm.html) | [0009](adr/0009-qt-6-10-emscripten-4-0-7.md) |
| D4 | Single- or multi-threaded Qt WASM? | **Single-threaded** first | Needs no COOP/COEP headers and hosts on any static server. Multi-threaded is evaluated later. | [0009](adr/0009-qt-6-10-emscripten-4-0-7.md) |
| D5 | How is upstream integrated? | **Git submodule** at `upstream/qucs_s`, shallow, pinned to a tag. Changes go in `patches/` as a quilt-style `series`. | PROJECT.md §3.1 | [0011](adr/0011-upstream-submodule-and-patch-series.md) |
| D6 | Monorepo or three repositories? | **Temporary monorepo**: `ngspice-wasm/` and `simulation-backend/` are top-level folders with no build coupling, so they can be split out later | User decision | [0008](adr/0008-temporary-monorepo.md) |
| D7 | Backend name | `simulation-backend`, not `remelec-simulation-backend` | PROJECT.md §1 requires independence from REMELEC | [0008](adr/0008-temporary-monorepo.md) |
| D8 | Repository licence | **GPL-3.0-or-later** | 4 upstream files are GPL-3.0-or-later and the rest are GPL-2.0-or-later, so the combined binary must be GPLv3. Qt (GPL/LGPLv3), ngspice (BSD) and Emscripten (MIT/Apache-LLVM) are compatible. | [0007](adr/0007-licence-gpl3-or-later.md) |
| D9 | Documentation language | **English** for all repository content. The Spanish original stays in `base_docs/`. | User decision | [0010](adr/0010-english-documentation.md) |
| D10 | Build environment | **Docker image (Linux)** is canonical for CI and releases. Native macOS builds are supported for development only. | Reproducibility (PROJECT.md §3.6). Qt prebuilt binaries exist for Linux hosts. | [0012](adr/0012-docker-canonical-build.md) |
| D11 | Which upstream targets are built? | Only the `qucs` GUI target in the PoC. Excluded: `qucs-activefilter`, `qucs-attenuator`, `qucs-filter`, `qucs-transcalc`, `qucs-powercombining`, `qucs-s-spar-viewer`, `rxcalc`, `qucsator_rf`. | They are separate executables. In a browser they would each be a separate page and binary. | [0011](adr/0011-upstream-submodule-and-patch-series.md) |
| D12 | Modal dialogs (`QDialog::exec()`) | Link with **`-sASYNCIFY`** in the PoC | Upstream has at least 59 `exec()` calls in 25 files, plus static `QMessageBox` and `QFileDialog` helpers. The default Qt WASM build cannot re-enter the event loop. JSPI needs Qt built from source, so it is deferred. | [0013](adr/0013-asyncify-for-modal-dialogs.md) |
| D13 | Does SpiceSharp/ngspice_wasm exist? | **No.** The repository returns "not found". Removed from the audit list. | `git ls-remote` on 2026-11-27 | none |
| D15 | Public hosting (was Q10) | **https://github.com/telmomm/qucs-s-web** (personal account). Moving to an organisation later is possible: GitHub keeps redirects. | Owner decision, 2026-11-27 | none |
| D16 | How does process-dependent upstream code compile on WASM? | **QProcess facade**, force-included, with a launcher extension point. 0 upstream patches for the 22 `QProcess` files. | First WASM build: all 15 failing TUs were QProcess-only | [0014](adr/0014-qprocess-facade.md) |
| D17 | Docker image architecture | **Multi-arch** (native linux/arm64 on Apple Silicon, linux/amd64 in CI), no emulation. Ubuntu 24.04 base with `/emsdk` copied from the official image (E10–E12). | Docker Desktop here: arm64, 4 GB RAM. aqt provides `linux_gcc_arm64` for 6.10.3. Qt host tools need glibc ≥ 2.38. | [0012](adr/0012-docker-canonical-build.md) |
| D18 | Where does simulation run, and where is the app hosted? | **Always locally**, in the browser, on the user's CPU (ngspice-WASM). No remote simulation backend. **Static hosting on GitHub Pages**, built by GitHub Actions with the Docker image. Builds stay single-threaded. If threads are needed later, a COOP/COEP service-worker shim is the documented option for staying on Pages. | Owner decision, 2026-11-27: zero-install app with no servers to maintain. Supersedes ADR-0004 and the "remote preferred" wording in PROJECT.md §1.2. | [0015](adr/0015-local-only-simulation-static-hosting.md) |
| D18b | ngspice version and engine design | **ngspice-47** from the official tarball (SHA-256 pinned), batch mode, a fresh WASM instance per run, in a Web Worker. wokwi/ngspice-wasm and EEcircuit-engine are references only (unpinned toolchains, interactive Asyncify loop, shared instance, shell not blocked) | `ngspice-wasm/docs/UPSTREAM.md` | [0005](adr/0005-ngspice-wasm-subproject.md) |
| D14 | Status of wokwi/ngspice-wasm | Build scripts only (Docker + `minimal-ngspice` branch, `emsdk latest`, so not pinned). MIT licence. Last commit 2022-11-01. **Reference, not dependency.** | Repository inspection | none |

## Open questions (to close with evidence)

| # | Question | Closed by | Evidence needed |
|---|----------|-----------|-----------------|
| Q1 | Does Qt PrintSupport work on WASM? | WP2 | **Partly answered:** `Qt6PrintSupport` is shipped in the 6.10.3 WASM kit and upstream configures against it. Runtime printing is still expected to be a no-op (Qt docs), so offer PDF/SVG download instead. |
| Q2 | ~~Is Qt Xml in the WASM kit?~~ **Closed: yes** (`lib/cmake/Qt6Xml` present in 6.10.3 wasm_singlethread) | | |
| Q3 | Does `QSvgWidget` work? | WP2 | **Partly answered:** `Qt6SvgWidgets` is shipped. Rendering still to be checked in the smoke test. |
| Q4 | Asyncify vs JSPI: size and performance cost. **Partly answered:** Asyncify works for every modal dialog tested so far. | WP2 (end) | Measure against a non-Asyncify build. Firefox startup is ~17 s. |
| Q5 | ~~How to persist projects?~~ **Closed: IDBFS with `autoPersist`** on the home directory (`/home/web_user`, which contains `QucsWorkspace`), mounted from a `Q_COREAPP_STARTUP_FUNCTION` before upstream reads anything. OPFS would need WasmFS plus threads or JSPI, which is incompatible with the single-threaded, header-less GitHub Pages target (ADR-0015). | | `tests/smoke/persistence.spec.mjs` |
| Q6 | ~~Results format~~ **Closed:** the native ngspice output files plus the log, with their original names. The client converts them with upstream `convertToQucsData`. | | [TECHNICAL_DESIGN §4](TECHNICAL_DESIGN.md) |
| Q7 | Where to intercept simulation? **Answered:** only the `a_simProcess->start()` step in `Ngspice::slotSimulate` (ngspice.cpp:496-502) and the finished/output plumbing. Exact patch shape still open: provider pointer in the kernel vs. a `QProcess`-like facade. | WP5 | [TECHNICAL_DESIGN §4](TECHNICAL_DESIGN.md) |
| Q8 | ~~Can `qucsator_rf` (C++, no Qt) be compiled to WASM as a second local engine?~~ **Closed: yes.** `qucsator-wasm/` builds Qucsator-RF 1.0.7 with two small patches (host generator tools, a hang on a missing netlist) and ships in 0.2.0 as the engine behind the Qucsator simulator choice. Its datasets match a native build (rtol 1e-9 linear, 1e-6 transient/HB). No run-time Verilog-A modules (`dlopen`) | | `qucsator-wasm/README.md`, `qucsator-wasm/tests`, `tests/smoke/qucsator.spec.mjs` |
| Q9 | ~~Backend stack~~ **Closed: not applicable.** There is no remote backend (D18). | | [0015](adr/0015-local-only-simulation-static-hosting.md) |
| Q10 | ~~Repository hosting~~ closed → D15. Project domain still open. | WP8 | Owner decision |
| Q11 | Qucs-S `QLibrary` use (OSDI/Verilog-A model loading in `schematic_file.cpp`) | WP1 | Disable on WASM. Dynamic loading of native libraries is impossible in the browser. |
| Q12 | Octave integration (`octave_window.cpp`) | WP1 | Excluded at first (PROJECT.md §12.3); since 2026-12 runs on octave-wasm (emscripten-forge GNU Octave 10.3.0 in a worker, loaded on first use, no plots) |
| Q14 | A component label offset changes when the web build re-saves a desktop file (`-2 45` → `0 31` in `AC_Passive_analysis.sch`). Is it font metrics in WASM, or what desktop 26.1.1 does too? | Phase 2 follow-up | Re-save the same file with desktop 26.1.1 (GUI) and compare |
| Q13 | Contact the Qucs-S maintainers about upstreaming `Q_OS_WASM` guards? | WP2 (after M1) | A working PoC to show them |
