# Simulation engine contract (local, in-browser)

**Status:** v1, implemented on the Qucs-S Web side (Phase 3). The remote HTTP
API drafted earlier is obsolete: simulation runs only in the browser
(ADR-0015).

## Call path
```text
Qucs-S (upstream, unchanged)            Qucs-S Web                         Engine
Ngspice::slotSimulate
  writes <cwd>/spice4qucs.cir (+ .spiceinit)
  QProcess::start("/usr/local/bin/ngspice", ["spice4qucs.cir"])
        └─▶ QProcess facade (ADR-0014) ─▶ simulation launcher
                                          (adapters/simulation/qucsweb_sim_launcher.cpp)
                                          reads <cwd> files from the virtual FS
                                          globalThis.qucsWebSim.runBatch(req) ─▶ ngspice-wasm
                                                                                (Web Worker)
                                          writes result.files into <cwd>
                                          stdout/stderr ─▶ QProcess output
                                          exitCode      ─▶ QProcess::finished
  AbstractSpiceKernel::slotFinished → convertToQucsData (parses the output files)
```

## `globalThis.qucsWebSim` (provided by `web/runtime/qucs-web-sim.js`)

```ts
runBatch(req: {
  args: string[];                        // upstream command-line arguments, e.g. ["spice4qucs.cir"]
  cwd: string;                           // work directory, e.g. "/home/web_user/.cache/this.program/qucs-s"
  files: { [name: string]: Uint8Array }; // every regular file in cwd (top level)
}): Promise<{
  exitCode: number;                      // < 0 is reported as a crash
  stdout: string;
  stderr: string;
  files: { [relativePath: string]: Uint8Array };   // created or modified files, written back into cwd
}>
cancel?(handle): void                    // handle = the value returned by runBatch
```

Rules:
- Returned paths must be relative and stay inside `cwd` (`..` and absolute paths are ignored).
- The page never blocks: Qt polls the job every 50 ms from its event loop.
- No engine loaded means a clear FailedToStart message ("The in-browser simulation engine
  (ngspice-wasm) is not loaded."), not a hang.

## Verified by
- `tests/smoke/simulation-seam.spec.mjs`: Simulation > Simulate with a fake engine.
  It receives `spice4qucs.cir` (R1, C1, `.control`) with `args = ["spice4qucs.cir"]`.
- Engine side: `ngspice-wasm/docs/API.md` (Phase 5).
