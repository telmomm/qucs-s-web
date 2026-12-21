# Roadmap

Step-by-step plan derived from [docs/PROJECT.md §18–21](docs/PROJECT.md).
Tick items as they are completed and link the PR or commit. **Do not start a
phase while the previous gate is failing** unless the limitation is written
down and accepted in [docs/DECISIONS.md](docs/DECISIONS.md).

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[-]` closed, won't do (out of scope) · **Gate** = go/no-go decision.

---

## Phase 0: Foundation (WP0) — *done*

- [x] Read master document; record initial decisions ([DECISIONS.md](docs/DECISIONS.md))
- [x] Repository skeleton (monorepo, docs, ADRs, scripts, CI stub)
- [x] Pin Qucs-S 26.1.1 as submodule; create `toolchain.lock`
- [x] Licence decision: GPL-3.0-or-later (ADR-0007)
- [x] Preliminary upstream audit ([UPSTREAM_AUDIT.md](docs/UPSTREAM_AUDIT.md))
- [x] Public repository: https://github.com/telmomm/qucs-s-web (D15)
- [x] English translation of the master document ([docs/PROJECT.md](docs/PROJECT.md))
- [x] First commit + tag `v0.0.0`

**Phase 0 complete (2026-11-27).**

## Phase 1: Feasibility Sprint (WP1 + WP2) → **M1**: *done*

The goal is evidence, not features. The output is
[FEASIBILITY_REPORT.md](docs/FEASIBILITY_REPORT.md).

### 1.1 Reference desktop build
- [x] Build Qucs-S 26.1.1 natively (macOS, Qt 6.10.3) to get reference behaviour (`build/native/qucs/qucs-s.app`)
- [x] Record native build steps in `docs/BUILDING.md#native-reference` (needs the Xcode.app toolchain, see E1)

### 1.2 Toolchain
- [x] Build `docker/Dockerfile` (Ubuntu 24.04 + emsdk 4.0.7 from the official image + Qt 6.10.3; native amd64/arm64) and run `scripts/docker-build.sh`. Smoke tests pass on its output
- [x] Verify Qt Xml, PrintSupport, Svg and SvgWidgets are present in the WASM kit (Q1–Q3)
- [x] `scripts/verify-build.sh` checks versions against `toolchain.lock`
- [x] Native development toolchain (emsdk + aqt) on macOS arm64

### 1.3 First compile, upstream unmodified
- [x] Superbuild configures only `qucs/` + `library/` (D11)
- [x] Run the configure and record every error in the feasibility report
- [x] Classify errors: CMake / missing module / unsupported API / link (E1–E9)

### 1.4 Minimal patches
- [x] ~~Build only the GUI target / optional PrintSupport~~: solved without patches (superbuild; PrintSupport is shipped)
- [x] ~~`Q_OS_WASM` guards for process APIs~~: replaced by the QProcess facade (ADR-0014), with no patch
- [x] `0001`/`0002`: no Qt objects or QSettings during static initialisation (runtime E8/E9)
- [x] Qt WASM finalisation for the plain `add_executable` target (E7)
- [x] Link with `-sASYNCIFY`; preload `library/`
- [x] Each patch documented in `patches/README.md`

### 1.5 Run in the browser
- [x] `scripts/serve.sh` serves the build with correct MIME types
- [x] GUI renders in Chromium (MS Edge) and Firefox (Playwright `tests/smoke/`)
- [x] Basic interaction: place a resistor, open/cancel its modal properties dialog
- [~] Measure: `.wasm` size and load time done; memory pending

**Gate G1 reached on 2026-11-27: continue** ([FEASIBILITY_REPORT.md](docs/FEASIBILITY_REPORT.md)).

**Gate G1 (M1): does the original GUI start and react in the browser with
reasonable patches?**
- Yes → Phase 2.
- Partly → list the blockers and decide whether each one is in or out of scope.
- No → stop and revise scope (PROJECT.md §20.1). Writing a custom editor is **not** a fallback.

## Phase 2: Editor & files (WP3) → **M2, M3**: *done 2026-11-28*

- [x] Skip the desktop first-run dialogs on WASM: the browser defaults seeded at start-up sets WASM defaults, and a placeholder ngspice path keeps the Simulation menu enabled

