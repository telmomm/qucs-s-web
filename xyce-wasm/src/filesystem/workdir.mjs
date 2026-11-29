// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Work-directory helpers for the xyce-wasm engine (same as qucsator-wasm and ngspice-wasm).
//
// Every run gets a fresh Emscripten MEMFS. The caller's files are written
// into it before xyce starts. Afterwards, every file under `cwd` that was
// created or changed by xyce is returned.

const encoder = new TextEncoder();

/** Normalise a POSIX path: collapse `//`, `.` and `..` (never above `/`). */
export function normalizePath(path) {
  const parts = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return '/' + parts.join('/');
}

/** Resolve `key` (relative to `cwd`, or absolute) to an absolute path. */
export function resolvePath(cwd, key) {
  return normalizePath(key.startsWith('/') ? key : `${cwd}/${key}`);
}

/** Path of `abs` relative to directory `dir`, or null if it is outside. */
export function relativeTo(dir, abs) {
  if (dir === '/') return abs.slice(1);
  if (abs.startsWith(dir + '/')) return abs.slice(dir.length + 1);
  return null;
}

/** Convert an accepted file value to bytes. */
export function toBytes(value, key) {
  if (typeof value === 'string') return encoder.encode(value);
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`files["${key}"] must be a string, Uint8Array or ArrayBuffer`);
}

function bytesEqual(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Write the input files into the module's FS.
 * @returns {Map<string, Uint8Array>} absolute path -> bytes written
 */
export function writeInputs(FS, cwd, files) {
  FS.mkdirTree(cwd);
  const written = new Map();
  for (const [key, value] of Object.entries(files ?? {})) {
    if (key === '' || key.includes('\0')) throw new TypeError(`invalid file name ${JSON.stringify(key)}`);
    const abs = resolvePath(cwd, key);
    if (abs === '/') throw new TypeError(`invalid file name ${JSON.stringify(key)}`);
    const bytes = toBytes(value, key);
    const dir = abs.slice(0, abs.lastIndexOf('/')) || '/';
    FS.mkdirTree(dir);
    FS.writeFile(abs, bytes);
    written.set(abs, bytes);
  }
  return written;
}

/**
 * Collect the files under `cwd` that are new or differ from the inputs.
 * @returns {Object<string, Uint8Array>} path relative to cwd -> bytes
 */
export function collectOutputs(FS, cwd, inputs) {
  const out = {};
  const walk = (dir) => {
    let names;
    try {
      names = FS.readdir(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (name === '.' || name === '..') continue;
      const abs = dir === '/' ? `/${name}` : `${dir}/${name}`;
      const st = FS.lstat(abs);
      if (FS.isDir(st.mode)) {
        walk(abs);
      } else if (FS.isFile(st.mode)) {
        const bytes = FS.readFile(abs);
        const before = inputs.get(abs);
        if (before && bytesEqual(before, bytes)) continue;
        out[relativeTo(cwd, abs)] = bytes;
      }
    }
  };
  walk(cwd);
  return out;
}
