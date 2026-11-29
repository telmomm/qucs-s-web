// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Node.js adapter: runs the classic worker script (runtime/worker.js) in a
// worker_threads Worker and exposes the Web Worker surface OctaveWasm uses.

import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

export function createNodeWorker(url) {
  const file = fileURLToPath(new URL(url));
  const boot = `
    globalThis.__octaveWasmRequire = require;
    require('vm').runInThisContext(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8'),
                                   { filename: ${JSON.stringify(file)} });
  `;
  const worker = new Worker(boot, { eval: true, resourceLimits: { stackSizeMb: 16 } });
  const shim = {
    onmessage: null,
    onerror: null,
    postMessage: (msg, transfer) => worker.postMessage(msg, transfer),
    terminate: () => { worker.terminate(); },
    ref: () => worker.ref(),
    unref: () => worker.unref(),
  };
  worker.on('message', (data) => shim.onmessage?.({ data }));
  worker.on('error', (error) => shim.onerror?.({ message: error.message, error }));
  worker.on('exit', (code) => {
    if (code !== 0) shim.onerror?.({ message: `worker exited with code ${code}` });
  });
  return shim;
}