- [x] Schematic editor smoke checklist: place, wire, edit properties, undo/redo, zoom (`editor.spec.mjs`, Edge + Firefox)
- [x] Browser menu → Upload from computer: the file is copied into the persistent `QucsWorkspace` (`files.spec.mjs`, Edge + Firefox)
- [x] Browser menu → Download file / Download folder as .zip. Our own stored-ZIP writer; the archive passes `unzip -t` and the round trip is byte-identical (`files.spec.mjs`)
- [x] Upload a project .zip: extracted into the workspace with stored or deflate entries and CRC-32 checks. Path traversal, absolute paths and `__MACOSX` are rejected, with size and entry limits (`files.spec.mjs`, Edge + Firefox)
- [~] Chromium native file picker (`showOpenFilePicker`): everything after the dialog is automated with real file handles (`localfiles.spec.mjs`, OPFS). The dialog itself is browser UI that automation cannot drive: **needs a person**, checklist in `docs/COMPATIBILITY.md` ("Manual checks")
- [x] ~~Route `QFileDialog::get*` through an adapter~~: not needed. Qt's own file dialogs browse the persistent virtual file system, and Save As and Open work unmodified
- [x] File > Open from the computer (several files or a .zip), File > Save to computer, write-back on Save in Chromium (File System Access API), without patching upstream (`localfiles.spec.mjs`, Chromium + Firefox)
- [x] Warn before closing the tab with unsaved changes; request persistent storage (`session.spec.mjs`)
- [~] Chromium write-back: automated with real `FileSystemFileHandle` writes (OPFS), not only the in-page fake. Writing to a file on disk through the OS dialog and its permission prompt **needs a person** (same checklist)
- [x] Check E15 (doubled keystrokes) in a real Firefox: a stock Firefox 161 over WebDriver BiDi types correctly; E15 is an artefact of Playwright's patched Firefox. `persistence.spec.mjs` passes there (`firefox-stock` project, `QUCS_WEB_FIREFOX`)
- [x] Persistence: IDBFS + autoPersist on the home directory (Q5). A schematic survives closing the tab (`persistence.spec.mjs`, Edge and stock Firefox)
- [x] Reference projects in `tests/projects/`: 10 upstream examples (RC, RLC, diodes, BJT, op-amp, subcircuit, library part). All give identical desktop netlists after a web save (`compat-desktop.spec.mjs`)
- [x] Round trip with desktop Qucs-S 26.1.1 (`compat-desktop.spec.mjs`, needs `QUCS_S_DESKTOP`). Desktop → web → desktop gives an identical ngspice netlist; a schematic drawn in the web netlists on the desktop. Byte differences are only the version header, view geometry, marker format and one label offset (Q14)
- [x] Fill in `docs/COMPATIBILITY.md` for the editor rows

**Gate G2 (M3): a circuit is created, saved, closed and reopened, and the
file is byte-compatible with desktop Qucs-S.**

**Status (2026-11-27): met in Chromium, with one adjustment.** Saving with
26.1.1 rewrites the version header and view geometry on any platform, so the
check is netlist equivalence, not byte identity. Firefox: met in a stock
Firefox 161 (E15 was a test-driver artefact, closed 2026-12-03).

## Phase 3: Local simulation seam (WP5, reshaped by ADR-0015): *done 2026-11-28*

- [x] Map the simulation call-graph in `extsimkernels/` (Q7, TECHNICAL_DESIGN §4)
- [x] Seam without patching the kernels: QProcess facade + simulation launcher (ADR-0014)
- [x] Clear "engine not loaded" FailedToStart message instead of a hang
- [x] Results format (Q6): the native ngspice output files, written back into the work directory
- [x] Contract v1 in [SIMULATION_API.md](docs/SIMULATION_API.md) (local engine; replaces the remote OpenAPI plan)
- [x] `simulation-seam.spec.mjs`: Simulate sends `spice4qucs.cir` to the engine (fake engine)

## Phase 4: Remote simulation MVP (WP5 second half + WP6 minimal) → **M5, M6**: *closed, out of scope (ADR-0015)*

> **Out of scope (ADR-0015):** simulation is local-only. This phase is kept
> for reference only. Its numerical-comparison work moves to Phase 5.

