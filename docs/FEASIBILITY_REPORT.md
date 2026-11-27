# Feasibility report (Sprint 1)

**Status:** Gate G1 reached on 2026-11-27. The original Qucs-S 26.1.1 GUI
compiles to WebAssembly, starts in Chromium (MS Edge) and Firefox, and the
schematic editor responds (component placement, modal property dialog).
Two upstream patches were needed, both small and upstreamable.

## 1. Environment

| Item | Native dev build | Docker (canonical) |
|------|------------------|--------------------|
| Host | macOS 26.6.2, Apple Silicon (arm64), 8 cores | Docker 25.0.2, linux/arm64, 4 GB RAM |
| Qucs-S | 26.1.1 `b88d6fe2` + `patches/series` | same |
| Qt | 6.10.3 `wasm_singlethread` + host `macos` (aqtinstall 3.3.0) | 6.10.3 `wasm_singlethread` + host `linux_gcc_arm64` |
| Emscripten | 4.0.7 (`~/emsdk`) | 4.0.7 (`/opt/emsdk`) |
| CMake / Ninja | 4.5.1 / 1.13.2 (Homebrew) | 3.28 / 1.11 (Ubuntu 24.04) |

## 2. Reproducible commands

```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git && cd qucs-s-web
./scripts/apply-patches.sh

# Docker (canonical; native arch, no emulation)
docker build -t qucs-s-web-build -f docker/Dockerfile .
docker run --rm -v "$PWD":/src -w /src -e BUILD_DIR=/src/build/wasm-docker -e JOBS=3 \
  qucs-s-web-build ./emscripten/build.sh

# Native (development)
source emscripten/environment.sh && ./emscripten/build.sh

# Smoke tests (Edge + Firefox)
cd tests/smoke && npm install && npx playwright install firefox
npx playwright test --project=msedge --project=firefox
```

## 3. Errors log

| # | Stage | Error | Cause | Resolution |
|---|---|---|---|---|
| E1 | configure | `tapi error: malformed file … MacOSX27.0.sdk … unknown architecture` | Homebrew `qt-cmake` (desktop Qt 6.8.2) was picked up instead of the WASM one. This also exposed a broken Command Line Tools SDK 27. | Call `cmake -DCMAKE_TOOLCHAIN_FILE=<wasm kit>/lib/cmake/Qt6/qt.toolchain.cmake` directly. For native macOS builds use `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`. |
| E2 | configure | the WASM kit's `qt-cmake` is not executable | The `all_os` WASM archive is built on Windows (`C:/CMake/bin/cmake.exe`, no +x) | Same as E1 |
| E3 | install | aqt: `packages ['qtsvg'] were not found` | In Qt 6.10, qtsvg/qttools ship in the base install | Drop `-m qtsvg` |
| E4 | configure | `plain signature for target_link_libraries has already been used` | Upstream uses the plain signature on `qucs-s` | Use the plain signature in our CMake |
| E5 | compile | 15 TUs fail: `no type named 'ProcessError' in 'QProcess'`, `call to deleted constructor of 'QProcess'`… | `QT_FEATURE_process=-1` on WASM | **QProcess facade**, force-included (ADR-0014). 0 upstream changes. |
| E6 | link | `duplicate symbol: QProcess::splitCommand(QStringView)` | QtCore already exports it | Do not redefine it |
| E7 | link | `undefined symbol: _emval_run_destructors` (embind) | Upstream uses plain `add_executable`, so Qt's WASM finaliser never runs | Replicate `_qt_internal_finalize_wasm_app` in `cmake/modules/QucsWebWasm.cmake` (HTML shell, qtloader.js, MODULARIZE, exported methods, embind) |
| E8 | runtime | `BindingError: emval::as has unknown type b` in `settingsManager::settingsManager()` during `__wasm_call_ctors` | Namespace-scope constants read `QSettings` during static initialisation, before embind registers its builtin types | **Patch 0001**: make them lazy |
| E9 | runtime | `BindingError: emval::as has unknown type j` in `QRegularExpressionValidator` → `QLocale` → `navigatorLanguages()` | Global validator constructed during static initialisation | **Patch 0002**: make it lazy |

## 4. Patches applied

| Patch | Files | Reason | Upstreamable? |
|---|---|---|---|
| 0001 Do not read settings during static initialization | `qucs/schematic_element.cpp` | E8 | Yes: avoids QSettings before `main()` |
| 0002 Create the component property validator on first use | `qucs/qucs_actions.cpp` | E9 | Yes |

Additional non-patch adaptations: `adapters/process/` (QProcess facade) and
`cmake/modules/QucsWebWasm.cmake` (WASM finalisation).

## 5. Measurements (native dev build, Release, `-Os`, Asyncify)

| Metric | Value |
|---|---|
| `qucs-s.wasm` Release: raw / gzip -9 / brotli -q9 | 30.4 MB / 9.1 MB / 7.1 MB (brotli -q11 of the profiling build: 6.3 MB) |
| `qucs-s.data` (component library preload) | 3.8 MB |
| `qucs-s.js` | 0.25 MB |
| Time to Qt screen, localhost (warm cache): Edge / Firefox | 0.9–3.1 s / 16.9 s |
| Full WASM build from scratch (8 cores) | ~3 min |
| Native reference build (`qucs-s.app`, Xcode toolchain, 6 jobs) | ~6 min. Built with patches 0001/0002, which do not change behaviour |

## 6. Features

**Working (manually verified with screenshots and Playwright smoke tests):**
- Application start, main window, menus, toolbars, dock, component palette with icons.
- First-run dialog chain (modal `QMessageBox` and `QDialog::exec()` via Asyncify).
- Placing a component on the schematic and opening/cancelling its modal properties dialog.

**Not working / not yet tested:**
- Simulation: by design (no process). Upstream shows "No simulation backend found". Next: launcher (WP5).
- Open/save to the user's disk (WP3).
- Wiring, undo/redo, zoom, printing, diagrams: to be tested in Phase 2.
- Safari: not tested.

**UX issues to address in Phase 2:**
- On first run, three desktop-specific dialogs appear (simulators not found,
  executable locations, no backend). These should be pre-configured on WASM.
- Firefox loads noticeably slower (≈17 s vs ≈3 s). Investigate streaming
  compilation and Asyncify cost (Q4).

## 7. Answers to open questions
- **Q1 PrintSupport:** links and starts. Runtime printing not yet tested.
- **Q2 Xml:** shipped and working (projects and settings load).
- **Q3 SvgWidgets:** shipped. Component icons render.
- **Q4 Asyncify:** works for every modal dialog tested so far. Size and speed cost still to be measured against a non-Asyncify build.
- **Q6/Q7:** answered by tracing (TECHNICAL_DESIGN.md §4). The QProcess facade gives the seam with no kernel patch.

## 8. Decision (Gate G1)
☑ **Continue.** M1 is met in Chromium and Firefox. Scope unchanged.
