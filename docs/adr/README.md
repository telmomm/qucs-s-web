# Architecture Decision Records

| ADR | Title | Status |
|-----|-------|--------|
| [0001](0001-keep-qucs-s-as-upstream.md) | Keep Qucs-S as upstream | Accepted |
| [0002](0002-qt-webassembly.md) | Qt for WebAssembly as interface technology | Accepted (G1 passed) |
| [0003](0003-decoupled-simulation.md) | Decoupled simulation | Proposed |
| [0004](0004-remote-backend-primary.md) | Remote backend as main scaling mode | Superseded by 0015 |
| [0005](0005-ngspice-wasm-subproject.md) | ngspice-WASM as independent sub-project | Proposed (critical path since 0015) |
| [0006](0006-no-alternative-ui.md) | No alternative UI | Accepted |
| [0007](0007-licence-gpl3-or-later.md) | Licence GPL-3.0-or-later | Accepted |
| [0008](0008-temporary-monorepo.md) | Temporary monorepo | Accepted |
| [0009](0009-qt-6-10-emscripten-4-0-7.md) | Qt 6.10.3 + Emscripten 4.0.7, single-threaded | Accepted (PoC) |
| [0010](0010-english-documentation.md) | English documentation | Accepted |
| [0011](0011-upstream-submodule-and-patch-series.md) | Upstream submodule + patch series + superbuild | Accepted |
| [0012](0012-docker-canonical-build.md) | Docker as canonical build environment | Accepted |
| [0013](0013-asyncify-for-modal-dialogs.md) | Asyncify for modal dialogs | Accepted (validated in PoC) |
| [0014](0014-qprocess-facade.md) | QProcess facade instead of patching call sites | Accepted |
| [0015](0015-local-only-simulation-static-hosting.md) | Local-only simulation, static hosting on GitHub Pages | Accepted |
| [0016](0016-xyce-wasm-serial.md) | Xyce in the browser: serial build with Trilinos and CLAPACK | Accepted |
| [0017](0017-privacy-friendly-usage-analytics.md) | Privacy-friendly usage analytics (GoatCounter, opt-in at deploy; traffic archive) | Accepted |

New ADRs: copy [0000-template.md](0000-template.md), take the next number, add a row here.
