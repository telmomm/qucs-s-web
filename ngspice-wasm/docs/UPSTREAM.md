# Upstream: ngspice version and prior art

## Decision

- **ngspice-47**, the latest release tag in the official repository
  (`git ls-remote --tags https://git.code.sf.net/p/ngspice/ngspice`, checked
  2026-11-27: tags ngspice-40 ... 45, 45.2, 46, 47; no later tag).
  - Git tag `ngspice-47`, commit `a80f6e3e95d51534905b1f23410a951802666656`.
  - Built from the **official release tarball**
    `https://downloads.sourceforge.net/project/ngspice/ng-spice-rework/47/ngspice-47.tar.gz`,
    SHA-256 `894e649651f1838a14095e5a5439e7d3aa63e87ede14d283173fda4fcdef675f`.
  - Pinned in [`../ngspice.lock`](../ngspice.lock); `emscripten/build.sh`
    refuses to build if the checksum does not match.

### Why a tarball and not a git submodule

- The release tarball ships the generated `configure` script and the
  bison/flex parser sources. A git checkout needs `autogen.sh` (autoconf,
  automake, libtool) plus a recent bison on the build host. The macOS build
  host has neither automake nor a usable bison (2.3), and the Emscripten
  Docker image has no autotools either. The tarball keeps both builds free of
  extra host tools and of their versions.
- The tarball is the artefact the ngspice team publishes as the release, and
  its checksum pins it as strictly as a commit hash. The matching commit is
  recorded for reference and for upstreaming patches.
- Nothing is vendored into this repository; the tarball is downloaded into
  `upstream/` (gitignored) on first build.

### Why ngspice-47 rather than an older release

- Latest stable release, and the version current desktop Qucs-S users get
  from distributions shortly. Qucs-S 26.1.1 requires no particular version;
  its netlists use only long-standing ngspice syntax.
- The same tag builds cleanly with Emscripten 4.0.7 apart from one upstream
  bug in the non-XSPICE configuration (patch 0002, below; the build now
  enables XSPICE, so that code path is no longer compiled).

## Local patches (`../patches/`)

| Patch | Why | Upstreamable |
|-------|-----|--------------|
| `0001-disable-shell-command.patch` | `shell` prints a clear error instead of trying to run `/bin/sh` (guarded by `NGSPICE_WASM_SANDBOX`) | No (port-specific) |
| `0002-fix-build-without-xspice.patch` | ngspice-47 does not compile with `--disable-xspice`: `cktsopt.c` uses `OPT_ENH_RSHUNT` in its non-XSPICE branch, but the enum is declared only under `#ifdef XSPICE`. The branch is unreachable, so it is removed. | Yes |
| `0003-strtod-errno-musl.patch` | `INPgetMod()` treats any `errno` after `strtod()` as fatal. When nothing is converted (an unknown parameter name such as `lambda`), musl sets `EINVAL` while glibc and macOS do not, so the WASM build aborted with "strtod: Invalid argument" where native ngspice only warns. errno is now checked only when something was converted. | Yes |
| `0004-static-code-models.patch` | XSPICE without `dlopen()`: under `NGSPICE_WASM_STATIC_CM`, `load_opus()` (the `codemodel` command run by `spinit`) takes the library's device and node-type tables from the code models linked into the program (`src/bindings/codemodels.c`), found by file name, and registers them with the usual `add_device()`/`add_udn()`. 15 added lines in `src/spicelib/devices/dev.c`. See [LIMITATIONS.md](LIMITATIONS.md#how-the-static-linking-works). | No (port-specific; a no-op without the macro) |

