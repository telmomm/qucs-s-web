// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// qucsator-wasm client API (ES module, no dependencies).
//
//   import { QucsatorWasm } from './api/qucsator-wasm.mjs';
//   const qucsator = new QucsatorWasm();
//   const r = await qucsator.runBatch({
//     args: ['-i', 'netlist.txt', '-o', 'result.dat'], cwd: '/work',
//     files: { 'netlist.txt': netlistText },
//   });
//   r.exitCode, r.output, r.files['result.dat']
//   qucsator.terminate();
//
// Requests may also list `outputs`: absolute paths to return after the run
// (Qucs-S writes the dataset next to the schematic, outside cwd).
//
// Each run happens in a Web Worker (Node: worker_threads) on a fresh
// instance of the WebAssembly module. Same API as ngspice-wasm (its
// docs/API.md), plus `outputs`.

const DEFAULT_WORKER_URL = new URL('../runtime/worker.mjs', import.meta.url).href;
const IS_NODE = typeof process === 'object' && !!process.versions?.node;

/** Rejection reason when a run is cancelled with cancel() or an AbortSignal. */
export class QucsatorCancelledError extends Error {
  constructor(message = 'qucsator run cancelled') {
    super(message);
    this.name = 'QucsatorCancelledError';
  }
}

/** Rejection reason when a run exceeds its time limit. */
export class QucsatorTimeoutError extends Error {
  constructor(ms) {
    super(`qucsator run exceeded the time limit of ${ms} ms`);
    this.name = 'QucsatorTimeoutError';
    this.timeoutMs = ms;
  }
}

/** Rejection reason for engine failures (load error, worker died, bad request). */
export class QucsatorEngineError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'QucsatorEngineError';
    if (cause) this.cause = cause;
  }
}

async function defaultCreateWorker(url) {
  if (typeof Worker === 'function' && !IS_NODE) {
    return new Worker(url, { type: 'module', name: 'qucsator-wasm' });
  }
  if (IS_NODE) {
    const { createNodeWorker } = await import('./node-worker.mjs');
    return createNodeWorker(url);
  }
  throw new QucsatorEngineError('no Worker implementation available');
}

export class QucsatorWasm {
  /**
   * @param {object} [options]
   * @param {string|URL} [options.workerUrl]  runtime/worker.mjs
   * @param {string|URL} [options.moduleUrl]  qucsator.mjs (default: next to worker's parent dir)
   * @param {string|URL} [options.wasmUrl]    qucsator.wasm
   * @param {number} [options.timeoutMs]      default per-run limit (0 = none)
   * @param {(url:string)=>Worker|Promise<Worker>} [options.createWorker]
   */
  constructor(options = {}) {
    this._workerUrl = String(options.workerUrl ?? DEFAULT_WORKER_URL);
    this._moduleUrl = options.moduleUrl ? String(options.moduleUrl) : undefined;
    this._wasmUrl = options.wasmUrl ? String(options.wasmUrl) : undefined;
    this._timeoutMs = options.timeoutMs ?? 0;
    this._createWorker = options.createWorker ?? defaultCreateWorker;
    this._worker = null;   // Promise<Worker> once started
    this._queue = [];      // pending jobs
    this._active = null;   // running job
    this._nextId = 1;
    this._terminated = false;
  }

  /** Start the worker and compile the module now (optional; runBatch does it lazily). */
  async init() {
    await this._ensureWorker();
  }

  /**
   * Run qucsator_rf once with the given argv, working directory and input files.
   * Runs are executed one at a time, in call order.
   * @param {{args:string[], cwd?:string, files?:Object<string,Uint8Array|string>, outputs?:string[]}} request
   * @param {{signal?:AbortSignal, timeoutMs?:number}} [options]
   */
  runBatch(request, options = {}) {
    if (this._terminated) return Promise.reject(new QucsatorEngineError('engine terminated'));
    return new Promise((resolve, reject) => {
      const job = {
        id: this._nextId++,
        request,
        resolve,
        reject,
        timeoutMs: options.timeoutMs ?? this._timeoutMs,
        signal: options.signal,
        timer: null,
        onAbort: null,
      };
      if (job.signal) {
        if (job.signal.aborted) {
          reject(new QucsatorCancelledError());
          return;
        }
        job.onAbort = () => this._cancelJob(job, new QucsatorCancelledError());
        job.signal.addEventListener('abort', job.onAbort, { once: true });
      }
      this._queue.push(job);
      this._pump();
    });
  }

