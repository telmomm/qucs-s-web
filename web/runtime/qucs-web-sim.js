// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bridge between Qucs-S Web's simulation launcher (C++,
// adapters/simulation/qucsweb_sim_launcher.cpp) and the in-browser engine
// ngspice-wasm (ngspice-wasm/docs/API.md). Contract: docs/SIMULATION_API.md.
//
// Loaded as an ES module by the HTML shell. It defines globalThis.qucsWebSim;
// nothing is downloaded until the first simulation (or the idle warm-up below).
import { NgspiceWasm } from './ngspice-wasm/api/ngspice-wasm.mjs';

const engine = new NgspiceWasm();

// Keep an engine that is already defined (tests inject a fake one).
globalThis.qucsWebSim ??= {
  engine: 'ngspice-wasm',

  // req: { args, cwd, files } -> { exitCode, crashed, stdout, stderr, files }
  runBatch(req) {
    const abort = new AbortController();
    const run = engine
      .runBatch({ args: req.args, cwd: req.cwd, files: req.files }, { signal: abort.signal })
      .then(
        (r) => ({
          exitCode: r.exitCode,
          crashed: r.exitStatus === 'crash',
          // Qucs-S reads ngspice with merged channels: keep the interleaved order.
          stdout: r.output ?? (r.stdout + r.stderr),
          stderr: r.error ? `${r.error}\n` : '',
          files: r.files,
        }),
        (err) => ({
          exitCode: -1,
          crashed: true,
          stdout: '',
          stderr: `ngspice-wasm: ${err?.name ?? 'Error'}: ${err?.message ?? err}\n`,
          files: {},
        }),
      );
    run.abort = () => abort.abort();
    return run;
  },

  cancel(handle) {
    handle?.abort?.();
  },
};

// Compile the engine while the user is drawing, so the first simulation does
// not wait for it. Failures are reported on the first real run instead.
const warmUp = () => engine.init().catch(() => {});
if ('requestIdleCallback' in globalThis) requestIdleCallback(warmUp, { timeout: 15000 });
else setTimeout(warmUp, 5000);
