# xyce-wasm

Xyce, Sandia's SPICE-compatible circuit simulator, compiled to WebAssembly
(serial build, no MPI) with the same asynchronous Web Worker API as
[qucsator-wasm](../qucsator-wasm/README.md) and
[ngspice-wasm](../ngspice-wasm/README.md). Qucs-S Web uses it when the user
selects **Xyce** as simulator.

- **Sources:** pinned tarballs with SHA-256 sums in [xyce.lock](xyce.lock):
  Xyce 7.10.0, Trilinos 14.4.0 (the version Xyce 7.10 is tested with),
  SuiteSparse 7.8.3 (AMD), CLAPACK 3.2.1 (BLAS and LAPACK translated to C:
  there is no Fortran compiler for WebAssembly), and FlexLexer.h from
  flex 2.6.4. Minimal patches in [patches/](patches/).
- **Analyses:** what Qucs-S drives Xyce with: DC (with sweeps), AC,
  transient, noise, S-parameters (`.LIN`), harmonic balance (Xyce's own
  basic FFT, no FFTW), DC and transient sensitivity (`.SENS`), parameter
  sweeps (`.STEP`) and Xyce scripts.
- **Not included:** parallel Xyce (MPI: no browser equivalent; Qucs-S Web
  refuses an `mpirun` command), run-time plugins (Verilog-A models compiled
  with ADMS/`buildxyceplugin`, `dlopen()`), and the optional Trilinos
  packages Stokhos, ROL and Amesos2 (Kokkos/Tpetra stack): no polynomial
  chaos / embedded sampling (`.PCE`, `.EMBEDDEDSAMPLING`), no Amesos2
  solvers (KLU from Amesos is the default direct solver and is included).
- **Size:** `xyce.wasm` is 27.8 MB, 6.7 MB gzip-compressed (`-O2`; exact
  numbers in `dist/BUILDINFO.json`). Qucs-S Web loads it only when a Xyce
  simulation starts.

## Build

```sh
source ~/emsdk/emsdk_env.sh        # Emscripten 4.0.7 (toolchain.lock)
JOBS=4 ./xyce-wasm/emscripten/build.sh
```

Needs CMake >= 3.23, Ninja, python3, flex >= 2.6, bison >= 3.3 (Homebrew's on
macOS: `brew install bison`, found automatically) and curl. The work tree
(`build/`, about 3 GB; `QW_BUILD_DIR` moves it) holds the sources, the
WebAssembly libraries and the object files. Stages: `fetch lapack amd
trilinos xyce dist` (`QW_STAGES` runs some of them; each finished stage
leaves a stamp, `QW_CLEAN=1` starts over). A full build takes about an hour
on 4 cores, most of it Xyce itself.

`scripts/docker-build.sh` fetches the tarballs on the host and builds
xyce-wasm in the project's Docker image (`SKIP_XYCE=1` leaves it out,
`REBUILD_XYCE=1` forces it).

How it is built:
- every C++ object uses native WebAssembly exceptions (`-fwasm-exceptions`):
  Xyce and Trilinos report errors with C++ exceptions;
- CLAPACK's subroutines are rewritten to return `void`
  ([emscripten/clapack-void.py](emscripten/clapack-void.py)): f2c makes them
  return `int`, Trilinos declares them `void`, and in WebAssembly a call
  whose signature differs from the definition traps;
- likewise, CLAPACK's REAL functions (`sdot_`, `slamch_`, ...) return
  `float` and `ilaenv_` takes the two hidden string lengths, as
  Epetra/Teuchos declare them: [emscripten/clapack-abi.py](emscripten/clapack-abi.py)
  renames the f2c routines inside CLAPACK and adds wrappers with those
  signatures. The build fails if `wasm-ld` still reports a function
  signature mismatch;
- the four Fortran I/O entry points LAPACK references (`s_wsfe`, `do_fio`,
  `e_wsfe`: a diagnostic in `dlamch`/`slamch` that cannot trigger with IEEE
  arithmetic; `f_exit`) are stubs ([emscripten/f2c-io-stubs.c](emscripten/f2c-io-stubs.c));