  /** Cancel the running job (if any). Queued jobs keep their place. */
  cancel() {
    if (this._active) this._cancelJob(this._active, new QucsatorCancelledError());
  }

  /** Stop the worker, reject every pending job and release all resources. */
  terminate() {
    this._terminated = true;
    const jobs = [...(this._active ? [this._active] : []), ...this._queue];
    this._queue = [];
    this._killWorker();
    for (const job of jobs) this._settle(job, new QucsatorEngineError('engine terminated'));
  }

  // --- internals ---------------------------------------------------------

  _ensureWorker() {
    if (!this._worker) {
      const starting = (async () => {
        const worker = await this._createWorker(this._workerUrl);
        await new Promise((resolve, reject) => {
          worker.onmessage = (event) => {
            const msg = event.data;
            if (msg?.type === 'ready') resolve();
            else if (msg?.type === 'init-error') {
              reject(new QucsatorEngineError(`engine failed to load: ${msg.error.message}`, msg.error));
            }
          };
          worker.onerror = (event) => {
            reject(new QucsatorEngineError(`worker failed to start: ${event?.message ?? 'unknown error'}`));
          };
          worker.postMessage({ type: 'init', moduleUrl: this._moduleUrl, wasmUrl: this._wasmUrl });
        });
        worker.onmessage = (event) => this._onMessage(event.data);
        worker.onerror = (event) => this._onWorkerError(event);
        worker.unref?.();
        return worker;
      })();
      this._worker = starting;
      // A failed start must not poison later attempts.
      starting.catch(() => { if (this._worker === starting) this._worker = null; });
    }
    return this._worker;
  }

  async _pump() {
    if (this._active || this._queue.length === 0 || this._terminated) return;
    const job = this._queue.shift();
    this._active = job;
    let worker;
    try {
      worker = await this._ensureWorker();
    } catch (e) {
      this._settle(job, e);
      this._pump();
      return;
    }
    if (this._active !== job) return; // cancelled while the worker was starting
    if (job.timeoutMs > 0) {
      job.timer = setTimeout(() => this._cancelJob(job, new QucsatorTimeoutError(job.timeoutMs)), job.timeoutMs);
    }
    worker.ref?.();
    try {
      worker.postMessage({ type: 'run', id: job.id, request: job.request });
    } catch (e) {
      // e.g. a value that cannot be structured-cloned
      this._settle(job, new QucsatorEngineError(`cannot send request: ${e.message}`, e));
      this._pump();
    }
  }

  _onMessage(msg) {
    const job = this._active;
    if (!job || msg?.id !== job.id) return;
    if (msg.type === 'result') this._settle(job, null, msg.result);
    else if (msg.type === 'run-error') {
      const err = msg.error?.name === 'TypeError'
        ? new TypeError(msg.error.message)
        : new QucsatorEngineError(msg.error?.message ?? 'run failed', msg.error);
      this._settle(job, err);
    }
    this._pump();
  }

  _onWorkerError(event) {
    // The worker died (e.g. it ran out of memory): it cannot be reused.
    const job = this._active;
    this._killWorker();
    if (job) this._settle(job, new QucsatorEngineError(`worker error: ${event?.message ?? 'unknown'}`));
    this._pump();
  }

  _cancelJob(job, reason) {
    const queued = this._queue.indexOf(job);
    if (queued >= 0) {
      this._queue.splice(queued, 1);
      this._settle(job, reason);
      return;
    }
    if (this._active === job) {
      // qucsator cannot be interrupted from outside: drop the whole worker.
      // A new one is started for the next job.
      this._killWorker();
      this._settle(job, reason);
      this._pump();
    }
  }

  _killWorker() {
    const w = this._worker;
    this._worker = null;
    w?.then((worker) => worker.terminate(), () => {});
  }

  _settle(job, error, result) {
    if (this._active === job) {
      this._active = null;
      this._worker?.then((w) => w.unref?.(), () => {});
    }
    if (job.timer) clearTimeout(job.timer);
    if (job.onAbort) job.signal.removeEventListener('abort', job.onAbort);
    if (error) job.reject(error);
    else job.resolve(result);
  }
}

/** One-shot helper: start an engine, run once, release it. */
export async function runBatch(request, options = {}) {
  const engine = new QucsatorWasm(options);
  try {
    return await engine.runBatch(request, options);
  } finally {
    engine.terminate();
  }
}
