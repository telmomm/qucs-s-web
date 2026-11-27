# Tests

| Folder | What | Phase |
|---|---|---|
| `build/` | Clean and cached build checks, artefact verification | 1 |
| `smoke/` | Browser smoke tests (Playwright, Chromium + Firefox): load, render, menus, place component | 1–2 |
| `projects/` | Reference projects for round-trip compatibility with desktop Qucs-S | 2 |
| `simulation/` | Reference circuits with expected results and numerical tolerances | 4 |

Seed reference projects can be copied from `upstream/qucs_s/examples/`. Record the source file and upstream version for each one.
