# Building ngspice-wasm

All inputs are pinned in [`../ngspice.lock`](../ngspice.lock):
ngspice-47 (release tarball + SHA-256) and Emscripten 4.0.7.

The build is self-contained in `ngspice-wasm/`: it does not reference
anything outside this directory.

## Option A: local Emscripten

Requirements: Emscripten **4.0.7** (`emsdk install 4.0.7 && emsdk activate 4.0.7`),
`make`, `patch`, `curl`, `tar`, `gzip`, a POSIX shell with bash, and a host
C compiler (`cc`, or `CC_FOR_BUILD=...`) for the XSPICE code model
preprocessor `cmpp`. No autotools, bison or flex (the release tarball
contains the generated files). The Emscripten Docker images have `cc`.

```sh
source ~/emsdk/emsdk_env.sh          # or let build.sh find ~/emsdk (or $EMSDK)
cd ngspice-wasm
JOBS=8 emscripten/build.sh           # or: npm run build
```

The script refuses to run with another Emscripten version unless
`NGW_ALLOW_EMSDK_MISMATCH=1`.

## Option B: Docker

Uses the official image pinned in `ngspice.lock`
(`emscripten/emsdk:4.0.7-arm64` on Apple Silicon / aarch64,
`emscripten/emsdk:4.0.7` on x86-64). Emscripten is already in the image: the
build never downloads emsdk (doing that inside a `docker build` step stalled
on the reference machine).

```sh
cd ngspice-wasm
JOBS=2 emscripten/docker-build.sh    # or: npm run build:docker
```

Keep `JOBS` low when the Docker VM has little memory (4 GB on the reference
machine: `JOBS=2` is safe). The container runs as root (the image's emsdk
cache is root-owned) and hands `build-docker/`, `dist/` and `upstream/` back to
the calling user at the end.

## What the script does

1. Checks `emcc -dumpversion` against `EMSDK_VERSION`.
2. Downloads the tarball to `upstream/` (once) and verifies its SHA-256.
3. Extracts it into `build/` and applies `patches/*.patch` in order.
4. `emconfigure configure --host=wasm32-unknown-emscripten --prefix=/ngspice
   --enable-xspice --disable-osdi --disable-openmp --without-x
   --with-readline=no --with-editline=no --with-fftw3=no --disable-shared
   CC_FOR_BUILD=cc`
   with `CFLAGS=-O2 -DNGSPICE_WASM_SANDBOX -DNGSPICE_WASM_STATIC_CM -fno-builtin-log10 -ffile-prefix-map=...`
   (explicit cross-compilation, so configure behaves the same on every host),
   then fixes the host-dependent values in `config.h` (see Reproducibility)
   and makes the code model makefile's `.cm` link a relocatable link on
   every host (`src/xspice/icm/makedefs`).
5. `emmake make -j$JOBS cmpp=<host cmpp>`: ngspice, `cmpp` (host compiler)
   and the XSPICE code models (cmpp-generated C, compiled with `emcc`).
6. Archives the code model objects into `libngwcm.a`, compiles
   `src/bindings/codemodel_lib.c` once per library and
   `src/bindings/codemodels.c` (static code models, see
   [LIMITATIONS.md](LIMITATIONS.md#how-the-static-linking-works)), then
   relinks `src/ngspice` with them, `src/bindings/sandbox.c` and the module flags:
   `-sMODULARIZE -sEXPORT_ES6 -sEXPORT_NAME=createNgspiceModule
   -sENVIRONMENT=web,worker,node -sINVOKE_RUN=0 -sEXIT_RUNTIME
   -sALLOW_MEMORY_GROWTH -sINITIAL_MEMORY=32MB -sMAXIMUM_MEMORY=4GB
   -sSTACK_SIZE=4MB -sFORCE_FILESYSTEM -sEXPORTED_RUNTIME_METHODS=FS,callMain`,
   embedding `spinit` at `/ngspice/share/ngspice/scripts/spinit`.
   No pthreads, no Asyncify.
7. Assembles `dist/` (module, JS API from `src/`, `BUILDINFO.json` with
   checksums).

Environment knobs: `JOBS` (2), `NGW_OPT` (`-O2`), `NGW_CLEAN` (1: start from
scratch; 0: incremental, patches are not re-applied), `NGW_BUILD_DIR`,
`NGW_DIST_DIR`.

## Outputs

```text
dist/
  ngspice.mjs  ngspice.wasm  BUILDINFO.json
  api/ngspice-wasm.mjs  api/node-worker.mjs
  runtime/worker.mjs    runtime/engine.mjs
  filesystem/workdir.mjs
```

Reference figures (Apple M-series, macOS, Emscripten 4.0.7, `-O2`):

| Build | Time |
|-------|------|
| Local, clean, `JOBS=8` | about 4 min 20 s |
| Local, relink only (`NGW_CLEAN=0`, nothing changed) | about 12 s |
| Docker arm64 (`emscripten/emsdk:4.0.7-arm64`, 4 GB VM), clean, `JOBS=2` | about 5 min 30 s |

| Artefact | Size |
|----------|------|
| `ngspice.wasm` | 4 917 412 bytes (4.7 MiB); about 1.64 MB with `gzip -9` (1 641 427 macOS gzip, 1 634 298 GNU gzip) |
| `ngspice.mjs` | about 77 KB |

Every file is far below the GitHub Pages limit of 100 MB.

## Reproducibility

The goal is a bit-identical `ngspice.wasm` from any host. Compare
`wasmSha256` in `BUILDINFO.json`. What the build does for it:

- `-ffile-prefix-map` removes the build paths from the binary;
- configure is an explicit cross-compilation, so it never runs test programs;
- three configure results that depend on the build machine are fixed:
  `/proc/meminfo` (probed on the build host; the wasm has none), the
  build date (`NGSPICEBUILDDATE`, set to empty), and `YYTEXT_POINTER`
  (depends on the host's flex; the tarball's scanners use `char *yytext`);
- `-fno-builtin-log10`: clang folds `log10(constant)` with the build host's
  libm, and macOS and glibc differ by 1 ulp for `log10(4/3)`.

**Verified 2026-11-28:** a clean macOS build (arm64, emsdk 4.0.7) and a clean
Docker build (`emscripten/emsdk:4.0.7-arm64`, Ubuntu 22.04) produce the same
`ngspice.wasm` and `ngspice.mjs`:
`ngspice.wasm` sha256 `613e6bf1b88646d1b8240db7623eba048d458bfbaa693b91a203859d9539a58e`
(patches 0001–0002). With patch 0003 the macOS build gives
`cf21566a5f2abe8595bf89be9a416d1ed82be57534476d27e74b19429f8f5e1b`.
`BUILDINFO.json` records `patchesSha256` and `buildSha256` (this script plus
`src/bindings/*.c|h`, the sandbox and the static code models), so
`scripts/docker-build.sh` rebuilds the engine when either changes.
(`wasmGzipBytes` in `BUILDINFO.json` differs between hosts because the
gzip programs differ; it is informational only.)

## Tests

```sh
npm ci                     # only for the browser test (Playwright 1.57.0)
npm test                   # Node.js regression tests (tests/regression/)
npm run test:browser       # Playwright, MS Edge by default (PW_CHANNEL=chrome ...)
node examples/run-example.mjs examples/ac --out /tmp/ac-out
```

`npm test` and `npm run test:browser` first copy `src/` JS into `dist/`
(`emscripten/stage-js.sh`), so JS changes do not need a rebuild.
