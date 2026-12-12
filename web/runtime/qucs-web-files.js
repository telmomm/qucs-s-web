// SPDX-License-Identifier: GPL-3.0-or-later
//
// Local files for Qucs-S Web: open files from the user's computer and save
// them back. Used by adapters/filesystem/qucsweb_localfiles.cpp, which keeps
// the Emscripten file system side (this module only sees bytes).
//
// - Chromium browsers (File System Access API): files opened from the
//   computer stay linked to the original file, and Save writes it back. Links
//   (file handles) are kept in IndexedDB, so they survive a reload; the
//   browser asks for write permission again after one.
// - Other browsers: the file is copied into browser storage, and "Save to
//   computer" downloads it.
//
// Loaded as an ES module by the HTML shell; defines globalThis.qucsWebFiles.

const DB_NAME = 'qucs-web-links';
const STORE = 'links';

const links = new Map();     // workspace path -> { handle, hash }
const pending = new Map();   // token -> handle picked but not yet placed
let nextToken = 0;

// FNV-1a over the bytes plus the length: detects content changes cheaply.
function fingerprint(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}:${bytes.length}`;
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbDo(mode, fn) {
  const db = await openDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      fn(tx.objectStore(STORE));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// Persisting is best effort: a handle that cannot be stored (or a browser
// without IndexedDB) only loses the link after a reload.
function persist(path) {
  const link = links.get(path);
  dbDo('readwrite', (s) => (link ? s.put({ handle: link.handle, hash: link.hash }, path) : s.delete(path)))
    .catch(() => {});
}

const loaded = (async () => {
  if (typeof FileSystemFileHandle === 'undefined') return;
  try {
    await dbDo('readonly', (s) => {
      const req = s.openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        if (c.value?.handle) links.set(c.key, { handle: c.value.handle, hash: c.value.hash });
        c.continue();
      };
    });
  } catch { /* no stored links */ }
})();

async function readPicked(file, token) {
  return { name: file.name, data: new Uint8Array(await file.arrayBuffer()), token };
}

function pickWithInput(accept) {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = accept.join(',');
    input.style.display = 'none';
    document.body.appendChild(input);
    const done = () => input.remove();
    input.addEventListener('change', async () => {
      try {
        resolve(await Promise.all([...input.files].map((f) => readPicked(f, ''))));
      } catch (e) {
        reject(e);
      } finally {
        done();
      }
    });
    input.addEventListener('cancel', () => { done(); resolve([]); });
    input.click();
  });
}

// ---------------------------------------------------------------------------
// Links that open a circuit (docs/USER_GUIDE.md, "Open a circuit from a link"):
//
//   qucs-s.html?example=ngspice/RC_filter.sch       a bundled example
//   qucs-s.html?open=https://.../circuit.sch        a .sch, .dpl or .zip on the web
//   ...&sim=ngspice|qucsator|xyce                   simulator to select first
//
// For ?example= the simulator follows from the folder (qucsator/, xyce/)
// unless sim= says otherwise. A github.com "blob" link is turned into its raw
// file. The server must allow cross-origin requests (GitHub raw files and
// gists do). Only the page's own query is read, and it is removed from the
// address bar once handled, so a reload does not open the circuit again.

const LINK_EXTENSIONS = ['.sch', '.dpl', '.zip'];
const LINK_MAX_BYTES = 10 * 1024 * 1024;
const SIMULATORS = ['ngspice', 'qucsator', 'xyce'];

// github.com/<owner>/<repo>/blob/<ref>/<path> -> raw.githubusercontent.com
export function rawGitHubUrl(url) {
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(url);
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` : url;
}

// Parses a page query string. Returns null when it asks for nothing.
export function parseLinkQuery(search) {
  const q = new URLSearchParams(search);
  const example = q.get('example');
  const open = q.get('open');
  let sim = (q.get('sim') ?? '').toLowerCase();
  if (sim && !SIMULATORS.includes(sim)) return { error: `unknown simulator "${q.get('sim')}" (use ${SIMULATORS.join(', ')})` };
  if (example !== null) {
    const path = example.replace(/^\/+/, '');
    if (!path || path.split('/').some((p) => p === '..' || p === '.' || p === '')
        || !/\.(sch|dpl)$/i.test(path)) {
      return { error: `"${example}" is not an example schematic (for example ngspice/RC_filter.sch)` };
    }
    if (!sim) sim = path.startsWith('qucsator/') ? 'qucsator' : path.startsWith('xyce/') ? 'xyce' : '';
    return { kind: 'example', example: path, sim };
  }
  if (open !== null) {
    let url;
    try {
      url = new URL(rawGitHubUrl(open.trim()), globalThis.location?.href);
    } catch {
      return { error: `"${open}" is not a valid address` };
    }
    const sameOrigin = url.origin === globalThis.location?.origin;
    if (url.protocol !== 'https:' && !sameOrigin) return { error: 'only https:// addresses can be opened' };
    const name = decodeURIComponent(url.pathname.split('/').pop() ?? '');
    if (!LINK_EXTENSIONS.some((e) => name.toLowerCase().endsWith(e))) {
      return { error: `"${name || url.href}" is not a .sch, .dpl or .zip file` };
    }
    return { kind: 'remote', url: url.href, name, host: url.host, sim };
  }
  return sim ? { kind: 'none', sim } : null;
}

