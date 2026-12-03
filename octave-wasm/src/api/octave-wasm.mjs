// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// octave-wasm client API (ES module, no dependencies).
//
//   import { OctaveWasm } from './api/octave-wasm.mjs';
//   const octave = new OctaveWasm({ onOutput: (stream, text) => ... });
//   await octave.start();                      // downloads and compiles
//   const r = await octave.eval('x = 1 + 1');  // prints "x = 2" on stdout
//   r.status: 0 done, 1 statement continues on the next line,
//             >= 1000 Octave quit (exit status = status - 1000)
//   octave.terminate();
//
// One OctaveWasm = one interactive Octave session in a Web Worker (Node:
// worker_threads); variables persist between eval() calls. Commands run one
// at a time, in call order. File exchange: eval(line, {files, roots}) writes
// `files` ({absPath: Uint8Array|string}) and creates `dirs` in Octave's file
// system first,
// and resolves with the files under `roots` (absolute directories) that the
// command created or modified. See docs/API.md.

const DEFAULT_WORKER_URL = new URL('../runtime/worker.js', import.meta.url).href;
const DEFAULT_BASE_URL = new URL('../', import.meta.url).href;
const IS_NODE = typeof process === 'object' && !!process.versions?.node;

/** Rejection reason for engine failures (load error, worker died, terminated). */
export class OctaveEngineError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'OctaveEngineError';
    if (cause) this.cause = cause;
  }
}

async function defaultCreateWorker(url) {
  if (typeof Worker === 'function' && !IS_NODE) return new Worker(url, { name: 'octave-wasm' });
  if (IS_NODE) {
    const { createNodeWorker } = await import('./node-worker.mjs');
    return createNodeWorker(url);
  }
  throw new OctaveEngineError('no Worker implementation available');
}

const encode = (v) => (typeof v === 'string' ? new TextEncoder().encode(v) : v);

export class OctaveWasm {
  /**
   * @param {object} [options]
   * @param {string|URL} [options.baseUrl]   directory with octave-cli.js/.wasm, the driver and the share bundle
   * @param {string|URL} [options.workerUrl] runtime/worker.js
   * @param {(stream:'stdout'|'stderr', text:string)=>void} [options.onOutput]
   * @param {(url:string)=>Worker|Promise<Worker>} [options.createWorker]
   */
  constructor(options = {}) {
    this._baseUrl = String(options.baseUrl ?? DEFAULT_BASE_URL);
    if (!this._baseUrl.endsWith('/')) this._baseUrl += '/';
    this._workerUrl = String(options.workerUrl ?? DEFAULT_WORKER_URL);
    this._createWorker = options.createWorker ?? defaultCreateWorker;
    this.onOutput = options.onOutput ?? null;
    this._worker = null;      // Promise<Worker>
    this._pending = new Map(); // id -> {resolve, reject}
    this._nextId = 1;
    this._terminated = false;
    this.version = null;
  }

  /** Load Octave (once). Resolves with {version}. */
  start() {
    if (this._terminated) return Promise.reject(new OctaveEngineError('engine terminated'));
    this._worker ??= this._spawn();
    return this._worker.then(() => ({ version: this.version }));
  }

  /**
   * Evaluate one line of input in the session.
   * @param {string} line
   * @param {{files?:Object<string,Uint8Array|string>, dirs?:string[], roots?:string[]}} [options]
   * @returns {Promise<{status:number, cwd:string, files:Object<string,Uint8Array>}>}
   */
  async eval(line, options = {}) {
    await this.start();
    const w = await this._worker;
    if (!w) throw new OctaveEngineError('engine terminated');
    const id = this._nextId++;
    const files = {};
    for (const [k, v] of Object.entries(options.files ?? {})) files[k] = encode(v);
    return new Promise((resolve, reject) => {
      this._pending.set(id, { resolve, reject });
      w.ref?.();
      w.postMessage({ type: 'eval', id, line: String(line), files, dirs: options.dirs ?? [], roots: options.roots ?? [] });
    });
  }

  /** Stop the worker; pending evaluations reject. */
  terminate() {
    this._terminated = true;
    const worker = this._worker;
    this._worker = null;
    worker?.then((w) => w.terminate(), () => {});
    this._failAll(new OctaveEngineError('engine terminated'));
  }

  // --- internals ---------------------------------------------------------

  _failAll(err) {
    const pending = [...this._pending.values()];
    this._pending.clear();
    for (const p of pending) p.reject(err);
  }

  async _spawn() {
    const worker = await this._createWorker(this._workerUrl);
    await new Promise((resolve, reject) => {
      worker.onmessage = (event) => {
        const msg = event.data;
        if (msg?.type === 'ready') {
          this.version = msg.version;
          resolve();
        } else if (msg?.type === 'init-error') {
          reject(new OctaveEngineError(`Octave failed to load: ${msg.error.message}`, msg.error));
        } else if (msg?.type === 'output') {
          this.onOutput?.(msg.stream, msg.text);
        }
      };
      worker.onerror = (event) => reject(new OctaveEngineError(`worker failed: ${event?.message ?? 'unknown error'}`));
      worker.postMessage({ type: 'init', baseUrl: this._baseUrl });
    }).catch((err) => {
      worker.terminate();
      this._worker = null;
      throw err;
    });
    worker.onmessage = (event) => this._onMessage(worker, event.data);
    worker.onerror = (event) => {
      this._failAll(new OctaveEngineError(`worker failed: ${event?.message ?? 'unknown error'}`));
    };
    worker.unref?.();
    return worker;
  }

  _onMessage(worker, msg) {
    if (msg?.type === 'output') {
      this.onOutput?.(msg.stream, msg.text);
    } else if (msg?.type === 'done') {
      const p = this._pending.get(msg.id);
      if (!p) return;
      this._pending.delete(msg.id);
      if (!this._pending.size) worker.unref?.();
      p.resolve({ status: msg.status, cwd: msg.cwd, files: msg.files ?? {} });
    }
  }
}
