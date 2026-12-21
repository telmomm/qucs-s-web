# Developer guide

Qucs-S Web compiles the original, unmodified Qucs-S GUI to WebAssembly with
Qt for WebAssembly and Emscripten. It adds only what the browser needs:
adapters for files, processes, tools and the keyboard, and simulation
engines compiled to WebAssembly. Upstream stays a pinned submodule with a
short patch series.

Start with the [technical design](../TECHNICAL_DESIGN.md), then
[building](../BUILDING.md). [Contributing](../_repo/contributing.md) says how
changes are proposed.

```{toctree}
:caption: Architecture and building
:maxdepth: 1

../_repo/contributing
../TECHNICAL_DESIGN
../BUILDING
../_repo/docker
../_repo/qt-config
../_repo/cmake-toolchain
../DEPLOYMENT
../_repo/web-shell
```

```{toctree}
:caption: Adapters (the browser layer)
:maxdepth: 1

../_repo/adapters
../_repo/adapters-filesystem
../_repo/adapters-simulation
../_repo/adapters-tools
../SIMULATION_API
```

```{toctree}
:caption: Upstream Qucs-S
:maxdepth: 1

../UPSTREAM_SYNC
../_repo/patches
../UPSTREAM_AUDIT
```

```{toctree}
:caption: Simulation engines
:maxdepth: 1

../_repo/ngspice-wasm
../_repo/ngspice-wasm-api
../_repo/ngspice-wasm-building
../_repo/ngspice-wasm-limitations
../_repo/ngspice-wasm-upstream
../_repo/qucsator-wasm
../_repo/xyce-wasm
../_repo/octave-wasm
```

```{toctree}
:caption: Testing and compatibility
:maxdepth: 1

../COMPATIBILITY
../EXAMPLES
../_repo/tests
../_repo/tests-smoke
../_repo/tests-simulation
../_repo/tests-build
../_repo/tests-projects
```

```{toctree}
:caption: Security
:maxdepth: 1

../_repo/security-policy
../SECURITY
```
