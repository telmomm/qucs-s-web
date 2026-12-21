<p align="center">
  <img src="assets/logos/qucs-s-web-horizontal.svg" alt="Qucs-S Web" width="440">
</p>

<p align="center">
  <strong>Circuit simulation in the browser.</strong><br>
  The original Qucs-S circuit simulator, with ngspice, Qucsator-RF and Xyce, compiled to WebAssembly.<br>
  Nothing to install. Nothing leaves your computer.
</p>

<p align="center">
  <a href="https://telmomm.github.io/qucs-s-web/?ref=github"><strong>▶ Try it now: telmomm.github.io/qucs-s-web</strong></a><br>
  <a href="https://qucs-s-web.readthedocs.io/en/latest/"><strong>📖 Documentation: qucs-s-web.readthedocs.io</strong></a>
</p>

<p align="center">
  <em>Beta · runs in Chrome, Edge and Firefox on desktop · <a href="https://qucs-s-web.readthedocs.io/en/latest/user/limitations.html">known limits</a></em>
</p>

<p align="center">
  <a href="https://telmomm.github.io/qucs-s-web/?ref=github-gif">
    <img src="docs/images/demo.gif" alt="Demo: the Qucs-S Web landing page, Launch, File > Examples opens an AC filter example, Simulation > Simulate runs ngspice inside the page, and the Qucs-S diagrams show the gain and phase" width="800">
  </a><br>
  <sub>Real recording of the published site: open an example, simulate with ngspice running inside the page, see the results in the Qucs-S diagrams (<a href="docs/images/demo.mp4">MP4</a>).</sub>
</p>

---

> Adapt Qucs-S for the web. Do not build another Qucs-S.

## What this project does

