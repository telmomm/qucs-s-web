// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// ngspice-wasm engine core: runs one ngspice process-equivalent per call.
//
// It is thread-agnostic (used by runtime/worker.mjs, and directly by tests).
// The WebAssembly module is compiled once. Every run instantiates it again,
// so each run starts with fresh memory, fresh C globals and an empty MEMFS:
// nothing leaks from one simulation into the next.
//
// A run is synchronous inside the thread that executes it (ngspice's main()
// does not yield). Call it from a Web Worker, never from a page's main thread.

import { normalizePath, writeInputs, collectOutputs } from '../filesystem/workdir.mjs';

const IS_NODE = typeof process === 'object' && !!process.versions?.node;

/** Default location of the Emscripten module, next to this file's parent. */
export const DEFAULT_MODULE_URL = new URL('../ngspice.mjs', import.meta.url).href;
export const DEFAULT_WASM_URL = new URL('../ngspice.wasm', import.meta.url).href;

const MAX_ARGS = 64;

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
  const { args, cwd = '/work', files = {} } = request;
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
  return { args: [...args], cwd: normalizePath(cwd), files };
}

export class NgspiceEngine {
  /**
   * @param {object} [options]
   * @param {string} [options.moduleUrl]  URL of ngspice.mjs (Emscripten factory)
   * @param {string} [options.wasmUrl]    URL of ngspice.wasm
   */
  static async create({ moduleUrl = DEFAULT_MODULE_URL, wasmUrl = DEFAULT_WASM_URL } = {}) {
    const [factoryModule, wasmModule] = await Promise.all([
      import(/* @vite-ignore */ moduleUrl),
      loadWasmModule(wasmUrl),
    ]);
    return new NgspiceEngine(factoryModule.default, wasmModule);
  }

  constructor(factory, wasmModule) {
    this._factory = factory;
    this._wasmModule = wasmModule;
  }

  /**
   * Run ngspice once, like `cd cwd && ngspice args...` with stdin at EOF.
   * @returns {Promise<{exitCode:number, exitStatus:'normal'|'crash',
   *   stdout:string, stderr:string, output:string,
   *   files:Object<string,Uint8Array>, durationMs:number, error?:string}>}
   */
  async runBatch(request) {
    const { args, cwd, files } = validateRequest(request);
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
        // stdin is always at EOF: no interactive console, no blocking prompt().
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
    mod.FS.chdir(cwd);

    // Emscripten's Node.js exit path sets process.exitCode; keep the host's.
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
      } else {
        // abort(), out of memory, unreachable, stack overflow...
        exitStatus = 'crash';
        exitCode = 1;
        error = String(e && e.message ? e.message : e);
        stderr.push(`ngspice-wasm: engine crashed: ${error}`);
        merged.push(stderr[stderr.length - 1]);
      }
    } finally {
      if (IS_NODE) process.exitCode = savedExitCode;
    }
    const durationMs = performance.now() - t0;

    let outFiles = {};
    try {
      outFiles = collectOutputs(mod.FS, cwd, inputs);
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
