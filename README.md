# Qucs-S Web

> Adapt Qucs-S for the web — do not build another Qucs-S.

Qucs-S Web runs the **original** [Qucs-S](https://github.com/ra3xdh/qucs_s)
circuit simulator GUI directly in a web browser, compiled to WebAssembly with
Qt for WebAssembly and Emscripten. No installation of Qucs-S, Qt or simulation
engines is required on the user's machine.

The project only adds the layers the browser needs:

1. A reproducible WebAssembly build of upstream Qucs-S.
2. Browser file-system and project persistence adapters.
3. A simulation adapter that decouples the GUI from local process execution.
4. Remote simulation through an HTTP API (primary mode for multi-user deployments).
5. Optional in-browser simulation with ngspice compiled to WebAssembly.

## Status

**Phase 1 done: milestone M1 reached (2026-11-27).** The original Qucs-S
26.1.1 GUI compiles to WebAssembly and runs in Chromium-based browsers and
Firefox. You can place components and edit their properties. Simulation and
file open/save are not available yet. See [ROADMAP.md](ROADMAP.md) and
[docs/FEASIBILITY_REPORT.md](docs/FEASIBILITY_REPORT.md).

| Component | Pinned version |
|-----------|----------------|
| Qucs-S upstream | 26.1.1 (`b88d6fe`) |
| Qt for WebAssembly | 6.10.3 (single-threaded) |
| Emscripten | 4.0.7 |
| ngspice | TBD (WP4) |

All pins live in [toolchain.lock](toolchain.lock).

## Repository layout

This is a **temporary monorepo** ([ADR-0008](docs/adr/0008-temporary-monorepo.md)).
`ngspice-wasm/` and `simulation-backend/` are designed to be split into their
own repositories once they are stable.

```text
qucs-s-web/
├── upstream/qucs_s/      Qucs-S as a pinned git submodule (never edited in place)
├── patches/              Minimal, documented patches applied on top of upstream
├── adapters/             Web-specific code: filesystem, simulation, browser glue
├── cmake/                Superbuild helpers and toolchain files
├── emscripten/           Environment and build scripts for the WASM target
├── docker/               Reproducible build image
├── web/                  HTML shell and deployment configs (static hosting)
├── tests/                Build, smoke, project-compatibility and simulation tests
├── scripts/              Upstream sync, patch application, build verification
├── docs/                 Design, audit, ADRs, compatibility matrix
├── ngspice-wasm/         Sub-project: ngspice for WebAssembly (WP4)
└── simulation-backend/   Sub-project: remote simulation API and workers (WP6)
```

## Quick start (developers)

```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git qucs-s-web
cd qucs-s-web
./scripts/apply-patches.sh          # applies patches/series onto upstream/qucs_s
docker build -t qucs-s-web-build -f docker/Dockerfile .
docker run --rm -v "$PWD":/src qucs-s-web-build ./emscripten/build.sh
./scripts/serve.sh                  # serves build/wasm on http://localhost:8000
```

Full instructions: [docs/BUILDING.md](docs/BUILDING.md).

## Documentation

- [docs/PROJECT.md](docs/PROJECT.md): master scope and planning document
- [ROADMAP.md](ROADMAP.md): step-by-step plan with checkboxes
- [docs/DECISIONS.md](docs/DECISIONS.md): resolved initial questions and remaining open ones
- [docs/UPSTREAM_AUDIT.md](docs/UPSTREAM_AUDIT.md): what in Qucs-S needs adapting
- [docs/adr/](docs/adr/): architecture decision records
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): feature matrix

## Licence

Qucs-S Web is distributed under the **GNU General Public License v3.0 or
later** ([LICENSE](LICENSE)). Upstream Qucs-S mixes GPL-2.0-or-later and
GPL-3.0-or-later files, so the combined work must be GPL-3.0-or-later. Third-party
components keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
and [ADR-0007](docs/adr/0007-licence-gpl3-or-later.md).

Qucs-S Web is an independent project. It is not affiliated with or endorsed
by the Qucs-S developers.
