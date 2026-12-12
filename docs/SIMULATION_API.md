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

Qucsator-RF (selected as simulator) takes the same path with absolute
paths and no work directory (upstream `dialogs/simmessage.cpp`):
`QProcess::start("/usr/local/bin/qucsator_rf", ["-b", "-g", "-i", "<cache>/netlist.txt", "-o", "<doc dir>/<name>.dat"])`.
The launcher sends the netlist (and every quoted absolute path in it that is a
file, e.g. `File="…/x.s2p"`) to `qucsator-wasm`, and writes back only the
dataset named by `-o`.

Xyce (selected as simulator) takes the ngspice path: one
`QProcess::start("/usr/local/bin/Xyce", ["-a", "<cache>/spice4qucs.<analysis>.cir"])`
per analysis, with the work directory as cwd (upstream
`extsimkernels/xyce.cpp`). The launcher sends the files of the work directory
and the netlist's includes to `xyce-wasm` and writes back every file Xyce
creates (`.prn`, `.HB.FD.prn`, `.SENS.prn`, `spice4qucs_sparam.prn`,
Touchstone). `mpirun`/`mpiexec` (parallel Xyce) fails to start with an
explanation.

## `globalThis.qucsWebSim` (provided by `web/runtime/qucs-web-sim.js`)

```ts
runBatch(req: {
  engine?: "ngspice" | "qucsator" | "qucsconv" | "xyce"; // default "ngspice"
  args: string[];                        // upstream command-line arguments, e.g. ["spice4qucs.cir"]
  cwd: string;                           // work directory, e.g. "/home/web_user/.cache/this.program/qucs-s"
  files: { [name: string]: Uint8Array }; // ngspice: every regular file in cwd (top level) and
                                         // the files it .include-s; qucsator: absolute paths
  outputs?: string[];                    // qucsator: absolute paths that may be written back
}): Promise<{
  exitCode: number;                      // < 0 is reported as a crash
  stdout: string;
  stderr: string;
  files: { [relativePath: string]: Uint8Array };   // created or modified files, written back into cwd
}>
cancel?(handle): void                    // handle = the value returned by runBatch
```

Rules:
- Returned paths must be relative and stay inside `cwd` (`..` is ignored); an absolute
  path is written back only if it is listed in `outputs`.
- The page never blocks: Qt polls the job every 50 ms from its event loop.
- No engine loaded means a clear FailedToStart message ("The in-browser simulation engine
  (ngspice-wasm) is not loaded."), not a hang.

## Verified by
- `tests/smoke/simulation-seam.spec.mjs`: Simulation > Simulate with a fake engine.
  It receives `spice4qucs.cir` (R1, C1, `.control`) with `args = ["spice4qucs.cir"]`.
- Engine side: `ngspice-wasm/docs/API.md` (Phase 5), `qucsator-wasm/README.md`.
- `tests/smoke/qucsator.spec.mjs`: Qucsator selected in the UI, results compared with
  native Qucsator-RF.