- Trilinos: the package set of Xyce's `cmake/trilinos/trilinos-base.cmake`,
  serial, static, Fortran off
  ([emscripten/trilinos-wasm.cmake](emscripten/trilinos-wasm.cmake));
- Xyce: `Xyce_PLUGIN_SUPPORT=OFF`, `Xyce_USE_BASICFFT=ON`, linked as an ES
  module factory (`createXyceModule`).

[emscripten/build-native.sh](emscripten/build-native.sh) builds a native
Xyce from the same sources (same Trilinos options, same basic FFT, platform
BLAS/LAPACK): the reference for the regression tests.

## API

```js
import { XyceWasm } from './dist/api/xyce-wasm.mjs';
const xyce = new XyceWasm();
const r = await xyce.runBatch({
  args: ['-a', '/work/spice4qucs.tran.cir'],
  cwd: '/work',
  files: { 'spice4qucs.tran.cir': netlist },
});
// r.exitCode, r.output, r.files['spice4qucs.tran.cir.prn'] ...
```

Same contract as qucsator-wasm (fresh instance and empty MEMFS per run, one
run at a time, cancel with an `AbortSignal` or `cancel()`, `timeoutMs`).
Qucs-S runs one Xyce process per analysis (`Xyce -a <workdir>/spice4qucs.
<analysis>.cir`, `extsimkernels/xyce.cpp`); every file Xyce writes in the
working directory comes back in `r.files` (`.prn`, `.HB.FD.prn`, `.SENS.prn`,
`spice4qucs_sparam.prn`, Touchstone files...).

`bin/Xyce` is a command-line stand-in for a native `Xyce` that runs this
build in Node.js; with `xyce-wasm/bin` first on `PATH`, desktop Qucs-S
(`qucs-s -n --run --xyce`) drives it exactly as the browser does
(`scripts/screen-examples-xyce.mjs`).

## Tests

```sh
npm --prefix xyce-wasm test
```

`tests/regression/analyses.test.mjs` runs netlists written by desktop Qucs-S
26.1.1 from upstream examples (DC parameter sweep, AC, transient, harmonic
balance, noise, S-parameters, DC and transient sensitivity) and compares
every output file, number by number, with what the native Xyce writes
([examples/make-references.sh](examples/make-references.sh)).
`tests/regression/api.test.mjs` covers errors, isolation and cancellation.

## Patches

| Patch | Why | Upstreamable |
|---|---|---|
| `trilinos/0001-aztecoo-declare-the-c-fallback-routines.patch` | With Fortran disabled, AztecOO calls its C translations (`az_dlaic1_c`, `az_rcm_c`...) without prototypes; clang 16+ rejects implicit declarations. | Yes |
| `trilinos/0002-aztecoo-blas-prototypes-without-fortran.patch` | Same file set: `sswap_` undeclared; `DLAMCH`/`SLAMCH` called with a hidden string length, and `SDOT`/`SLAMCH` declared returning `double`, unlike Trilinos' own declarations (a signature mismatch traps in WebAssembly). | Yes |
| `xyce/0001-wasm-exit-code-without-unwinding.patch` | Xyce exits on errors from the (noexcept) destructor of its error message; in WebAssembly `exit()` unwinds with a JavaScript exception, which a noexcept frame turns into `std::terminate`. `Xyce_exit()` records the exit code for the engine and aborts instead. | No (WebAssembly only) |

## Licence

Xyce is GPL-3.0-or-later. Trilinos packages are BSD-3-Clause or
LGPL-2.1-or-later (Amesos, Sacado; KLU and BTF), SuiteSparse AMD is
BSD-3-Clause, CLAPACK BSD-3-Clause, libf2c HPND-style
([third-party.json](third-party.json)). This package (build scripts, JS
API, tests) is GPL-3.0-or-later, and so is the combined build.
