// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// octave-wasm worker script (CLASSIC worker: the Octave main module,
// octave-cli.js, is a non-modular Emscripten script loaded with
// importScripts). Also runs in a Node.js worker_threads Worker (tests).
//
// One worker = one Octave session. The interpreter is created once and
// keeps its variables between commands; each command line is evaluated by
// the driver side module (src/driver/qw_octave_driver.cc).
//
// Protocol (plain objects):
//   in : {type:'init', baseUrl}
//   out: {type:'ready', version} | {type:'init-error', error}
//   in : {type:'eval', id, line, files?: {absPath: Uint8Array}, dirs?: [absDir],
//         roots?: [absDir]}   (dirs: directories to create first)
//   out: {type:'output', stream:'stdout'|'stderr', text}   (while it runs)
//        {type:'done', id, status, cwd, files: {absPath: Uint8Array}}
//          status: 0 done, 1 statement incomplete (more lines needed),
//                  >= 1000 Octave quit (exit status = status - 1000),
//                  < 0 driver failure
//        `files`: files under `roots` that Octave created or changed.
//   in : {type:'write', files}      (write files without evaluating)
//
// Messages are processed one at a time, in order.

/* global importScripts, FS, ENV, LDSO, loadDynamicLibrary, _malloc, _free,
   stringToUTF8, lengthBytesUTF8 */

'use strict';

var OCTAVE_HOME = '/octave';
var SHARE_INDEX = 'octave-share.json';
var SHARE_DATA = 'octave-share.bin';
var DRIVER = 'qw_octave_driver.so';

var post;
var isNode = typeof process === 'object' && !!(process.versions && process.versions.node) &&
  typeof WorkerGlobalScope === 'undefined';
var nodeRequire = null;

var driver = null;          // exports of the side module
var known = new Map();      // absPath -> mtime (ms) after the last sync
var queue = [];
var busy = false;
var dead = false;

function errorInfo(e) {
  return { name: (e && e.name) || 'Error', message: String((e && e.message) || e), stack: e && e.stack };
}

function emit(stream, text) {
  post({ type: 'output', stream: stream, text: text });
}

function fetchBytes(url) {
  if (isNode) {
    var fs = nodeRequire('fs');
    var u = new URL(url);
    return Promise.resolve(new Uint8Array(fs.readFileSync(u.protocol === 'file:' ? nodeRequire('url').fileURLToPath(u) : url)));
  }
  return fetch(url).then(function (r) {
    if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
    return r.arrayBuffer();
  }).then(function (b) { return new Uint8Array(b); });
}

function fetchJson(url) {
  return fetchBytes(url).then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
}

function mkdirTree(path) {
  try { FS.mkdirTree(path); } catch (e) { /* exists */ }
}

function dirname(path) {
  var i = path.lastIndexOf('/');
  return i <= 0 ? '/' : path.substring(0, i);
}

// Unpack the Octave function files (m/, etc/) into OCTAVE_HOME.
function installShare(index, data) {
  for (var i = 0; i < index.files.length; i++) {
    var f = index.files[i];
    var path = OCTAVE_HOME + '/' + f[0];
    mkdirTree(dirname(path));
    FS.writeFile(path, data.subarray(f[1], f[1] + f[2]));
  }
}

function loadMainModule(baseUrl) {
  return new Promise(function (resolve, reject) {
    var share = Promise.all([fetchJson(baseUrl + SHARE_INDEX), fetchBytes(baseUrl + SHARE_DATA)]);
    var Module = {
      noInitialRun: true,
      thisProgram: 'octave',
      locateFile: function (path) { return baseUrl + path; },
      print: function (s) { emit('stdout', s + '\n'); },
      printErr: function (s) { emit('stderr', s + '\n'); },
      preRun: [function () {
        // Octave finds its function files through OCTAVE_HOME (the
        // compiled-in prefix is the packager's build directory).
        ENV.OCTAVE_HOME = OCTAVE_HOME;
        ENV.HOME = '/home/web_user';
        ENV.TERM = 'dumb';
        // Hold the start until the function files are in place.
        Module.addRunDependency('octave-share');
        share.then(function (r) {
          installShare(r[0], r[1]);
          Module.removeRunDependency('octave-share');
        }, reject);
      }],
      onRuntimeInitialized: function () { resolve(); },
      onAbort: function (what) { reject(new Error('Octave aborted: ' + what)); },
    };
    // addRunDependency is not exported on Module in this build: route the
    // calls to the global functions once the script defines them.
    Module.addRunDependency = function (id) { self.addRunDependency(id); };
    Module.removeRunDependency = function (id) { self.removeRunDependency(id); };
    self.Module = Module;
    if (isNode) {
      var file = nodeRequire('url').fileURLToPath(baseUrl + 'octave-cli.js');
      var vm = nodeRequire('vm');
      globalThis.require = nodeRequire;
      globalThis.__filename = file;
      globalThis.__dirname = nodeRequire('path').dirname(file);
      vm.runInThisContext(nodeRequire('fs').readFileSync(file, 'utf8'), { filename: file });
    } else {
      importScripts(baseUrl + 'octave-cli.js');
    }
  });
}

