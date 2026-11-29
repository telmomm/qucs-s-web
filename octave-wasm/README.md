# octave-wasm

GNU Octave 10.3.0 as an interactive session in a Web Worker. Qucs-S Web
uses it for **View > Octave Window** (upstream `qucs/octave_window.cpp`) and
for Octave post-processing of simulation datasets (`loadQucsDataSet.m` and
the other scripts in upstream `qucs/octave/`).

- **Interpreter:** the [emscripten-forge](https://github.com/emscripten-forge/recipes)
  WebAssembly build of GNU Octave (package pinned with its SHA-256 in
  [octave.lock](octave.lock)). Building Octave for wasm32 needs a patched LLVM
  Flang for the Fortran parts (BLAS, LAPACK, ODEPACK, QUADPACK...), so this
  project does not rebuild the interpreter: it pins the published binary,
  and ships the recipe (build script and 19 patches) that produced it, in
  `dist/recipe/`, as its corresponding source.
- **Driver:** [src/driver/qw_octave_driver.cc](src/driver/qw_octave_driver.cc),
  a small side module compiled here. A worker cannot block on stdin without
  `SharedArrayBuffer`, which static hosting cannot enable (ADR-0015), so the
  driver evaluates one line at a time with `interpreter::parse_and_execute`,
  as Octave's own GUI does. Variables persist, a `for` line waits for its
  `end`, and errors are printed without ending the session.
- **Not included:** plotting (no graphics toolkit: `plot` reports "no graphics
  toolkits are available"), FFTW (`fft` reports that it is unavailable),
  sparse direct solvers (SuiteSparse), Octave Forge packages (`pkg`), Java,
  audio and anything that runs an external program (`system`).
- **Size:** `octave-cli.wasm` 77.4 MB (22.3 MB gzip), function files 7.3 MB
  (1.4 MB gzip). Downloaded only when the Octave window is first opened.
  Starting takes about 10-40 s on a desktop machine (compiling the module);
  the browser caches the download.

## Build

```sh
octave-wasm/emscripten/build.sh fetch     # download + verify the package
OCTAVE_EMSDK=/path/to/emsdk-3.1.73 octave-wasm/emscripten/build.sh build
```

The driver must be compiled with **Emscripten 3.1.73**, the ABI the package
was built with (its `emscripten-abi` dependency), not the 4.0.7 that Qt 6.10
requires for the app: it links against the main module's libc++ and
exception runtime. The two never share a module (Octave runs in its own
worker). An emsdk 3.1.73 can live anywhere, e.g.:

```sh
curl -L https://codeload.github.com/emscripten-core/emsdk/tar.gz/refs/tags/3.1.73 | tar -xz
emsdk-3.1.73/emsdk install 3.1.73 && emsdk-3.1.73/emsdk activate 3.1.73 --embedded
```

`scripts/docker-build.sh` runs `fetch` on the host and `build` in the
`emscripten/emsdk:3.1.73` image. Output in `dist/`; the app build
(`cmake/modules/QucsWebWasm.cmake`) copies it to `octave-wasm/` next to
`qucs-s.html` and enables the Octave window only when it exists.

## API

```js
import { OctaveWasm } from './dist/api/octave-wasm.mjs';
const octave = new OctaveWasm({ onOutput: (stream, text) => console.log(stream, text) });
await octave.start();                       // { version: '10.3.0' }
let r = await octave.eval('x = 6 * 7');     // stdout: "x = 42"
r = await octave.eval("cd /work; d = load('in.txt'); save out.txt d", {
  files: { '/work/in.txt': '1 2 3\n' },     // written first
  dirs: ['/work'],                          // created first
  roots: ['/work'],                         // report changes under these
});
// r.status: 0 done, 1 statement continues on the next line,
//           >= 1000 Octave quit (exit status = r.status - 1000)
// r.cwd, r.files['/work/out.txt']
octave.terminate();
```

One `OctaveWasm` is one Octave session in one worker (Node: `worker_threads`,
used by the tests). Lines are evaluated one at a time, in call order.

## Tests

```sh
npm --prefix octave-wasm test
```

[tests/regression/session.test.mjs](tests/regression/session.test.mjs):
printing, persistent variables, LAPACK, multi-line statements, errors that
do not end the session, file exchange, `exit`, and the Qucs-S dataset
functions (`loadQucsDataSet`, `getQucsVariable`) on a Qucsator dataset.

## Licence

GNU Octave is GPL-3.0-or-later; the BLAS/LAPACK, PCRE2, FreeType and Flang
runtime linked into the package are listed in [third-party.json](third-party.json).
This package (driver, build scripts, JS API, tests) is GPL-3.0-or-later.
