# Qucs-S Web — Master definition, architecture and planning document

| | |
|---|---|
| **Project** | Qucs-S Web |
| **Repository** | `qucs-s-web` |
| **Type** | Open-source web adaptation and distribution of Qucs-S |
| **Status** | Technical proposal / feasibility phase |
| **Document version** | 0.1.1 (English translation of 0.1.0) |
| **Date** | 2026-11-27 |
| **Reference project** | [Qucs-S](https://github.com/ra3xdh/qucs_s) |

> The Spanish original (v0.1.0) is kept unchanged in
> [`base_docs/qucs-s-web_PROJECT.md`](../base_docs/qucs-s-web_PROJECT.md).
> Decisions taken after v0.1.0 are recorded in [DECISIONS.md](DECISIONS.md)
> and [adr/](adr/), not in this file. Where they refine the text, a
> **[Update]** note links to them.

---

## 1. Executive summary

Qucs-S Web aims to provide a version of Qucs-S accessible directly from a
browser, without the user installing Qucs-S, Qt or simulation engines.

The chosen strategy is to **reuse the interface and as much code as possible
from the original Qucs-S project**, compiling it to WebAssembly with Qt for
WebAssembly and Emscripten. The project does not intend to develop an
alternative schematic editor or reimplement Qucs-S features from scratch.

The project will only add the layers required to:

1. Compile and run Qucs-S in compatible browsers.
2. Adapt file-system access and project persistence.
3. Separate the interface from the execution of simulation engines.
4. Allow local in-browser simulations when a compatible WebAssembly engine exists.
5. Allow remote simulations through an API, as the main option for
   multi-user, scalable deployments.
6. Maintain a sustainable relationship with the upstream Qucs-S repository
   and make it easy to incorporate its updates.

The solution is an independent open-source project, reusable outside REMELEC.
REMELEC may deploy and integrate it as an electronic simulation service, but
must not become a mandatory conceptual or technical dependency.

### 1.1 Guiding principle

> Adapt Qucs-S for the web, do not create another Qucs-S.

The interface, circuit model, component library, formats and original
workflows must be preserved whenever technically viable.

### 1.2 Expected result

A user opens a URL, loads or creates a project, uses the original Qucs-S
schematic editor, configures an analysis, runs the simulation and views the
results from the browser.

The interface runs on the client via WebAssembly. Simulation can run:

- **Locally:** inside the browser, with an engine compiled to WebAssembly,
  when the engine's capabilities and limitations allow it.
- **Remotely:** on server workers through a simulation API. This is the
  preferred mode for a multi-user, scalable platform.

---

## 2. Goals and scope

### 2.1 Main goals

- [ ] Run the original Qucs-S GUI in a browser via Qt WebAssembly.
- [ ] Keep the original schematic editor, avoiding replacing it with a custom UI.
- [ ] Keep the component library and component properties.
- [ ] Preserve, as far as possible, compatibility with Qucs-S project formats.
- [ ] Adapt project storage and loading to the browser environment.
- [ ] Decouple external simulator execution from the interface.
- [ ] Implement a remote simulation mechanism through an API.
- [ ] Investigate and, if viable, offer ngspice compiled to WebAssembly as an optional local engine.
- [ ] Make it easy to incorporate new Qucs-S versions.
- [ ] Provide reproducible builds, automated tests and development documentation.
- [ ] Design the solution so it can be deployed independently of REMELEC.

### 2.2 Secondary goals

- Provide a static web distribution that can be hosted on any compatible HTTP server.
- Allow different backend instances to serve simulation jobs.
- Make it easy to add other engines in the future, such as Xyce, as long as
  their licences, dependencies and technical requirements allow it.
- Offer a stable integration interface for other projects that want to use ngspice-WASM.
- Have an architecture that allows integrating authentication, user
  management and external storage without putting those responsibilities in the Qucs-S core.

### 2.3 Initially out of scope

- Rewriting the GUI with React, Vue, Svelte or another web framework.
- Creating an alternative schematic editor.
- Replicating every Qucs-S feature before having a first working build.
- Guaranteeing compatibility with every engine and component from the first version.
- Real-time multi-user collaboration on the same schematic.
- Developing an LMS or teaching-management system.
- Incorporating remote laboratory hardware into the Qucs-S Web core.
- Guaranteeing operation on small mobile devices.
- Executing arbitrary code or operating-system commands sent by users.

---

## 3. Design principles

### 3.1 Upstream first

Qucs-S must remain the main project from which the solution derives. Own
modifications must be minimal, justified and isolated. Whenever possible:

- Use the upstream repository as a Git submodule or an equivalent version-pinning mechanism.
- Keep own changes in separate patches.
- Avoid manually copying upstream code.
- Avoid modifying original files if the functionality can be added through an adaptation layer.
- Document each patch, its reason, scope and affected versions.
- Periodically test the application against new upstream versions.

**[Update]** Implemented as a pinned submodule plus a patch series: [ADR-0011](adr/0011-upstream-submodule-and-patch-series.md).

### 3.2 Separation of responsibilities

The client application must not be responsible for user management, global
queues, quotas, centralised storage or worker administration. The backend
must not implement the GUI or replicate the Qucs-S editor.

### 3.3 Horizontal scalability

The web distribution must be static and must not require a desktop graphical
session per user. Simulation jobs must be distributable across independent
workers. The architecture must allow adding or removing workers without
modifying the frontend.

### 3.4 Secure by default

Projects and netlists are untrusted input. No user may execute arbitrary
operating-system commands, access other users' files or consume unlimited resources.

### 3.5 Verifiable compatibility

Full compatibility with Qucs-S will not be claimed until a test matrix covers
the corresponding features.

### 3.6 Reproducibility

The versions of Qucs-S, Qt, Emscripten, ngspice, compilers, dependencies and
containers must be pinned in reproducible builds. **[Update]** See [`toolchain.lock`](../toolchain.lock).

---

## 4. General architecture

Four main blocks:

1. Qucs-S WebAssembly client.
2. Web environment adapters.
3. Remote simulation service.
4. Optional local simulation engine.

### 4.1 Logical diagram

```text
                         USER
                           |
                        Browser
                           |
                  HTML / JavaScript / WASM
                           |
                 +---------------------+
                 |     Qucs-S Web      |
                 |  Qt6 WebAssembly    |
                 |  Qucs-S GUI         |
                 |  Schematic editor   |
                 |  Components         |
                 |  Plots              |
                 +----------+----------+
                            |
                      Web adapters
                            |
               +------------+------------+
               |                         |
       Local simulation          Remote simulation
       (optional)                (recommended)
               |                         |
        ngspice-WASM               HTTPS / REST
               |                         |
       Runs in browser           Simulation API
                                         |
                                  Scheduler / Queue
                                         |
                             +-----------+-----------+
                             |                       |
                         Worker A                Worker N
                         ngspice                 ngspice
                             +-----------+-----------+
                                         |
                                Results and files
                                         |
                                      Storage
```

### 4.2 Qucs-S WebAssembly client

Responsibilities: run the original Qucs-S GUI; render the schematic editor;
handle component interaction; allow property editing; manage projects in the
browser file environment; generate or prepare simulation data; send remote
simulation requests; receive results and show them through the original
plotting mechanisms when possible.

Main technologies: C++, Qt 6, Qt for WebAssembly, Emscripten, and the HTML and
JavaScript generated by the Qt toolchain. No alternative frontend framework
will be added unless a concrete, justified need requires it.

### 4.3 Web environment adapters

Specific adapters will resolve the differences between a desktop and the
browser: file system; persistence; open/save dialogs; project import/export;
simulation execution; HTTP communication; asynchronous task management;
progress and error notifications. Own logic must be kept separate from the
original Qucs-S classes whenever possible.

### 4.4 Remote backend

An independent service, deployable in containers with horizontally scalable
workers. Responsibilities: receive simulation jobs; validate inputs; apply
quotas and limits; create isolated execution environments; run the SPICE
engine; collect results; manage job state; allow result download; keep users
and projects isolated.

### 4.5 Optional local simulation

ngspice compiled to WebAssembly may be offered as local mode if it is shown
that compilation is technically viable, the functions Qucs-S needs are
available, performance and memory are acceptable, the integration API is
stable, and browser limitations are documented. The first working version of
Qucs-S Web must not depend on ngspice-WASM being finished.

---

## 5. Relationship with upstream projects

### 5.1 Qucs-S

Repository: https://github.com/ra3xdh/qucs_s. Before modifying the project,
audit: build system and CMake; Qt version and modules; external dependencies;
linked libraries; OS-specific APIs; file and path handling; `QProcess` use and
external program execution; simulation engine integration; schematic, symbol,
dataset and diagram formats; resources, plugins and component libraries;
features that cannot be moved to the browser. **[Update]** Preliminary audit: [UPSTREAM_AUDIT.md](UPSTREAM_AUDIT.md).

### 5.2 Qt for WebAssembly

Documentation: https://doc.qt.io/qt-6/wasm.html. The Qt and Emscripten
versions must be chosen as a compatible pair and pinned. Do not assume that
every Qt module or every API used by Qucs-S is available or behaves the same
in WebAssembly. **[Update]** Qt 6.10.3 + Emscripten 4.0.7: [ADR-0009](adr/0009-qt-6-10-emscripten-4-0-7.md).

### 5.3 ngspice

Repository: https://github.com/ngspice/ngspice. Reference engine for the first
simulation integration. Study two execution modes: as an isolated process or
service on the server, and compiled to WebAssembly in the browser. For the
backend, evaluate both independent processes and ngspice's shared-library
API, prioritising isolation, stability, reproducibility and resource control.

### 5.4 Existing ngspice-WASM implementations

Audit before developing an own build: https://github.com/wokwi/ngspice-wasm.
The audit checks maintenance status, ngspice commit/version, Emscripten
version, own patches, licence, public API, netlist input, file handling,
result output, model and analysis support, documented limitations, tests and
examples, and how easy it is to update ngspice upstream. A dependency will not
be adopted only because it produces a WASM file. **[Update]**
`SpiceSharp/ngspice_wasm` does not exist (D13). wokwi is a reference only (D14).

---

## 6. Repositories and software components

Three repositories are proposed; development may start as a temporary
monorepo. **[Update]** Temporary monorepo chosen: [ADR-0008](adr/0008-temporary-monorepo.md).

### 6.1 Main repository `qucs-s-web`

Responsible for adapting and distributing Qucs-S for the browser. The
indicative structure (README, LICENSE, CONTRIBUTING, SECURITY, CITATION,
CMakeLists, `upstream/`, `patches/`, `cmake/`, `emscripten/`, `adapters/`,
`web/`, `tests/`, `docs/`, `scripts/`) must be adjusted to the real structure
of the Qucs-S repository. The implemented layout is described in the root
[README](../README.md).

### 6.2 Sub-project `ngspice-wasm`

Provides a reproducible ngspice build for WebAssembly and a JavaScript API.
Structure: `upstream/ngspice`, `emscripten/`, `patches/`,
`src/{api,bindings,filesystem,runtime}`, `examples/{dc,ac,transient}`,
`tests/{netlists,regression,browser}`, `dist/`,
`docs/{API,BUILDING,LIMITATIONS,UPSTREAM}.md`.

The public API must at least allow: initialising the engine; creating or
cleaning an execution environment; loading a netlist and required models;
running a simulation; capturing errors and messages; getting results in a
documented format; cancelling a run where technically possible; releasing
resources. Do not expose an arbitrary command console as the public interface.
The API must provide structured operations and validate inputs.

### 6.3 Backend

Centralised simulation execution and job management. Structure: `api/`,
`scheduler/`, `queue/`, `workers/{ngspice,xyce}`, `storage/`, `security/`,
`deployment/{docker,compose}`, `tests/`,
`docs/{API,SECURITY,SCALING,OPERATIONS}.md`. It may be developed and
deployed by REMELEC, but its interfaces must be documented for external
integrations. **[Update]** Named `simulation-backend` (D7).

---

## 7. Compiling Qucs-S for WebAssembly

### 7.1 First test: build without functional changes

The first goal is not for Qucs-S to simulate. It is to check that the
application compiles and starts in the browser.

1. Select a specific Qucs-S version.
2. Identify the compatible Qt version.
3. Install the Emscripten version that Qt version requires.
4. Configure the build environment.
5. Try to compile the original project without functional patches.
6. Record CMake, dependency and unsupported-API errors.
7. Create the minimal patches needed for a build.
8. Publish a test page that starts the application.
9. Verify rendering and basic editor interaction.

Acceptance: the application loads in a compatible desktop browser; the
original Qucs-S interface is displayed; no remote desktop is required; no
software installation is needed on the user's machine; features that do not
start or are unavailable are documented.

### 7.2 Reproducible toolchain

Pin: Qucs-S version and commit; Qt; Emscripten; CMake; compiler and auxiliary
tools; dependencies; compile options; link options and memory configuration.
Development and production builds must be distinct.

### 7.3 Qt compatibility

Audit the modules Qucs-S uses and check their availability in the selected Qt
WebAssembly version. Do not assume that a module available in native Qt is
necessarily available in the WebAssembly configuration.

---

## 8. File system and projects

The browser has no traditional file system. An explicit strategy is required.

### 8.1 Requirements

Create, open, save, import and export projects; manage associated symbols and
models; avoid data loss when closing or reloading the tab; keep compatibility
with the original formats.

### 8.2 Initial strategy

First implement an import/export flow using the Emscripten virtual file system
and the browser's upload/download capabilities. Then evaluate persistence in
IndexedDB through Emscripten, verifying real behaviour in the target browsers.

### 8.3 Future strategy

The backend may offer centralised storage per user or project. The
application must work in two modes: **local** (projects stored in the
browser or imported/exported by the user) and **remote** (projects managed
through an API and centralised storage). There must be no mandatory backend
dependency to open the interface or edit a circuit.

### 8.4 Compatibility

Create reference projects with RC and RL circuits, resistive dividers, diodes,
transistors, op-amps, subcircuits, external models and different analysis
types. Test open, edit, save and reopen in desktop Qucs-S and Qucs-S Web.

---

## 9. Simulation architecture

### 9.1 Problem

The desktop application can run external programs and use OS APIs. A
WebAssembly module in the browser cannot launch arbitrary processes via
`QProcess`, so the execution mechanism must be adapted.

### 9.2 Abstraction interface

Design an internal execution interface that decouples Qucs-S from the
concrete simulation mechanism:

```text
SimulationRequest
    |
    v
SimulationProvider
    +---- LocalWasmProvider
    +---- RemoteApiProvider
    +---- UnsupportedProvider
```

The code requesting a simulation must not need to know whether the engine is
in the browser or on the server. The concrete API must follow the real
patterns of the Qucs-S code. Do not impose this abstraction if the original
architecture allows a simpler, less invasive integration.

### 9.3 Remote simulation flow

1. The user configures the analysis.
2. Qucs-S prepares the netlist.
3. The adapter validates and packages the files.
4. The client sends the request to the Simulation API.
5. The backend validates the user, quota and content.
6. The scheduler assigns the job to a worker.
7. The worker runs ngspice in an isolated environment.
8. The worker collects datasets, logs and errors.
9. The backend records the state and stores the results.
10. The client receives the result.
11. Qucs-S loads and displays the data.

### 9.4 Conceptual API

Indicative, not a final contract. See [SIMULATION_API.md](SIMULATION_API.md).

- `POST /api/v1/simulations` (`Authorization: Bearer`, `multipart/form-data`):
  netlist, allowed models and auxiliary files, run configuration, project id,
  correlation id → `{"job_id": "...", "status": "queued"}`.
- `GET /api/v1/simulations/{job_id}` → `{"job_id": "...", "status": "running", "progress": null}`.
- `GET /api/v1/simulations/{job_id}/results`.

Minimum states: `queued`, `running`, `succeeded`, `failed`, `cancelled`,
`expired`. Do not invent a progress percentage when the engine does not
provide reliable information.

### 9.5 Result format

The exchange format should be engine-independent where possible. Evaluate
native Qucs-S datasets, ngspice output formats, CSV for signals and sweeps,
JSON for metadata, units, names and structure. Do not convert all output to
JSON without evaluating size: binary or tabular formats may be preferable for
large results.

### 9.6 Isolated execution

Each job runs with: an exclusive working directory; limited identity and
permissions; CPU, memory and maximum-time limits; file-size and output
limits; no unnecessary network access; file system limited to the workspace;
guaranteed cleanup on completion or expiry. Netlists and external models are
untrusted content.

---

## 10. ngspice-WASM sub-project

### 10.1 Goal

A reproducible distribution of ngspice compiled to WebAssembly, with an API
usable from web applications, independent of Qucs-S Web.

### 10.2 Strategy

1. Audit existing implementations.
2. Pin an upstream ngspice version.
3. Review dependencies and libraries.
4. Check which parts compile with Emscripten.
5. Identify unavailable dependencies.
6. Determine which simulation features can be tested.
7. Define the JavaScript/C API.
8. Create a minimal build.
9. Add regression tests.
10. Document limitations.

### 10.3 Minimum test cases

DC, AC and transient analysis; parametric sweeps if supported; diode and
transistor models; subcircuits; models included from external files; syntax
errors; cancellation and resource release.

### 10.4 Proposed API

Asynchronous from JavaScript, never blocking the browser main thread.
Illustrative only. This is not an existing API:

```javascript
const engine = await NgspiceWasm.create();
const result = await engine.simulate({ netlist: "...", files: [] });
console.log(result.status, result.outputs);
engine.dispose();
```

### 10.5 Browser workers

Evaluate Web Workers to run the engine without blocking the UI. pthreads and
SharedArrayBuffer depend on cross-origin isolation headers. Do not enable them
by default without documenting the deployment implications.

### 10.6 Licence and attribution

ngspice and its dependencies have their own licence terms. Review each one and
keep copyright notices, licence texts and attributions. Do not assume the
whole project has a single licence because it is distributed alongside Qucs-S.

---

## 11. Scalable simulation backend

### 11.1 Components

HTTP API; authentication and authorisation; request validation; job queue;
scheduler; simulation workers; project storage; result storage; logging and observability.

### 11.2 Initial design

Start simple: one API service, one queue, one or more containerised workers,
persistent storage, and a database for metadata and state. The concrete queue
and database technology will be chosen according to load and operational
needs. Do not introduce Kubernetes, a distributed database or unnecessary
services in the first version.

### 11.3 Scalability

The worker is stateless with respect to the application: it receives a job,
fetches its inputs, runs, publishes results and terminates. Project and result
storage is external to the worker container. Capacity grows by adding workers.

### 11.4 Quotas

Configurable limits per user or group: concurrent simulations, max CPU, max
memory, max duration, max project size, number of auxiliary files, max result
size, number of queued jobs.

### 11.5 Observability

Log job id, user or technical principal, engine version, wait time, run time,
resource consumption, result, error code, input and output sizes. Avoid
storing tokens, secrets or unnecessary sensitive content in logs.

---

## 12. Security

Security is part of the initial design.

### 12.1 Main risks

Malicious netlists or netlists designed to exhaust resources; tampered
external models; access to files outside the working directory; arbitrary
command execution; denial of service through intensive simulations;
cross-access between projects and users; token exposure; compromised
dependencies; very large results or files.

### 12.2 Controls

Never run arbitrary client-supplied commands; no file paths outside the
workspace; never mount the Docker socket in workers; run workers as an
unprivileged user; apply resource limits; restrict network access; validate
file types and sizes; apply quotas; isolate jobs; use HTTPS; protect
credentials; keep dependencies updated; scan container images; explicitly
test the isolation boundaries.

### 12.3 Qucs-S features that cannot be moved to the web

Features that run external commands, arbitrary scripts or system utilities
must be disabled or redesigned in the web environment. Do not try to emulate
every desktop capability indiscriminately inside the browser.

---

## 13. Functional compatibility

A compatibility matrix is maintained in [COMPATIBILITY.md](COMPATIBILITY.md).
Every feature must have a reproducible test case and an expected result.

---

## 14. Testing and quality

- **Build tests:** clean build from a reproducible environment; cached
  build; detection of unsupported dependencies; verification of generated artefacts.
- **Browser tests:** start with current Chromium-based and Firefox desktop
  browsers. Add Safari once the chosen Qt/Emscripten combination is validated.
  Check loading, rendering, keyboard, mouse, menus and dialogs, resizing,
  memory, file upload/download, persistence and error recovery.
- **Simulation tests:** compare desktop Qucs-S and Qucs-S Web results for the
  same projects and engine versions, with justified numerical tolerances
  rather than mandatory bit-for-bit equality.
- **Regression tests:** a versioned collection of reference circuits. Every
  change to Qucs-S, Qt, Emscripten or ngspice runs the relevant suite.
- **Load tests:** users with the app open, concurrent simulations, wait time,
  run time, memory and CPU per worker, result size, behaviour on job
  cancellation and on worker restart.

---

## 15. Continuous integration and distribution

### 15.1 CI

The pipeline must: fetch the pinned Qucs-S; prepare the toolchain; apply the
patches; compile; run tests; generate web artefacts; publish test artefacts;
generate version and licence metadata.

### 15.2 Versioning

Semantic versioning for Qucs-S Web (`MAJOR` = incompatible integration/API
changes, `MINOR` = compatible features, `PATCH` = compatible fixes). Record
separately the versions of Qucs-S upstream, Qt, Emscripten, ngspice, the
backend API and the adapters.

### 15.3 Distribution

The frontend is distributed as static files (HTML, JavaScript, WASM, Qt
resources and data). The web server must serve WebAssembly with the correct
MIME types. If pthreads or other features requiring origin isolation are used,
configure and test COOP and COEP headers as the build requires.

### 15.4 Caching

Versioned artefacts may use long-lived caching. The entry HTML must allow
discovering new versions without being stuck on an old cache.

---

## 16. Upstream updates

Essential to keep Qucs-S Web from turning into a hard-to-maintain fork.

- **Policy:** follow upstream; never rewrite upstream history; keep patches
  small; document modifications; avoid cosmetic changes; take upstream fixes
  whenever applicable; maintain a verifiable integration branch.
- **Procedure:** detect the new version; review changelog and commits; update
  the upstream reference; apply own patches; resolve conflicts; build with the
  pinned toolchain; run GUI tests; run simulation tests; update the
  compatibility matrix; publish a Qucs-S Web release. See [UPSTREAM_SYNC.md](UPSTREAM_SYNC.md).
- **Automation:** a periodic check may open an issue or update PR. Never
  publish a new version automatically without passing the tests.

---

## 17. Licences and intellectual property

A formal licence review is required before publishing binaries or derived
code. Review at least: Qucs-S, Qt and its modules, Emscripten, ngspice,
additional libraries, third-party component models, graphics and
documentation. The main repository's licence must not be automatically
attributed to every included component.

- **Qucs-S:** check the licence file and notices of the incorporated commit.
  **[Update]** `COPYING` is GPL-2.0. The headers are mostly GPL-2.0-or-later, but 4 files
  are GPL-3.0-or-later, so the combined work is GPL-3.0-or-later ([ADR-0007](adr/0007-licence-gpl3-or-later.md)).
- **Qt:** check which modules are used and under which terms they are
  distributed. Not all modules have the same terms.
- **ngspice-WASM:** keep ngspice and dependency copyright and licence notices;
  document patches and how to rebuild the artefacts.
- **Binary distribution:** include the notices, licence texts, attributions
  and corresponding source code each licence requires.

This document is not a substitute for a legal review of the distribution terms.

---

## 18. Work packages

| WP | Goal | Key deliverables | Exit criterion |
|----|------|------------------|----------------|
| WP0 Management & definition | Establish project, scope, decisions, method | Master doc, README, ADRs, contribution policy, risk register, version policy, repos | Scope and architecture approved |
| WP1 Qucs-S audit | Real feasibility of Qt WASM | `UPSTREAM_AUDIT.md`, dependency map, incompatibility inventory, patch proposal | Technical build and adaptation plan |
| WP2 Toolchain & WASM build | Compile and start Qucs-S in the browser | Reproducible build, app starting in browser, `BUILDING.md`, limitations list | Original GUI visible and usable |
| WP3 Editor & file system | Basic editing flow | Working editor, basic project management, test cases, initial matrix | Circuit created, saved, closed and reopened |
| WP4 ngspice-WASM | Independent ngspice browser build | `ngspice-wasm`, reproducible artefacts, documented API, examples, tests | Reference simulations run from JS in a browser. Runs in parallel and must not block the first prototype. |
| WP5 Remote simulation adapter | Decouple Qucs-S from local process execution | Remote adapter, API contract, integration tests | Simulation started from Qucs-S Web, remote result displayed |
| WP6 Backend & workers | Multi-user simulation infrastructure | Deployable backend, isolated worker, ops docs, initial load tests | Multiple jobs running isolated and distributed |
| WP7 Integration & security | Integrate client, backend, storage | Integrated system, security report, test matrix, deployment guide | Full multi-user edit + simulate flow |
| WP8 Release & maintenance | First maintainable public release | Initial release, docs site, contribution guide, update procedure | Third parties can build, deploy and use the project from the docs |

The step-by-step version is [ROADMAP.md](../ROADMAP.md).

---

## 19. Acceptance milestones

| Milestone | Verifiable result |
|-----------|-------------------|
| M1 | Qucs-S starts in the browser via WASM |
| M2 | Schematic editor operational |
| M3 | Project created, saved and reopened |
| M4 | ngspice-WASM runs reference cases |
| M5 | Qucs-S Web submits a remote simulation |
| M6 | Remote results displayed in Qucs-S |
| M7 | Backend runs several isolated jobs |
| M8 | Reproducible upstream update |
| M9 | First public documented release |

Do not move from one milestone to the next while hiding failures of the
previous one. Limitations must be recorded and explicitly accepted.

---

## 20. Technical risks and mitigations

The register is maintained in [RISKS.md](RISKS.md).

### 20.1 Critical risk: Qt WebAssembly viability

The biggest uncertainty is the real compatibility of Qucs-S with Qt
WebAssembly. Do not invest in the backend or in extensive adaptation before
confirming that the project compiles, the GUI starts, the editor works
normally and the essential dependencies are available. If the interface cannot
be ported with reasonable changes, revisit the scope before continuing. It
will not be automatically replaced by a custom editor, since that contradicts
the guiding principle.

---

## 21. First sprint

Focused exclusively on technical information and a first build:

1. **Prepare the repository:** create `qucs-s-web`, provisional README, this
   document, Qucs-S as a submodule, doc structure, licence and notices.
2. **Record versions:** `toolchain.lock` with the Qucs-S commit, Qt,
   Emscripten, CMake, build OS, dependencies and build options.
3. **Audit the build:** read `CMakeLists.txt`, Qt and external dependencies,
   `QProcess` calls, file operations, required external executables, incompatible APIs.
4. **Minimal prototype:** prepare the Qt WASM environment, try to build
   upstream unchanged, record errors, fix only what is needed to compile,
   generate artefacts, serve them over local HTTP, open in a browser.
5. **Results report:** `FEASIBILITY_REPORT.md` with environment, versions,
   reproducible commands, errors, patches, available and unavailable features,
   next changes, and the decision to continue, modify or stop.

**Success criterion:** a reproducible Qucs-S build that starts in a browser
and allows checking the original GUI.

---

## 22. Initial architecture decisions

ADR-001 to ADR-006 are recorded in [adr/](adr/), together with the ADRs added
after v0.1.0.

---

## 23. Success metrics

- **Functional:** the app starts in target browsers; the original schematic
  editor is kept; projects open and save; reference simulations give valid
  results; results are visible in Qucs-S Web; limitations are documented.
- **Maintenance:** reproducible builds; own patches identified; documented
  upstream update; automated tests; pinned dependencies; traceable releases.
- **Scalability:** static frontend; independent workers; per-job resource
  limits; user isolation; more workers without rebuilding the frontend; no
  per-user remote desktop sessions.

---

## 24. Required repository documentation

`README.md`, `PROJECT.md`, `TECHNICAL_DESIGN.md`, `UPSTREAM_AUDIT.md`,
`FEASIBILITY_REPORT.md`, `BUILDING.md`, `COMPATIBILITY.md`, `UPSTREAM_SYNC.md`,
`SIMULATION_API.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `adr/`.

---

## 25. Initial technical references

Review again at development start and pin to specific versions.

- Qucs-S: https://github.com/ra3xdh/qucs_s
- Qt WebAssembly: https://doc.qt.io/qt-6/wasm.html
- Emscripten: https://emscripten.org/docs/
- ngspice: https://github.com/ngspice/ngspice, https://ngspice.sourceforge.io/docs.html
- Existing ngspice-WASM: https://github.com/wokwi/ngspice-wasm

---

## 26. Conclusion

Qucs-S Web is a web adaptation of the original project, not a new simulator.
It relies on Qucs-S as upstream and source of the GUI; Qt WebAssembly and
Emscripten; a browser-adapted file system; a simulation adapter decoupling GUI
and engines; remote ngspice as the main option for scalable deployments;
ngspice-WASM as an independent, optional open-source by-product; and an
isolated-worker backend for multi-user execution.

Development order matters: first prove that Qucs-S compiles and runs in the
browser, then storage, simulation and scalability. **The first deliverable is
not a full simulator but a reproducible proof that the original Qucs-S GUI can
run in WebAssembly.**
