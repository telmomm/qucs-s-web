// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// xyce-wasm engine core: runs one Xyce process-equivalent per call.
// Same design as qucsator-wasm and ngspice-wasm:
//
// - thread-agnostic (used by runtime/worker.mjs, and directly by tests);
// - the WebAssembly module is compiled once and instantiated again for every
//   run: fresh memory, fresh C globals and an empty MEMFS each time;
// - a run is synchronous in its thread: call it from a Web Worker.
//
// Qucs-S runs `Xyce -a /abs/workdir/spice4qucs.tran.cir` in the work
// directory; Xyce writes its .prn files next to the netlist or under the
// names given by .PRINT FILE=, so they come back as files under `cwd`. A
// request may also list `outputs`: absolute paths to return after the run
// even when they are outside `cwd`.

import { normalizePath, writeInputs, collectOutputs } from '../filesystem/workdir.mjs';

const IS_NODE = typeof process === 'object' && !!process.versions?.node;

/** Default location of the Emscripten module, next to this file's parent. */
export const DEFAULT_MODULE_URL = new URL('../xyce.mjs', import.meta.url).href;
export const DEFAULT_WASM_URL = new URL('../xyce.wasm', import.meta.url).href;

const MAX_ARGS = 64;
const MAX_OUTPUTS = 16;

async function loadWasmModule(wasmUrl) {
  const url = new URL(wasmUrl);
  if (url.protocol === 'file:' && IS_NODE) {
    const { readFile } = await import('node:fs/promises');
    return WebAssembly.compile(await readFile(url));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`cannot fetch ${url}: HTTP ${response.status}`);
  if (WebAssembly.compileStreaming &&
      response.headers.get('content-type')?.startsWith('application/wasm')) {
    return WebAssembly.compileStreaming(response);
  }
  return WebAssembly.compile(await response.arrayBuffer());
}

/** Validate and normalise a runBatch request. Throws TypeError. */
export function validateRequest(request) {
  if (request === null || typeof request !== 'object') {
    throw new TypeError('runBatch: request must be an object');
  }
  const { args, cwd = '/work', files = {}, outputs = [] } = request;
  if (!Array.isArray(args) || args.some((a) => typeof a !== 'string' || a.includes('\0'))) {
    throw new TypeError('runBatch: args must be an array of strings');
  }
  if (args.length > MAX_ARGS) throw new TypeError(`runBatch: at most ${MAX_ARGS} args`);
  if (typeof cwd !== 'string' || !cwd.startsWith('/') || cwd.includes('\0')) {
    throw new TypeError('runBatch: cwd must be an absolute path');
  }
  if (files === null || typeof files !== 'object' || Array.isArray(files)) {
    throw new TypeError('runBatch: files must be an object {path: contents}');
  }
  if (!Array.isArray(outputs) || outputs.length > MAX_OUTPUTS
      || outputs.some((p) => typeof p !== 'string' || !p.startsWith('/') || p.includes('\0'))) {
    throw new TypeError(`runBatch: outputs must be at most ${MAX_OUTPUTS} absolute paths`);
  }
  return { args: [...args], cwd: normalizePath(cwd), files, outputs: outputs.map(normalizePath) };
}

export class XyceEngine {
  /**
   * @param {object} [options]
   * @param {string} [options.moduleUrl]  URL of xyce.mjs (Emscripten factory)
   * @param {string} [options.wasmUrl]    URL of xyce.wasm
   */
  static async create({ moduleUrl = DEFAULT_MODULE_URL, wasmUrl = DEFAULT_WASM_URL } = {}) {
    const [factoryModule, wasmModule] = await Promise.all([
      import(/* @vite-ignore */ moduleUrl),
      loadWasmModule(wasmUrl),
    ]);
    return new XyceEngine(factoryModule.default, wasmModule);
  }

  constructor(factory, wasmModule) {
    this._factory = factory;
    this._wasmModule = wasmModule;
  }

  /**
   * Run Xyce once, like `cd cwd && Xyce args...`, stdin at EOF.
   * @returns {Promise<{exitCode:number, exitStatus:'normal'|'crash',
   *   stdout:string, stderr:string, output:string,
   *   files:Object<string,Uint8Array>, durationMs:number, error?:string}>}
   *   files: new or changed files under cwd (relative keys) and the requested
   *   outputs that exist (absolute keys).
   */
  async runBatch(request) {
    const { args, cwd, files, outputs } = validateRequest(request);
    const stdout = [];
    const stderr = [];
    const merged = [];
    const wasmModule = this._wasmModule;

    let failInstantiation;
    const instantiationFailed = new Promise((_, reject) => { failInstantiation = reject; });
    const mod = await Promise.race([
      this._factory({
        noInitialRun: true,
        print: (line) => { stdout.push(line); merged.push(line); },
        printErr: (line) => { stderr.push(line); merged.push(line); },
        stdin: () => null,
        instantiateWasm(imports, receive) {
          WebAssembly.instantiate(wasmModule, imports).then(
            (instance) => receive(instance, wasmModule),
            failInstantiation,
          );
          return {};
        },
      }),
      instantiationFailed,
    ]);

    const inputs = writeInputs(mod.FS, cwd, files);
    for (const out of outputs) mod.FS.mkdirTree(out.slice(0, out.lastIndexOf('/')) || '/');
    mod.FS.chdir(cwd);

    const savedExitCode = IS_NODE ? process.exitCode : undefined;
    const t0 = performance.now();
    let exitCode;
    let exitStatus = 'normal';
    let error;
    try {
      exitCode = mod.callMain(args);
    } catch (e) {
      if (e && e.name === 'ExitStatus' && typeof e.status === 'number') {
        exitCode = e.status;
      } else if (typeof mod.xyceExitCode === 'number') {
        // Xyce_exit() on an error (xyce-wasm patch 0001): it records the exit
        // code and aborts, because exit() cannot unwind through Xyce's
        // noexcept error-message destructor. Drop the runtime's abort line.
        exitCode = mod.xyceExitCode;
        for (const lines of [stderr, merged]) {
          if (lines.length && lines[lines.length - 1].startsWith('Aborted(')) lines.pop();
        }
      } else {
        exitStatus = 'crash';
        exitCode = 1;
        error = String(e && e.message ? e.message : e);
        stderr.push(`xyce-wasm: engine crashed: ${error}`);
        merged.push(stderr[stderr.length - 1]);
      }
    } finally {
      if (IS_NODE) process.exitCode = savedExitCode;
    }
    const durationMs = performance.now() - t0;

    let outFiles = {};
    try {
      outFiles = collectOutputs(mod.FS, cwd, inputs);
      for (const out of outputs) {
        try {
          if (mod.FS.isFile(mod.FS.stat(out).mode)) outFiles[out] = mod.FS.readFile(out);
        } catch { /* not written */ }
      }
    } catch (e) {
      if (exitStatus === 'normal') throw e;
    }

    const join = (lines) => (lines.length ? lines.join('\n') + '\n' : '');
    const result = {
      exitCode,
      exitStatus,
      stdout: join(stdout),
      stderr: join(stderr),
      output: join(merged),
      files: outFiles,
      durationMs,
    };
    if (error) result.error = error;
    return result;
  }
}