// Emscripten's TTY passes output to print/printErr one line at a time and
// keeps a partial line (printf('%g ', x) without "\n", a prompt...) until the
// next newline. After each command, send what is pending, as a pipe would.
function flushPartialLines() {
  var fds = [[1, 'stdout'], [2, 'stderr']];
  for (var i = 0; i < fds.length; i++) {
    var stream = FS.getStream(fds[i][0]);
    var tty = stream && stream.tty;
    if (tty && tty.output && tty.output.length) {
      emit(fds[i][1], new TextDecoder().decode(new Uint8Array(tty.output)));
      tty.output = [];
    }
  }
}

function withCString(str, fn) {
  var n = lengthBytesUTF8(str) + 1;
  var p = _malloc(n);
  try {
    stringToUTF8(str, p, n);
    return fn(p);
  } finally {
    _free(p);
  }
}

function writeFiles(files) {
  if (!files) return;
  for (var path in files) {
    if (!Object.prototype.hasOwnProperty.call(files, path) || path.charAt(0) !== '/') continue;
    mkdirTree(dirname(path));
    FS.writeFile(path, files[path]);
    known.set(path, FS.stat(path).mtime.getTime());
  }
}

// Files under the roots that changed since the last sync.
function changedFiles(roots) {
  var out = {};
  var count = 0;
  var bytes = 0;
  function walk(dir) {
    var names;
    try { names = FS.readdir(dir); } catch (e) { return; }
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      if (name === '.' || name === '..') continue;
      var path = (dir === '/' ? '' : dir) + '/' + name;
      var st;
      try { st = FS.stat(path); } catch (e) { continue; }
      if (FS.isDir(st.mode)) { walk(path); continue; }
      if (!FS.isFile(st.mode)) continue;
      var mtime = st.mtime.getTime();
      if (known.get(path) === mtime) continue;
      known.set(path, mtime);
      if (count >= 2000 || bytes + st.size > 256 * 1024 * 1024) continue;
      out[path] = FS.readFile(path);
      count++;
      bytes += st.size;
    }
  }
  for (var i = 0; i < (roots || []).length; i++) walk(roots[i]);
  return out;
}

function handle(msg) {
  switch (msg && msg.type) {
    case 'init':
      return loadMainModule(msg.baseUrl).then(function () {
        return loadDynamicLibrary(DRIVER, { loadAsync: true, global: true, nodelete: true });
      }).then(function () {
        driver = LDSO.loadedLibsByName[DRIVER].exports;
        var status = driver.qw_octave_init();
        if (status !== 0) throw new Error('the Octave interpreter did not start (status ' + status + ')');
        post({ type: 'ready', version: '10.3.0' });
      }).catch(function (e) {
        post({ type: 'init-error', error: errorInfo(e) });
      });
    case 'write':
      writeFiles(msg.files);
      return null;
    case 'eval': {
      var status = -1;
      var files = {};
      var cwd = '/';
      try {
        if (!driver) throw new Error('Octave is not initialised');
        if (dead) throw new Error('Octave has exited');
        for (var d = 0; d < (msg.dirs || []).length; d++) mkdirTree(msg.dirs[d]);
        writeFiles(msg.files);
        // Do not report the files we just received as changes.
        changedFiles(msg.roots);
        status = withCString(String(msg.line), function (p) { return driver.qw_octave_eval(p); });
        flushPartialLines();
        if (status >= 1000) dead = true;
        files = changedFiles(msg.roots);
        cwd = FS.cwd();
      } catch (e) {
        emit('stderr', 'octave-wasm: ' + errorInfo(e).message + '\n');
        if (e && /abort|RuntimeError/i.test(String(e.name) + String(e.message))) dead = true;
        status = dead ? 1001 : -1;
      }
      var transfer = [];
      for (var k in files) transfer.push(files[k].buffer);
      post({ type: 'done', id: msg.id, status: status, cwd: cwd, files: files }, transfer);
      return null;
    }
    default:
      post({ type: 'done', id: msg && msg.id, status: -1, cwd: '/', files: {} });
      return null;
  }
}

function pump() {
  if (busy || !queue.length) return;
  busy = true;
  var msg = queue.shift();
  Promise.resolve().then(function () { return handle(msg); }).catch(function (e) {
    emit('stderr', 'octave-wasm: ' + errorInfo(e).message + '\n');
  }).then(function () {
    busy = false;
    pump();
  });
}

function enqueue(msg) {
  queue.push(msg);
  pump();
}

if (!isNode) {
  post = function (msg, transfer) { self.postMessage(msg, transfer || []); };
  self.onmessage = function (event) { enqueue(event.data); };
} else {
  // Node worker_threads: loaded through node-worker.mjs, which passes require.
  nodeRequire = globalThis.__octaveWasmRequire;
  globalThis.self = globalThis;
  var parentPort = nodeRequire('worker_threads').parentPort;
  post = function (msg, transfer) { parentPort.postMessage(msg, transfer || []); };
  parentPort.on('message', enqueue);
}
