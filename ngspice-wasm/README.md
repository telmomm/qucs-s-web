# ngspice-wasm (sub-project, WP4)

Reproducible ngspice build for WebAssembly with a structured, asynchronous JS API (Web Worker). It is independent of Qucs-S Web and lives in this monorepo only temporarily (ADR-0008). No build references to `../`.

**Status:** not started. It must not block Qucs-S Web milestones M1–M3.

First steps (ROADMAP Phase 5):
1. Audit `wokwi/ngspice-wasm` (MIT, 2022, unpinned emsdk, `minimal-ngspice` branch) and EEsim.
2. Pin the ngspice version → `../toolchain.lock` (`NGSPICE_VERSION`), later its own lock file.
3. Minimal DC/AC/transient build + tests.

Layout follows docs/PROJECT.md §6.2: `upstream/ emscripten/ patches/ src/{api,bindings,filesystem,runtime} examples/ tests/ docs/`.
