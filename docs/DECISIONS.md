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
| D14 | Status of wokwi/ngspice-wasm | Build scripts only (Docker + `minimal-ngspice` branch, `emsdk latest`, so not pinned). MIT licence. Last commit 2022-11-01. **Reference, not dependency.** | Repository inspection | none |

## Open questions (to close with evidence)

| # | Question | Closed by | Evidence needed |
|---|----------|-----------|-----------------|
| Q1 | Does Qt PrintSupport build for WASM? Qt docs say "Printing is not supported", but upstream links `Qt6::PrintSupport`. | WP1 / WP2 | Configure result. Fallback: patch that makes printing optional under `#ifdef Q_OS_WASM` and offers PDF/SVG export through download. |
| Q2 | Is the Qt Xml module shipped in the prebuilt WASM Qt? It is not on the "tested modules" list. | WP2 | Check `lib/cmake/Qt6Xml` in the installed kit |
| Q3 | Does `QSvgWidget` (SvgWidgets) work? | WP2 | Smoke test |
| Q4 | Asyncify vs JSPI: size and performance cost | WP2 (end) | Binary size and startup time, measured for both |
| Q5 | How to persist projects: IDBFS or OPFS (Origin Private File System)? | WP3 | Data survives a reload in Chromium and Firefox |
| Q6 | Remote API results format: raw ngspice rawfile, Qucs dataset (`.dat`), or both? | WP5 | Trace how `AbstractSpiceKernel` converts ngspice output into a Qucs dataset |
| Q7 | Where to intercept simulation: replace `QProcess` inside `AbstractSpiceKernel`, or add a new kernel class? | WP1 → WP5 | Call-graph of `extsimkernels/` |
| Q8 | Can `qucsator_rf` (C++, no Qt) be compiled to WASM as a second local engine? | WP4 (optional) | Build attempt. This could be a cheaper first local engine than ngspice. |
| Q9 | Backend stack: language, queue, database | WP6 (start) | Decide only after M3. Suggested default: Python (FastAPI) + Redis queue + PostgreSQL + rootless containers. |
| Q10 | ~~Repository hosting~~ closed → D15. Project domain still open. | WP8 | Owner decision |
| Q11 | Qucs-S `QLibrary` use (OSDI/Verilog-A model loading in `schematic_file.cpp`) | WP1 | Disable on WASM. Dynamic loading of native libraries is impossible in the browser. |
| Q12 | Octave integration (`octave_window.cpp`) | WP1 | Excluded on WASM (PROJECT.md §12.3) |
| Q13 | Contact the Qucs-S maintainers about upstreaming `Q_OS_WASM` guards? | WP2 (after M1) | A working PoC to show them |