- [-] ~~Pick the backend stack (Q9)~~: won't do, there is no backend (ADR-0015; Q9 closed)
- [-] ~~`simulation-backend`: API + single worker running pinned ngspice in a container~~: won't do (ADR-0015)
- [-] ~~Isolation baseline: non-root user, CPU/memory/time limits, no network, tmp workdir~~: won't do (ADR-0015). The in-browser engines are sandboxed instead (Phase 7)
- [-] ~~`RemoteApiProvider` in `adapters/simulation/` (QNetworkAccessManager, async polling)~~: won't do (ADR-0015). The local launcher behind the QProcess facade replaces it (ADR-0014)
- [x] Reference circuits simulated from the Qucs-S UI: datasets written and diagrams updated (`simulation.spec.mjs`: AC filter, BJT DC)
- [x] Numerical comparison against desktop Qucs-S + native ngspice 44.2: AC rtol 1e-6, BJT DC rtol 1e-4, all variables (`simulation.spec.mjs` with `QUCS_S_DESKTOP`)
- [x] XSPICE code models (static linking; Qucs-S digital/XSPICE components), see `ngspice-wasm/docs/LIMITATIONS.md`

**Gate G3 (M6): a remote simulation started from Qucs-S Web shows its results
in the original Qucs-S diagrams.**

## Phase 5: ngspice-wasm (WP4) → **M4**: *done 2026-11-28*

**The only simulation path (ADR-0015).** It runs in parallel with Phase 2 and
must not block the editor milestones.

- [x] Audit wokwi/ngspice-wasm and EEsim in depth (D14). Pinned **ngspice-47** (tarball SHA-256)
- [x] Reproducible build in `ngspice-wasm/` (pinned emsdk, Docker): bit-identical `ngspice.wasm` on macOS and in Docker. Integrated in `scripts/docker-build.sh`
- [x] Structured JS API in a Web Worker (`runBatch`, no console, shell/system blocked)
- [x] DC, AC and transient examples, plus regression tests (19 Node + 2 browser)
- [x] Engine in Qucs-S Web: simulation launcher + `web/runtime/qucs-web-sim.js` bridge; follows `.include`/`.lib` files
- [x] DC, AC and transient reference circuits shown in Qucs-S graphs (`simulation.spec.mjs`: AC filter, BJT DC, RC transient + AC)
- [x] Numerical comparison against the desktop with stated tolerances (`simulation.spec.mjs` with `QUCS_S_DESKTOP`; transient interpolated at the desktop time points)
- [x] `.include`/`.lib` files reach the engine (fixed: the EM_JS include pattern lost its backslashes); unknown model parameters only warn (ngspice-wasm patch 0003)
- [x] Measure and document local limits (CPU time, WASM memory) in `docs/COMPATIBILITY.md` ("Local limits"; `scripts/measure-limits.mjs`): time and peak memory per transient point for both engines, and the 4 GB ceiling (ngspice ends cleanly with exit 1)
- [x] Optional: qucsator_rf to WASM spike (Q8). Went beyond a spike: `qucsator-wasm/` is a second engine, shipped in 0.2.0 (dbb4791). Q8 closed
- [x] GNU Octave for *View > Octave Window* (`octave-wasm/`, Q12): emscripten-forge Octave 10.3.0 + line driver, loaded on first use
- [ ] Octave: plots in the dock (a graphics toolkit for the worker), FFTW
- [x] Xyce (serial) in the browser (`xyce-wasm/`, ADR-0016): Xyce 7.10.0 + Trilinos 14.4.0 + CLAPACK, loaded on first use; regression tests against a native Xyce from the same sources
- [ ] Xyce: smaller download (`-Oz`/wasm-opt, dropping unused Trilinos packages), FFTW for harmonic balance

## Phase 6: Scalable backend (WP6) → **M7**: *closed, out of scope (ADR-0015)*

> **Out of scope (ADR-0015):** there is no remote backend.

- [-] ~~Queue + scheduler + N stateless workers~~: won't do (ADR-0015)
- [-] ~~External storage for inputs and results; expiry and cleanup~~: won't do (ADR-0015). Files stay in the browser (IndexedDB)
- [-] ~~Quotas (concurrency, CPU, memory, duration, size)~~: won't do (ADR-0015). The local limits are measured and documented instead (Phase 5)
- [-] ~~Observability (job id, timings, resources; no secrets in logs)~~: won't do (ADR-0015)
- [-] ~~Load and concurrency tests~~: won't do (ADR-0015)