Plus non-patch sources in `src/bindings/`: `sandbox.c` replaces
`system()`/`popen()` at link time (see [API.md](API.md#security));
`codemodels.c`, `codemodel_lib.c` and `codemodels.h` hold the static code
model tables, and three helper functions copied from ngspice's
`src/xspice/icm/dlmain.c` (BSD-3-Clause, marked in the file).

Patch 0002 stays in the series although the XSPICE build no longer compiles
the branch it fixes: it is still needed for a `--disable-xspice` build and is
the one patch to offer upstream first.

## Prior art audited

### wokwi/ngspice-wasm (MIT)

Inspected at its latest commit (cloned 2026-11-27; last change 2022-11, see
D14 in the root `docs/DECISIONS.md`).

- Build scripts only: Dockerfile on `ubuntu:22.04` that installs
  **`emsdk latest`** (unpinned) and clones the **`minimal-ngspice` branch**
  of the official repo with `--depth 1` (unpinned, a moving branch).
- Patches applied with `sed`: drops `getrusage` from `configure.ac`,
  swaps a warning flag, and inserts `emscripten_sleep(100)` before
  `getcommand()` in `src/frontend/control.c`, so the **interactive** command
  loop yields to the browser (requires `-sASYNCIFY`).
- Links with `sed` on the generated Makefile: ASYNCIFY, `ENVIRONMENT=web,worker`,
  memory growth, `MODULARIZE`, `EXPORT_ES6`, exports `FS`.
- No API, no tests, no sandboxing of `shell`.

Useful as confirmation that the autotools build works under `emconfigure`.
Not reused: unpinned inputs, interactive design, Asyncify cost.

### EEsim / EEcircuit (danchitnis, MIT)

`danchitnis/EEsim` is now the front-end (Svelte); the engine lives in
the npm package **`eecircuit-engine`** (`eelab-dev/EEcircuit-engine`,
version 1.9.0, updated 2026-11-21).

- `Docker/run.sh` installs **`emsdk latest`** at build time, clones a GitHub
  mirror of ngspice, and checks out the **latest** `ngspice-X.Y` tag (or the
  next `pre-master` branch) found at build time. Not reproducible.
- Same interactive design as wokwi: `EM_ASYNC_JS` hook before `getcommand()`,
  ASYNCIFY, commands fed through a JS stdin callback; one long-lived
  instance, `reset` between simulations.
- Configure: `--disable-xspice --disable-osdi --disable-openmp --without-x
  --with-readline=no` (the feature set we first chose independently; we
  later enabled XSPICE with statically linked code models).
- Removes the C++ **HICUM2** model (`hicum2_patch.sh`, ngspice bug 793). We
  did not need that: HICUM2 compiles and links with Emscripten 4.0.7 (it uses
  no C++ exceptions).
- Ships a Playwright test-suite and a result parser for its own UI.

Not reused: unpinned inputs, interactive/stateful model, no output files.
Taken as reference: feature flags, and the observation that a JS stdin
callback is how Emscripten programs avoid `window.prompt()`.

### What we do differently

| | wokwi | EEcircuit-engine | ngspice-wasm (this) |
|---|---|---|---|
| ngspice source | `minimal-ngspice` branch tip | latest tag at build time | **ngspice-47 tarball, SHA-256** |
| Emscripten | latest | latest | **4.0.7** (same as Qt 6.10) |
| Mode | interactive + Asyncify | interactive + Asyncify | **batch, no Asyncify** |
| State between runs | shared | shared (`reset`) | **fresh instance per run** |
| Output | stdout | parsed vectors | **ngspice files from cwd + logs** |
| Host commands | not addressed | not addressed | **blocked (patch + link-time)** |
| Tests | none | Playwright | Node + Playwright |

## Updating ngspice

1. Pick the new tag; get its tarball URL and `sha256sum`.
2. Update `NGSPICE_*` in `ngspice.lock`.
3. `NGW_CLEAN=1 emscripten/build.sh`. If a patch no longer applies, refresh
   it (or drop it if fixed upstream: patch 0002).
4. `npm test && npm run test:browser`.
5. Check that the code model list in `src/bindings/codemodels.h`
   (`NGW_CM_LIBS`) still matches `CMDIRS` in
   `src/xspice/icm/GNUmakefile.in`, and that `dlmain.c` defines no new helper
   functions that `src/bindings/codemodels.c` must copy (the final link
   reports them as undefined symbols).
6. Update this file, `docs/LIMITATIONS.md` and the root `toolchain.lock`
   / `THIRD_PARTY_NOTICES.md`.
