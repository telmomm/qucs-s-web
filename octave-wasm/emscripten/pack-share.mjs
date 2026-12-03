// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Pack Octave's function files into one data file plus an index, unpacked
// by runtime/worker.js into OCTAVE_HOME. Deterministic: files sorted by path.
// Usage: node pack-share.mjs <OCTAVE_HOME of the package> <out dir> <rel paths...>
//   e.g. node pack-share.mjs pkg dist share/octave/10.3.0/m share/octave/10.3.0/etc/built-in-docstrings

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const [root, out, ...entries] = process.argv.slice(2);
if (!root || !out || !entries.length) {
  console.error('usage: pack-share.mjs <root> <out dir> <relative paths...>');
  process.exit(2);
}

const files = [];
const walk = (path) => {
  const st = statSync(path);
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) walk(join(path, name));
  } else if (st.isFile()) {
    files.push(relative(root, path).split('\\').join('/'));
  }
};
for (const e of entries) walk(join(root, e));
files.sort();

const chunks = [];
const index = [];
let offset = 0;
for (const rel of files) {
  const data = readFileSync(join(root, rel));
  index.push([rel, offset, data.length]);
  chunks.push(data);
  offset += data.length;
}
writeFileSync(join(out, 'octave-share.bin'), Buffer.concat(chunks));
writeFileSync(join(out, 'octave-share.json'), JSON.stringify({ files: index }));
console.log(`packed ${files.length} files, ${offset} bytes`);
