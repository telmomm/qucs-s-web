// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bridge between Qucs-S Web's simulation launcher (C++,
// adapters/simulation/qucsweb_sim_launcher.cpp) and the in-browser engines:
// ngspice-wasm (ngspice-wasm/docs/API.md), qucsator-wasm (Qucsator-RF, same
// API) and xyce-wasm (Xyce, same API). Contract: docs/SIMULATION_API.md.
//
// Loaded as an ES module by the HTML shell. It defines globalThis.qucsWebSim;
// nothing is downloaded until the first simulation (or the idle warm-up of
// ngspice below). qucsator-wasm and xyce-wasm are loaded on their first use
// only, and only if the build ships them.
import { NgspiceWasm } from './ngspice-wasm/api/ngspice-wasm.mjs';

const ngspice = new NgspiceWasm();
const qucsatorEngines = {};   // name -> Promise<QucsatorWasm>

// 'qucsator' (qucsator_rf) or 'qucsconv' (qucsconv_rf, the data file
// converter of Tools > Data files converter). Both are Qucsator-RF programs
// with the same runBatch API; they differ only in the module they load.
function qucsatorEngine(name = 'qucsator') {
  qucsatorEngines[name] ??= import('./qucsator-wasm/api/qucsator-wasm.mjs').then(
    ({ QucsatorWasm }) => new QucsatorWasm(name === 'qucsator' ? {} : {
      // Strings: the URLs are posted to the worker.
      moduleUrl: new URL(`./qucsator-wasm/${name}.mjs`, import.meta.url).href,
      wasmUrl: new URL(`./qucsator-wasm/${name}.wasm`, import.meta.url).href,
    }),
    (err) => {
      delete qucsatorEngines[name];
      throw new Error(`Qucsator-RF is not part of this build (${err?.message ?? err})`);
    },
  );
  return qucsatorEngines[name];
}

let xyce = null;   // Promise<XyceWasm>

function xyceEngine() {
  xyce ??= import('./xyce-wasm/api/xyce-wasm.mjs').then(
    ({ XyceWasm }) => new XyceWasm(),
    (err) => { xyce = null; throw new Error(`Xyce is not part of this build (${err?.message ?? err})`); },
  );
  return xyce;
}

const failure = (name, err) => ({
  exitCode: -1,
  crashed: true,
  stdout: '',
  stderr: `${name}: ${err?.name ?? 'Error'}: ${err?.message ?? err}\n`,
  files: {},
});

// Keep an engine that is already defined (tests inject a fake one).
globalThis.qucsWebSim ??= {
  engine: 'ngspice-wasm',

  // req: { engine?: 'ngspice' | 'qucsator' | 'qucsconv' | 'xyce', args, cwd, files, outputs? }
  //   -> { exitCode, crashed, stdout, stderr, files }
  runBatch(req) {
    const abort = new AbortController();
    const request = { args: req.args, cwd: req.cwd, files: req.files };
    let run;
    if (req.engine === 'qucsator' || req.engine === 'qucsconv') {
      run = qucsatorEngine(req.engine)
        .then((engine) => engine.runBatch({ ...request, outputs: req.outputs ?? [] }, { signal: abort.signal }))
        .then(
          (r) => ({
            exitCode: r.exitCode,
            crashed: r.exitStatus === 'crash',
            // Qucs-S reads Qucsator's progress on stdout and errors on stderr.
            stdout: r.stdout,
            stderr: r.stderr + (r.error ? `${r.error}\n` : ''),
            files: r.files,
          }),
          (err) => failure('qucsator-wasm', err),
        );
    } else if (req.engine === 'xyce') {
      run = xyceEngine()
        .then((engine) => engine.runBatch(request, { signal: abort.signal }))
        .then(
          (r) => ({
            exitCode: r.exitCode,
            crashed: r.exitStatus === 'crash',
            // Qucs-S reads Xyce's log and progress on stdout only.
            stdout: r.output ?? (r.stdout + r.stderr),
            stderr: r.error ? `${r.error}\n` : '',
            files: r.files,
          }),
          (err) => failure('xyce-wasm', err),
        );
    } else {
      run = ngspice
        .runBatch(request, { signal: abort.signal })
        .then(
          (r) => ({
            exitCode: r.exitCode,
            crashed: r.exitStatus === 'crash',
            // Qucs-S reads ngspice with merged channels: keep the interleaved order.
            stdout: r.output ?? (r.stdout + r.stderr),
            stderr: r.error ? `${r.error}\n` : '',
            files: r.files,
          }),
          (err) => failure('ngspice-wasm', err),
        );
    }
    run.abort = () => abort.abort();
    // Announce that a simulation ran (engine name only, never the circuit).
    // The optional, opt-in usage counter on the published site listens for it
    // (docs/adr/0017-privacy-friendly-usage-analytics.md); nothing else does.
    try {
      globalThis.dispatchEvent?.(new CustomEvent('qsw:simulation', { detail: { engine: req.engine ?? 'ngspice' } }));
    } catch { /* never let telemetry affect a run */ }
    return run;
  },

  cancel(handle) {
    handle?.abort?.();
  },
};

// Compile ngspice while the user is drawing, so the first simulation does
// not wait for it. Failures are reported on the first real run instead.
const warmUp = () => ngspice.init().catch(() => {});
if ('requestIdleCallback' in globalThis) requestIdleCallback(warmUp, { timeout: 15000 });
else setTimeout(warmUp, 5000);
