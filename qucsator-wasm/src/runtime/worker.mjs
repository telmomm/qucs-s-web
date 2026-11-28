// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// qucsator-wasm worker script (module worker).
//
// Runs in a browser Web Worker (`new Worker(url, {type: 'module'})`) or in a
// Node.js worker_threads Worker. It accepts structured requests only: there
// is no console, and qucsator's stdin is always at end-of-file.
//
// Protocol (all messages are plain objects):
//   in : {type:'init', moduleUrl?, wasmUrl?}
//   out: {type:'ready', buildInfo?} | {type:'init-error', error}
//   in : {type:'run', id, request: {args, cwd, files}}
//   out: {type:'result', id, result} | {type:'run-error', id, error}
// One run executes at a time; the client queues. Cancelling a run means
// terminating this worker (qucsator cannot be interrupted from outside).

import { QucsatorEngine } from './engine.mjs';

const errorInfo = (e) => ({
  name: e?.name ?? 'Error',
  message: String(e?.message ?? e),
  stack: e?.stack,
});

let engine = null;
let busy = Promise.resolve();
// Serialise everything: init must finish before the first run.
const enqueue = (msg) => { busy = busy.then(() => handle(msg)); };

let post;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  post = (msg, transfer) => self.postMessage(msg, transfer);
  self.onmessage = (event) => enqueue(event.data);
} else {
  const { parentPort } = await import('node:worker_threads');
  if (!parentPort) throw new Error('worker.mjs must run inside a Worker');
  post = (msg, transfer) => parentPort.postMessage(msg, transfer);
  parentPort.on('message', enqueue);
}
const port = { post };

async function handle(msg) {
  switch (msg?.type) {
    case 'init':
      try {
        engine = await QucsatorEngine.create({
          moduleUrl: msg.moduleUrl ?? undefined,
          wasmUrl: msg.wasmUrl ?? undefined,
        });
        port.post({ type: 'ready' });
      } catch (e) {
        port.post({ type: 'init-error', error: errorInfo(e) });
      }
      break;
    case 'run':
      try {
        if (!engine) throw new Error('engine not initialised');
        const result = await engine.runBatch(msg.request);
        const transfer = Object.values(result.files).map((b) => b.buffer);
        port.post({ type: 'result', id: msg.id, result }, transfer);
      } catch (e) {
        port.post({ type: 'run-error', id: msg.id, error: errorInfo(e) });
      }
      break;
    default:
      port.post({ type: 'run-error', id: msg?.id, error: { name: 'TypeError', message: `unknown message type ${msg?.type}` } });
  }
}
