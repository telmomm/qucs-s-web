# Feasibility report (Sprint 1)

**Status:** Gate G1 reached on 2026-11-27. The original Qucs-S 26.1.1 GUI
compiles to WebAssembly, starts in Chromium (MS Edge) and Firefox, and the
schematic editor responds (component placement, modal property dialog).
Two upstream patches were needed, both small and upstreamable.

## 1. Environment

| Item | Native dev build | Docker (canonical) |
|------|------------------|--------------------|
| Host | macOS 26.6.2, Apple Silicon (arm64), 8 cores | Docker 25.0.2, linux/arm64, 4 GB RAM, Ubuntu 24.04 + `/emsdk` from `emscripten/emsdk:4.0.7-arm64` |
| Qucs-S | 26.1.1 `b88d6fe2` + `patches/series` | same |
| Qt | 6.10.3 `wasm_singlethread` + host `macos` (aqtinstall 3.3.0) | 6.10.3 `wasm_singlethread` + host `linux_gcc_arm64` |
| Emscripten | 4.0.7 (`~/emsdk`) | 4.0.7 (`/opt/emsdk`) |
| CMake / Ninja | 4.5.1 / 1.13.2 (Homebrew) | 3.28 / 1.11 (Ubuntu 24.04) |

## 2. Reproducible commands

```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git && cd qucs-s-web
./scripts/apply-patches.sh

# Docker (canonical; native arch, no emulation): image + toolchain check + build
./scripts/docker-build.sh            # → build/wasm-docker/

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
| E10 | Docker image | `emsdk install` inside a `RUN` stalled for >10 min while downloading `wasm-binaries-arm64.tar.xz` (286 MB). Docker Desktop then stopped responding. | Network stall inside the Docker Desktop VM during `RUN` (the same URL answered from the host) | Base the image on the official `emscripten/emsdk:4.0.7` image (`-arm64` tag on arm64), fetched with `docker pull`. aqt runs with explicit timeouts and retries. |
| E11 | Docker compile | `moc: version GLIBC_2.38 not found` | Prebuilt Qt 6.10 Linux host tools need glibc ≥ 2.38, but `emscripten/emsdk` is Ubuntu 22.04 (2.35) | Final image is `ubuntu:24.04`, with `/emsdk` copied from the official image (`COPY --from`) |
| E12 | Docker link | `wasm-opt: libatomic.so.1: cannot open shared object file` | binaryen needs `libatomic1`, which the emsdk image had and Ubuntu 24.04 does not install by default | Install `libatomic1`. An `ldd` check in the Dockerfile now fails the image build on any missing library |
| E13 | Docker link (intermittent) | `wasm-opt … parse exception: Section extends beyond end of input` | `wasm-opt` read `qucs-s.wasm` while it was still being written through the macOS bind mount | Not reproducible on retry. `scripts/docker-build.sh` retries the build once |
| E14 | Tests (Firefox) | Clicks and moves had no effect in Qt under Playwright Firefox, and the old editor test passed without verifying anything | Playwright's Firefox driver sends `pointerType: ""`, and Qt for WASM ignores unknown pointer types. A real Firefox sends `"mouse"` | Test-only init script maps `""` to `"mouse"`. The editor test now asserts that screen regions change after each action |
| E15 | Tests (Firefox) | Under Playwright Firefox every typed character reaches a Qt line edit twice ("rc" becomes "rrcc") | Playwright's patched Firefox (Juggler) delivers `keydown` without the handling a real browser gives it (it reaches the window un-prevented) and then also `beforeinput`/`input` on Qt's hidden `<input>`; Qt inserts the character for each. In Chromium Qt stops the `keydown` and no `input` follows | **Closed (2026-12-03): test-driver artefact, not a Qt or Qucs-S Web bug.** A stock Firefox 161 driven over WebDriver BiDi (Playwright `moz-firefox` channel) types "rc_test" correctly, and `persistence.spec.mjs` and `editor.spec.mjs` pass in it (`firefox-stock` project, `QUCS_WEB_FIREFOX`). Tests that type keep skipping Playwright's own Firefox |
| E16 | Tests | After `page.reload()`, Qt sometimes ignored clicks on the menu bar (1 run in 2 or 3) | Not determined. Never reproduced when the tab is closed and the app opened in a new tab | The persistence test closes the tab and opens a new one, which is the user scenario of M3. Clicks are verified with `clickUntilChanged()` |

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
| Time to Qt screen, localhost: Edge / Firefox | 0.9–3.1 s / 2.5–16.9 s (the 16.9 s was a first, uncached run; Docker build: 2.1 s / 2.5 s) |
| Docker build (`scripts/docker-build.sh`, arm64, JOBS=3, 4 GB VM) | image ≈ 5 min (one-off, 4.3 GB). Compile ≈ 8 min. `qucs-s.wasm` 30.4 MB, same as native. Smoke tests pass in Edge and Firefox |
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
- One Firefox run took ≈17 s to start. Later runs took ≈2.5 s, so it was probably an
  uncached first compile. Keep watching it in the smoke tests.

## 7. Answers to open questions
- **Q1 PrintSupport:** links and starts. Runtime printing not yet tested.
- **Q2 Xml:** shipped and working (projects and settings load).
- **Q3 SvgWidgets:** shipped. Component icons render.
- **Q4 Asyncify:** works for every modal dialog tested so far. Size and speed cost still to be measured against a non-Asyncify build.
- **Q6/Q7:** answered by tracing (TECHNICAL_DESIGN.md §4). The QProcess facade gives the seam with no kernel patch.

## 8. Decision (Gate G1)
☑ **Continue.** M1 is met in Chromium and Firefox. Scope unchanged.
