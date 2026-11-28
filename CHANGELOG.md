# Changelog
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: SemVer (PROJECT.md §15.2).

## [Unreleased]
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
