# Technical design

**Status:** skeleton. Filled in progressively and kept consistent with the ADRs.

## 1. Build architecture
```text
CMakeLists.txt (superbuild, qt-cmake / emcmake)
 ├── upstream/qucs_s/qucs     ← upstream GUI target (patched via patches/series)
 ├── upstream/qucs_s/library  ← data, preloaded into MEMFS at /share/qucs-s/library
 └── adapters/                ← qucs_web_adapters static library (our code)
```
Upstream companion tools are not built (D11).

## 2. Adapters
| Adapter | Responsibility | Integration point (to confirm in WP1) |
|---|---|---|
| `adapters/filesystem` | upload/download, IDBFS/OPFS persistence, project zip | `QFileDialog::get*` call sites; `QucsSettings` paths |
| `adapters/simulation` | `SimulationProvider` + Remote/LocalWasm/Unsupported | `extsimkernels/AbstractSpiceKernel`, `ExternSimDialog` |
| `adapters/browser` | JS glue (Emscripten `EM_JS`/`val`), URL params, beforeunload guard | `main.cpp` hook |

## 3. Runtime layout (MEMFS)
```text
/home/web_user/.qucs/          user projects (persisted)
/share/qucs-s/library/         read-only component library
/tmp/qucs-sim/                 netlists and results per run
```

## 4. Simulation flow
To be written after the call-graph analysis (Q7).

## 5. Open design points
See [DECISIONS.md](DECISIONS.md) Q1–Q13.