[Qucs-S](https://github.com/ra3xdh/qucs_s) is a desktop circuit simulator:
a Qt application that draws schematics and runs external simulators
(ngspice, Xyce, Qucsator-RF) as separate programs. Qucs-S Web makes **that
same application** run in a browser tab, instead of writing a new simulator:

- **The Qucs-S GUI is compiled, unchanged, to WebAssembly** with Qt for
  WebAssembly and Emscripten. Only two small upstream patches were needed
  ([patches/](patches/)).
- **The simulators are compiled to WebAssembly too** and run in Web Workers:
  ngspice 47 (with XSPICE), Qucsator-RF 1.0.7, Xyce 7.10 (with Trilinos), and
  GNU Octave 10.3 for the Octave window.
- **Where Qucs-S starts a program, a small adapter hands the job to the
  matching worker instead** (a `QProcess` facade), and writes the results
  back where Qucs-S expects them. The simulator kernels in Qucs-S are not
  modified.
- **Your files stay in your browser** (IndexedDB) and can be opened from and
  saved to your computer. Results are checked against desktop Qucs-S in CI.
- **The whole app is static files on GitHub Pages**: no server, no account.
- **A link can open a circuit straight away**, for lab sheets and course
  notes: a bundled example
  ([`?example=templates_ngspice/AC_Passive_analysis.sch`](https://telmomm.github.io/qucs-s-web/qucs-s.html?example=templates_ngspice/AC_Passive_analysis.sch))
  or a schematic published on GitHub (`?open=https://github.com/…/circuit.sch`).
  See [Open a circuit from a link](docs/user/links.md).

```mermaid
flowchart LR
    subgraph tab["Browser tab"]
        gui["Qucs-S 26.1.1 GUI<br/>(Qt for WebAssembly)"]
        facade["QProcess facade<br/>(adapters/)"]
        subgraph workers["Web Workers"]
            ng["ngspice-wasm"]
            qa["qucsator-wasm"]
            xy["xyce-wasm"]
            oc["octave-wasm"]
        end
        fs[("Browser storage<br/>IndexedDB")]
        gui -->|runs a simulator| facade
        facade -->|netlist| workers
        workers -->|results| facade
        facade -->|dataset files| gui
        gui <--> fs
    end
    pages["GitHub Pages<br/>(static files)"] -->|downloaded once| tab
    pc["Your computer"] <-->|"File: Open / Save to computer"| gui
```

## Status

**Version 0.3.1 released; milestones M1–M4 and M8 reached.** The original
Qucs-S 26.1.1 GUI compiles to WebAssembly and runs in Chromium-based browsers
and Firefox. What works today:

- **Draw and edit** schematics with the full Qucs-S editor.
- **Open and save your own files:** *File > Open* reads files (or a project
  `.zip`) from your computer; *File > Save to computer* puts a copy back. In
  Chrome and Edge, *Save* also updates the original file on your computer.
- **Projects persist in the browser** (IndexedDB), with a warning before
  closing the tab with unsaved changes. Persistent storage is requested so the
  browser does not evict your projects.
- **Simulate with ngspice running in the browser** (DC, AC, transient;
  results in Qucs-S diagrams, checked against desktop Qucs-S).
- **Simulate with Qucsator-RF in the browser** (S-parameters, AC, DC,
  transient, harmonic balance, noise): choose *Qucsator* in the toolbar.
- **File > Examples:** over 100 upstream Qucs-S examples ready to open and
  simulate.
- **Tools menu:** filter and active filter synthesis, line calculation,
  attenuator and power combiner synthesis, S-parameter viewer, RxCalc,
  matching circuit, text editor and the data files converter run inside the
  page.
- **XSPICE in the browser:** digital gates and flip-flops, ADC/DAC bridges
  and the standard analog code models (for example the 555 timer example).
- **Octave window:** *View > Octave Window* runs GNU Octave 10.3.0 in the
  page (downloaded on first use; no plots).
- **Xyce in the browser:** select *Xyce* in the simulator selector: Xyce
  7.10 (serial) runs DC, AC, transient, noise, S-parameter, harmonic balance
  and sensitivity analyses in the page (`xyce-wasm/`, about 6.7 MB on first
  use).
- Not available: features that need desktop programs, such as RF Layout
  (disabled), and loading extra XSPICE code model libraries (`.cm` files). See
  [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) and [ROADMAP.md](ROADMAP.md).

<p align="center">
  <img src="docs/images/editor.png" alt="Actual capture: Qucs-S 26.1.1 running in the browser, with an upstream example opened from File > Examples" width="720"><br>
  <sub>Actual capture: an upstream example opened from <em>File &gt; Examples</em>.</sub>
</p>

<p align="center">
  <img src="docs/images/file-menu.png" alt="Actual capture: the File menu with Open (from your computer), Open from browser storage, Save to computer and Examples" width="480"><br>
  <sub>Actual capture: the <em>File</em> menu connects browser storage with your computer.</sub>
</p>

| Component | Pinned version |
|-----------|----------------|
| Qucs-S upstream | 26.1.1 (`b88d6fe`) |
| Qt for WebAssembly | 6.10.3 (single-threaded) |
| Emscripten | 4.0.7 |
| ngspice | 47 (WebAssembly, `ngspice-wasm/`) |
| Qucsator-RF | 1.0.7 (WebAssembly, `qucsator-wasm/`) |
| Xyce | 7.10.0 with Trilinos 14.4.0 (WebAssembly, `xyce-wasm/`) |
| GNU Octave | 10.3.0 (emscripten-forge, `octave-wasm/`) |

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

**Read it at [qucs-s-web.readthedocs.io](https://qucs-s-web.readthedocs.io/en/latest/)**: a user manual, a
developer guide and the project records, one version per release. It is
built from [docs/](docs/) with Sphinx (`docs/conf.py`); the same files read
well on GitHub:

- [User manual](https://qucs-s-web.readthedocs.io/en/latest/user/index.html) ([docs/user/](docs/user/index.md)): what
  is different in the browser (files, simulators, shortcuts, links, limits)
- [Developer guide](https://qucs-s-web.readthedocs.io/en/latest/developer/index.html): building, adapters, engines
  and tests
- [docs/PROJECT.md](docs/PROJECT.md): master scope and planning document
- [ROADMAP.md](ROADMAP.md): step-by-step plan with checkboxes
- [docs/DECISIONS.md](docs/DECISIONS.md): resolved initial questions and remaining open ones
- [docs/UPSTREAM_AUDIT.md](docs/UPSTREAM_AUDIT.md): what in Qucs-S needs adapting
- [docs/adr/](docs/adr/): architecture decision records
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): feature matrix
- [docs/EXAMPLES.md](docs/EXAMPLES.md): the examples shipped in *File > Examples*
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): GitHub Pages and other static hosts
- [docs/PRIVACY.md](docs/PRIVACY.md): what the published site counts (and what it never sends)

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
