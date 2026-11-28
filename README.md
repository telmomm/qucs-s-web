<p align="center">
  <img src="assets/logos/qucs-s-web-horizontal.svg" alt="Qucs-S Web" width="440">
</p>

<p align="center">
  <strong>Circuit simulation in the browser.</strong><br>
  Bringing the Qucs-S desktop experience to the web with WebAssembly, through an open, reproducible development effort.
</p>

<p align="center">
  <em>Experimental · early development · not yet available for general use</em>
</p>

---

> Adapt Qucs-S for the web. Do not build another Qucs-S.

Qucs-S Web runs the **original** [Qucs-S](https://github.com/ra3xdh/qucs_s)
circuit simulator GUI in a web browser, compiled to WebAssembly with Qt for
WebAssembly and Emscripten. Users install nothing, and all computation runs
on their own machine: the app is a set of static files that can be hosted on
GitHub Pages, with no server-side component.

The project only adds the layers the browser needs:

1. A reproducible WebAssembly build of upstream Qucs-S.
2. Browser file-system and project persistence adapters.
3. A simulation adapter that decouples the GUI from process execution.
4. In-browser simulation with ngspice compiled to WebAssembly ([ADR-0015](docs/adr/0015-local-only-simulation-static-hosting.md)).

## Status

**Milestones M1–M4 and M8 reached (2026-11-28).** The original Qucs-S
26.1.1 GUI compiles to WebAssembly and runs in Chromium-based browsers and
Firefox. You can draw schematics, save and reopen projects (stored in the browser,
with upload and download), and **simulate with ngspice running in the browser**
(DC/AC/transient; results shown in Qucs-S diagrams and checked against
desktop Qucs-S). See [ROADMAP.md](ROADMAP.md) and
[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

<p align="center">
  <img src="docs/images/m1-editor.png" alt="Actual capture: Qucs-S 26.1.1 schematic editor running in the browser (Qucs-S Web, milestone M1)" width="720"><br>
  <sub>Actual capture of the experimental build in MS Edge, milestone M1.</sub>
</p>

<p align="center">
  <img src="docs/images/m4-simulation.png" alt="Actual capture: AC simulation of a passive filter run by ngspice-wasm inside the browser, with the Qucs-S simulation console and diagrams" width="720"><br>
  <sub>Actual capture: an AC simulation run by ngspice compiled to WebAssembly, inside the browser (milestone M4).</sub>
</p>

| Component | Pinned version |
|-----------|----------------|
| Qucs-S upstream | 26.1.1 (`b88d6fe`) |
| Qt for WebAssembly | 6.10.3 (single-threaded) |
| Emscripten | 4.0.7 |
| ngspice | 47 (WebAssembly, `ngspice-wasm/`) |

All pins live in [toolchain.lock](toolchain.lock).

## Repository layout

This is a **temporary monorepo** ([ADR-0008](docs/adr/0008-temporary-monorepo.md)).
`ngspice-wasm/` is designed to be split into its own repository once it is stable.

```text
qucs-s-web/
├── upstream/qucs_s/      Qucs-S as a pinned git submodule (never edited in place)
├── patches/              Minimal, documented patches applied on top of upstream
├── adapters/             Web-specific code: filesystem, simulation, browser glue
├── cmake/                Superbuild helpers and toolchain files
├── emscripten/           Environment and build scripts for the WASM target
├── docker/               Reproducible build image
├── assets/               Brand identity: logos, social preview, brand guide
├── web/                  Branded HTML shell and deployment configs (static hosting)
├── tests/                Build, smoke, project-compatibility and simulation tests
├── scripts/              Upstream sync, patch application, build verification
├── docs/                 Design, audit, ADRs, compatibility matrix
└── ngspice-wasm/         Sub-project: ngspice for WebAssembly, the simulation engine (WP4)
```

## Quick start (developers)

```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git qucs-s-web
cd qucs-s-web
./scripts/docker-build.sh
./scripts/serve.sh build/wasm-docker
```

Then open http://localhost:8000/qucs-s.html.

Full instructions: [docs/BUILDING.md](docs/BUILDING.md).

## Documentation

- [docs/PROJECT.md](docs/PROJECT.md): master scope and planning document
- [ROADMAP.md](ROADMAP.md): step-by-step plan with checkboxes
- [docs/DECISIONS.md](docs/DECISIONS.md): resolved initial questions and remaining open ones
- [docs/UPSTREAM_AUDIT.md](docs/UPSTREAM_AUDIT.md): what in Qucs-S needs adapting
- [docs/adr/](docs/adr/): architecture decision records
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): feature matrix
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md): using the app (files, Browser menu, limits)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): GitHub Pages and other static hosts

## Licence

Qucs-S Web is distributed under the **GNU General Public License v3.0 or
later** ([LICENSE](LICENSE)). Upstream Qucs-S mixes GPL-2.0-or-later and
GPL-3.0-or-later files, so the combined work must be GPL-3.0-or-later. Third-party
components keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
and [ADR-0007](docs/adr/0007-licence-gpl3-or-later.md).

Qucs-S Web is an independent project. It is not affiliated with or endorsed
by the Qucs-S developers. The Qucs-S name identifies the upstream software
this adaptation is based on. The Qucs-S Web brand assets are in
[assets/](assets/) (see [assets/brand/brand-guide.md](assets/brand/brand-guide.md)).
