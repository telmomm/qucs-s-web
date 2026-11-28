// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Node.js adapter: a worker_threads Worker with the Web Worker surface that
// QucsatorWasm uses (postMessage, onmessage, onerror, terminate).

import { Worker } from 'node:worker_threads';

export function createNodeWorker(url) {
  const worker = new Worker(new URL(url));
  const shim = {
    onmessage: null,
    onerror: null,
    postMessage: (msg, transfer) => worker.postMessage(msg, transfer),
    terminate: () => { worker.terminate(); },
    // Node only: keep the process alive while a request is pending.
    ref: () => worker.ref(),
    unref: () => worker.unref(),
  };
  worker.on('message', (data) => shim.onmessage?.({ data }));
  worker.on('error', (error) => shim.onerror?.({ message: error.message, error }));
  worker.on('exit', (code) => {
    if (code !== 0 && code !== 1) shim.onerror?.({ message: `worker exited with code ${code}` });
  });
  // QucsatorWasm calls unref() while idle, so an idle engine does not keep
  // the Node process alive, and ref() while a request is pending.
  return shim;
}
