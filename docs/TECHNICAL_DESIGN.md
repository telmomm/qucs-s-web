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
| Adapter | Responsibility | Integration point |
|---|---|---|
| `adapters/process` | QProcess facade with a launcher hook (ADR-0014) | Force-included into every TU. No upstream change |
| `adapters/browser` | Start-up hook: IDBFS persistence of the home directory | `Q_COREAPP_STARTUP_FUNCTION`. No upstream change |
| `adapters/filesystem` | "Browser" menu: upload from and download to the user's disk, folder as .zip (`qucsweb_zip.cpp`, stored entries + CRC-32) | Menu inserted into QucsApp's menu bar at run time. No upstream change |
| `adapters/simulation` | Simulation launcher: "ngspice" → `globalThis.qucsWebSim.runBatch` (docs/SIMULATION_API.md) | QProcess facade launcher. No kernel patch |

## 3. Runtime layout (virtual file system)
```text
/home/web_user/                IDBFS (IndexedDB, autoPersist): survives reloads
  QucsWorkspace/               upstream workspace (projects)
/share/qucs-s/library/         read-only component library (preloaded, 3.8 MB)
/usr/local/bin/ngspice         placeholder so upstream enables simulation (browser defaults seeded at start-up)
```

### Start-up hook
`adapters/browser/qucsweb_startup.cpp` registers a `Q_COREAPP_STARTUP_FUNCTION`.
It runs inside the `QApplication` constructor: after static initialisation,
so embind is ready, and before upstream `loadSettings()` and `QucsApp`. It
mounts IDBFS on the home directory and blocks (Asyncify) until the stored
files are loaded. The adapters are an OBJECT library, so this otherwise
unreferenced registration is always linked in.

## 4. Simulation flow (upstream 26.1.1, traced 2026-11-27)

```text
QucsApp::slotSimulate (qucs.cpp, menu action in qucs_init.cpp:710)
 └─ ExternSimDialog (extsimkernels/externsimdialog.cpp)
     ├─ connect(ngspice, finished → ExternSimDialog::slotProcessOutput)
     └─ Ngspice::slotSimulate (extsimkernels/ngspice.cpp:424)
          1. schematic checks (ground, simulations, node names)  ← pure C++, keep
          2. SaveNetlist(workdir/spice4qucs.cir)                 ← pure C++, keep
          3. createSpiceinit(workdir/.spiceinit)                 ← pure C++, keep
          4. a_simProcess->start(ngspice, args)   ◀── THE ONLY PROCESS-BOUND STEP (lines 496-502)
     AbstractSpiceKernel::slotFinished (abstractspicekernel.cpp:1647) → emit finished()
 └─ ExternSimDialog::slotProcessOutput → kernel->convertToQucsData(dataset)
          parses the ngspice output files listed by createNetlist(…, outputs)
          (spice4qucs.*.cir.dc_op, *.four, *.noise, *.pz, raw files…) → Qucs .dat
```

**Consequence for the seam (Q7):** only step 4 and the process-output plumbing
must change. A `SimulationProvider` receives the work directory (netlist,
`.spiceinit`, included model files), runs ngspice somewhere, writes the
**native ngspice output files back into the same work directory**, appends the
log to `a_output` and triggers the existing `finished()` path. Netlisting,
output parsing and dataset conversion remain 100 % upstream code.

**Consequence for the results format (Q6):** the remote API returns the raw
ngspice output files plus the log, with their original names. Conversion to a
Qucs dataset stays on the client in upstream code. No new format is needed.

Same structure applies to `Xyce::slotSimulate` (xyce.cpp:330), which is out of
scope for now. A CLI path in `main.cpp:399-435` reuses the same kernels.

## 5. Open design points
See [DECISIONS.md](DECISIONS.md) Q1–Q13.
