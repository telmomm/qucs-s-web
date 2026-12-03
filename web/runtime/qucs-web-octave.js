// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bridge between the Octave process launcher (C++,
// adapters/octave/qucsweb_octave_launcher.cpp) and octave-wasm (GNU Octave in
// a Web Worker, octave-wasm/docs/API.md).
//
// Loaded as an ES module by the HTML shell. It defines globalThis.qucsWebOctave;
// octave-wasm (about 24 MB compressed) is downloaded only when the first
// session starts (View > Octave Window), and only if the build ships it.
//
// A session is the browser counterpart of the "octave --no-history -i -f -p
// <dir>" process that upstream qucs/octave_window.cpp starts:
//  - bytes written to its stdin are split into lines and evaluated in order;
//  - Octave's stdout/stderr are buffered until the launcher polls them;
//  - files: before each line, the files under `roots` (the user's home with
//    QucsWorkspace, and Qucs-S's Octave scripts) that changed in the app's
//    virtual file system are copied into Octave's; after it, the files Octave
//    created or changed there are copied back. So "cd" into a project
//    directory, loadQucsDataSet('x.dat') and writing results both work.

const MAX_SYNC_BYTES = 256 * 1024 * 1024;
const MAX_SYNC_FILES = 5000;

let enginePromise = null;   // Promise<{ OctaveWasm }>
const loadEngine = () => {
  enginePromise ??= import('./octave-wasm/api/octave-wasm.mjs').catch((err) => {
    enginePromise = null;
    throw new Error(`GNU Octave is not part of this build (${err?.message ?? err})`);
  });
  return enginePromise;
};

const sessions = new Map();
let nextId = 1;

class Session {
  constructor(fs, req) {
    this.fs = fs;                     // the app's Emscripten FS
    this.roots = req.roots ?? [];
    this.out = [];                    // [{s:'o'|'e', t}]
    this.exited = null;               // exit code once finished
    this.pending = '';                // partial stdin line
    this.lines = [];                  // complete lines not yet evaluated
    this.sent = new Map();            // app path -> mtime last sent to Octave
    this.running = false;
    this.octave = null;
    this.ready = this.boot(req);
  }

  print(stream, text) {
    if (!text) return;
    const last = this.out[this.out.length - 1];
    if (last && last.s === stream) last.t += text;   // like a pipe: one chunk per read
    else this.out.push({ s: stream, t: text });
  }

  async boot(req) {
    this.print('o', 'Loading GNU Octave 10.3.0 (WebAssembly). The first start downloads about 24 MB...\n');
    const { OctaveWasm } = await loadEngine();
    this.octave = new OctaveWasm({
      onOutput: (stream, text) => this.print(stream === 'stderr' ? 'e' : 'o', text),
    });
    await this.octave.start();
    // "-p <dir>": Qucs-S's dataset scripts (loadQucsDataSet.m, ...).
    if (req.octaveDir) await this.evalLine(`addpath('${req.octaveDir.replaceAll("'", "''")}');`);
  }

  // Changed files and all directories under the roots, from the app's FS.
  collect() {
    const files = {};
    const dirs = [];
    const FS = this.fs;
    let count = 0, bytes = 0;
    const walk = (dir) => {
      let names;
      try { names = FS.readdir(dir); } catch { return; }
      dirs.push(dir);
      for (const name of names) {
        if (name === '.' || name === '..') continue;
        const path = `${dir === '/' ? '' : dir}/${name}`;
        let st;
        try { st = FS.stat(path); } catch { continue; }
        if (FS.isDir(st.mode)) { walk(path); continue; }
        if (!FS.isFile(st.mode)) continue;
        const mtime = st.mtime.getTime();
        if (this.sent.get(path) === mtime) continue;
        if (count >= MAX_SYNC_FILES || bytes + st.size > MAX_SYNC_BYTES) continue;
        try { files[path] = FS.readFile(path); } catch { continue; }
        this.sent.set(path, mtime);
        count++; bytes += st.size;
      }
    };
    for (const root of this.roots) walk(root.replace(/\/+$/, '') || '/');
    return { files, dirs };
  }

  // Write the files Octave changed back into the app's FS.
  store(files) {
    const FS = this.fs;
    for (const [path, data] of Object.entries(files ?? {})) {
      if (!this.roots.some((r) => path.startsWith(r.replace(/\/+$/, '') + '/'))) continue;
      try {
        FS.mkdirTree(path.substring(0, path.lastIndexOf('/')));
      } catch { /* exists */ }
      try {
        FS.writeFile(path, data);
        this.sent.set(path, FS.stat(path).mtime.getTime());
      } catch (e) {
        this.print('e', `octave-wasm: cannot write ${path}: ${e}\n`);
      }
    }
  }

  async evalLine(line) {
    const { files, dirs } = this.collect();
    const r = await this.octave.eval(line, { files, dirs, roots: this.roots });
    this.store(r.files);
    if (r.status >= 1000) this.finish(r.status - 1000);
    return r;
  }

  write(text) {
    if (this.exited !== null) return;
    this.pending += text;
    const parts = this.pending.split('\n');
    this.pending = parts.pop();
    this.lines.push(...parts);
    this.pump();
  }

  async pump() {
    if (this.running) return;
    this.running = true;
    try {
      await this.ready;
      while (this.lines.length && this.exited === null) await this.evalLine(this.lines.shift());
    } catch (err) {
      this.print('e', `${err?.message ?? err}\n`);
      this.finish(1);
    } finally {
      this.running = false;
    }
  }

  finish(code) {
    if (this.exited !== null) return;
    this.exited = code;
    this.lines = [];
    this.octave?.terminate();
  }
}

// Keep a bridge that is already defined (tests inject a fake one).
globalThis.qucsWebOctave ??= {
  // req: {roots: [absDir], octaveDir?}; fs: the app's Emscripten FS. -> id
  start(fs, req) {
    const id = nextId++;
    const session = new Session(fs, req);
    sessions.set(id, session);
    session.ready.catch((err) => {
      session.print('e', `${err?.message ?? err}\n`);
      session.finish(1);
    });
    return id;
  },
  write(id, text) {
    sessions.get(id)?.write(text);
  },
  // -> {out: [{s, t}], exited: null | number}; forgets a finished session.
  poll(id) {
    const s = sessions.get(id);
    if (!s) return { out: [], exited: -1 };
    const out = s.out;
    s.out = [];
    if (s.exited !== null && !out.length) sessions.delete(id);
    return { out, exited: out.length ? null : s.exited };
  },
  kill(id) {
    const s = sessions.get(id);
    if (!s) return;
    s.finish(-1);
    sessions.delete(id);
  },
};