async function fetchLimited(url) {
  const res = await fetch(url, { credentials: 'omit', redirect: 'follow' });
  if (!res.ok) throw new Error(`the server answered ${res.status} ${res.statusText}`.trim());
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > LINK_MAX_BYTES) throw new Error('the file is larger than 10 MB');
  const data = new Uint8Array(await res.arrayBuffer());
  if (data.length > LINK_MAX_BYTES) throw new Error('the file is larger than 10 MB');
  return data;
}

function forgetQuery() {
  try {
    const u = new URL(globalThis.location.href);
    for (const k of ['example', 'open', 'sim']) u.searchParams.delete(k);
    history.replaceState(history.state, '', u.href);
  } catch { /* keep the address as is */ }
}

async function writeHandle(handle, data) {
  const w = await handle.createWritable();
  try {
    await w.write(data);
  } finally {
    await w.close();
  }
}

globalThis.qucsWebFiles ??= {
  // Lets the user choose files. Resolves [{ name, data, token }] ([] when
  // cancelled). A non-empty token identifies a linkable file handle.
  async pick({ accept = [] } = {}) {
    if (typeof globalThis.showOpenFilePicker !== 'function') return pickWithInput(accept);
    let handles;
    try {
      const exts = accept.filter((a) => a.startsWith('.') && a !== '.zip');
      const types = exts.length
        ? [{ description: 'Qucs-S files', accept: { 'text/plain': exts, ...(accept.includes('.zip') ? { 'application/zip': ['.zip'] } : {}) } }]
        : undefined;
      handles = await globalThis.showOpenFilePicker({ multiple: true, types, id: 'qucs-s-open' });
    } catch (e) {
      if (e?.name === 'AbortError') return [];
      throw e;
    }
    return Promise.all(handles.map(async (h) => {
      const token = `t${++nextToken}`;
      pending.set(token, h);
      return readPicked(await h.getFile(), token);
    }));
  },

  // Links a picked file (token from pick) to its copy in browser storage.
  link(token, path, data) {
    const handle = pending.get(token);
    pending.delete(token);
    if (!handle) return false;
    links.set(path, { handle, hash: fingerprint(data) });
    persist(path);
    return true;
  },

  // Drops the links of picked files that were not placed.
  discardPending() { pending.clear(); },

  unlink(path) {
    if (links.delete(path)) persist(path);
  },

  // What the page's address asks to open (see "Links that open a circuit").
  // Resolves { ok, kind: 'none' | 'example' | 'remote', example?, sim, source?,
  // files: [{ name, data, token: '' }], error? }. Called once at start-up.
  async fromUrl() {
    const link = parseLinkQuery(globalThis.location?.search ?? '');
    if (!link) return { ok: true, kind: 'none', sim: '', files: [] };
    forgetQuery();
    if (link.error) return { ok: false, kind: 'none', sim: '', files: [], error: link.error };
    if (link.kind !== 'remote') return { ok: true, files: [], ...link };
    try {
      const data = await fetchLimited(link.url);
      return { ok: true, kind: 'remote', sim: link.sim, source: link.host, files: [{ name: link.name, data, token: '' }] };
    } catch (e) {
      // A TypeError from fetch is almost always CORS or the network.
      const why = e instanceof TypeError
        ? 'the server could not be reached or does not allow other sites to read the file (CORS)'
        : e?.message ?? String(e);
      return { ok: false, kind: 'remote', sim: link.sim, source: link.host, files: [], error: `${link.url}: ${why}` };
    }
  },

  isLinked(path) { return links.has(path); },
  linkedName(path) { return links.get(path)?.handle?.name ?? ''; },
  linkedPaths() { return [...links.keys()]; },
  isDirty(path, data) { return links.has(path) && links.get(path).hash !== fingerprint(data); },
  ready: loaded,

  // Writes the browser copy back to the linked file on the computer.
  // Resolves { ok, written, name, error? }.
  async writeBack(path, data) {
    await loaded;
    const link = links.get(path);
    if (!link) return { ok: true, written: false, name: '' };
    const { handle } = link;
    try {
      if (typeof handle.queryPermission === 'function'
          && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted'
          && (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
        return { ok: false, written: false, name: handle.name, error: 'permission to write the file was not granted' };
      }
      await writeHandle(handle, data);
    } catch (e) {
      return { ok: false, written: false, name: handle.name, error: `${e?.name ?? 'Error'}: ${e?.message ?? e}` };
    }
    link.hash = fingerprint(data);
    persist(path);
    return { ok: true, written: true, name: handle.name };
  },

  // Saves a copy on the computer: a save dialog where the browser has one
  // (and the copy stays linked), a download otherwise.
  // Resolves { ok, mode: 'file' | 'download' | 'cancelled', name, error? }.
  async saveToComputer(path, name, data) {
    if (typeof globalThis.showSaveFilePicker === 'function') {
      let handle;
      try {
        handle = await globalThis.showSaveFilePicker({ suggestedName: name, id: 'qucs-s-save' });
      } catch (e) {
        if (e?.name === 'AbortError') return { ok: true, mode: 'cancelled', name };
        return { ok: false, mode: 'file', name, error: `${e?.name ?? 'Error'}: ${e?.message ?? e}` };
      }
      try {
        await writeHandle(handle, data);
      } catch (e) {
        return { ok: false, mode: 'file', name: handle.name, error: `${e?.name ?? 'Error'}: ${e?.message ?? e}` };
      }
      links.set(path, { handle, hash: fingerprint(data) });
      persist(path);
      return { ok: true, mode: 'file', name: handle.name };
    }
    const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return { ok: true, mode: 'download', name };
  },
};