## Phase 7: Integration & security (WP7), local scope (ADR-0015): *done 2026-11-28*

- [x] ~~AuthN/AuthZ~~ and ~~remote project storage~~: out of scope, no server (ADR-0015)
- [x] Threat model for a static, in-browser app (`docs/SECURITY.md`)
- [x] Hostile uploads: zip-slip and zip-bomb limits (`files.spec.mjs`)
- [x] Engine sandboxing: `shell` patched out, `system()`/`popen()` replaced at link time, fresh instance per run (ngspice-wasm tests)
- [x] Failure recovery: Stop in the Qucs-S dialog cancels the engine run (`simulation-seam.spec.mjs`). An engine crash maps to QProcess CrashExit. A missing engine gives a clear FailedToStart message

## Phase 8: Release & maintenance (WP8) → **M8, M9**: *done 2026-11-28 (published on GitHub Pages)*

- [x] Full CI: `pages.yml` runs fetch → patch → Docker build → Chromium smoke tests → publish with licence bundle and BUILD-INFO. `ci.yml` checks patches/shellcheck on every push
- [x] Deploy the build to GitHub Pages from GitHub Actions (ADR-0015): `.github/workflows/pages.yml`, live at <https://telmomm.github.io/qucs-s-web/> since 2026-11-28
- [x] README captures regenerated from the build (`docs-screenshots.spec.mjs`, `CAPTURE_DOCS=1`)
- [x] Rehearse an upstream bump with `scripts/update-upstream.sh` (M8): 26.1.1 → `current` (+251 commits). Patches apply, build OK, the tests caught a toolbar change (docs/UPSTREAM_SYNC.md)
- [x] Licence review: `THIRD_PARTY_LICENSES.txt` is generated from Qt's SPDX SBOMs and `LICENSES/` (66 components, 28 licences). Binary is GPL-3.0 (Qt WASM plugin is GPL-3.0-only; FTL chosen for FreeType). ngspice is added in Phase 5
- [x] User docs (the user manual in `docs/user/`, built with the developer guide and project records for Read the Docs: `docs/conf.py`), deployment guide (`docs/DEPLOYMENT.md`); examples are the reference projects in `tests/projects/`
- [x] Demo examples: File > Examples shows 106 upstream ngspice examples screened against ngspice-wasm (`docs/EXAMPLES.md`)
- [x] Release `v0.1.0` tagged (2026-11-28). Full suite on the Docker artefacts: 27 passed, 15 skipped. Later releases: 0.2.0 (2026-11-28), `v0.3.0` and `v0.3.1` (2026-12-21); see CHANGELOG.md
- [ ] *Deferred, not blocking any milestone:* split `ngspice-wasm/` into its own repository (ADR-0008). Done only once it has users outside Qucs-S Web; until then it stays here on purpose. It already has no build coupling, its own lock, tests and docs, so the split is a mechanical move. `simulation-backend/` is dropped (ADR-0015)

---

## Milestones

| Milestone | Result | Phase | Status |
|-----------|--------|-------|--------|
| M1 | Qucs-S starts in the browser via WASM | 1 | ☑ 2026-11-27 |
| M2 | Schematic editor operational | 2 | ☑ 2026-11-28 |
| M3 | Project created, saved and reopened | 2 | ☑ 2026-11-28 (Chromium); Firefox 2026-12-03 |
| M4 | ngspice-WASM runs reference cases | 5 | ☑ 2026-11-28 (also from the Qucs-S UI) |
| M5 | ~~Qucs-S Web submits a remote simulation~~ | 4 | dropped (ADR-0015) |
| M6 | ~~Remote results shown in Qucs-S~~ | 4 | dropped (ADR-0015) |
| M7 | ~~Backend runs several isolated jobs~~ | 6 | dropped (ADR-0015) |
| M8 | Reproducible upstream update | 8 | ☑ 2026-11-28 (rehearsal on `current`) |
| M9 | First public documented release | 8 | ☑ 2026-11-28 (GitHub Pages) |
