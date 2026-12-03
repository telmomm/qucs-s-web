#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Build Qucsator-RF for WebAssembly (docs/BUILDING.md).
#
# Needs: emsdk (emcc on PATH, see toolchain.lock), CMake + Ninja, a host C++
# compiler, flex, bison >= 3, gperf and dos2unix (Qucsator-RF generates its
# parsers and its function hash table at build time).
#
# Steps:
#   1. the pinned source (upstream/qucs_s/qucsator_rf submodule) is copied to
#      build/src and patched (patches/*.patch);
#   2. a native build of that copy provides the generator tools (repl_reg,
#      gperfappgen, and qucsator_rf itself for the converter's component
#      list), which a cross build cannot run;
#   3. the WebAssembly build links qucsator_rf and the data file converter
#      qucsconv_rf as ES module factories.
#
# Output (dist/, not versioned):
#   qucsator.mjs, qucsator.wasm   Emscripten module (createQucsatorModule)
#   qucsconv.mjs, qucsconv.wasm   the converter (same factory interface)
#   api/ runtime/ filesystem/     JS API (src/, copied by stage-js.sh)
#   BUILDINFO.json                versions, flags and checksums
#
# Environment: JOBS (default 2), QW_OPT (default -O2), QW_CLEAN=0 to reuse
# build/, QW_HOST_FULL=1 to also build a native qucsconv_rf (the native
# qucsator_rf, build/host/src/qucsator_rf, is always built: it is the
# reference for the regression tests).

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"            # qucsator-wasm/
REPO="$(cd "$ROOT/.." && pwd)"            # qucs-s-web/
# shellcheck source=../qucsator.lock
source "$ROOT/qucsator.lock"

JOBS="${JOBS:-2}"
QW_OPT="${QW_OPT:--O2}"
QW_CLEAN="${QW_CLEAN:-1}"
QW_HOST_FULL="${QW_HOST_FULL:-0}"

UPSTREAM="$REPO/upstream/qucs_s/qucsator_rf"
BUILD_DIR="$ROOT/build"
SRC_DIR="$BUILD_DIR/src"
HOST_DIR="$BUILD_DIR/host"
WASM_DIR="$BUILD_DIR/wasm"
DIST_DIR="$ROOT/dist"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# --- 1. Tools ----------------------------------------------------------------------
command -v emcc >/dev/null || die "emcc not found: source emsdk_env.sh first"
for tool in cmake ninja flex gperf dos2unix; do
  command -v "$tool" >/dev/null || die "$tool not found"
done
# bison >= 3 (macOS ships 2.3; Homebrew's is keg-only).
BISON_BIN="${BISON_DIR:-}"
if [ -z "$BISON_BIN" ] && [ -x /opt/homebrew/opt/bison/bin/bison ]; then BISON_BIN=/opt/homebrew/opt/bison/bin; fi
if [ -z "$BISON_BIN" ] && [ -x /usr/local/opt/bison/bin/bison ]; then BISON_BIN=/usr/local/opt/bison/bin; fi
if [ -n "$BISON_BIN" ]; then export PATH="$BISON_BIN:$PATH"; fi
bison_major="$(bison --version | head -1 | sed -E 's/.* ([0-9]+)\..*/\1/')"
[ "${bison_major:-0}" -ge 3 ] || die "bison >= 3 required (set BISON_DIR)"
EMCC_VERSION="$(emcc -dumpversion)"
log "emcc $EMCC_VERSION, $(bison --version | head -1), $(flex --version), $(gperf --version | head -1)"

# --- 2. Source ---------------------------------------------------------------------
# QW_SKIP_GIT_CHECK=1: the caller already checked the commit (the Docker
# image has no git; scripts/docker-build.sh fetches and checks on the host).
if [ "${QW_SKIP_GIT_CHECK:-0}" != 1 ]; then
  if [ ! -f "$UPSTREAM/src/CMakeLists.txt" ]; then
    log "Fetching the qucsator_rf submodule"
    git -C "$REPO/upstream/qucs_s" submodule update --init --depth 1 qucsator_rf
  fi
  GOT_COMMIT="$(git -C "$UPSTREAM" rev-parse HEAD)"
  [ "$GOT_COMMIT" = "$QUCSATOR_COMMIT" ] \
    || die "qucsator_rf is at $GOT_COMMIT, qucsator.lock pins $QUCSATOR_COMMIT"
fi
[ -f "$UPSTREAM/src/CMakeLists.txt" ] || die "missing source: $UPSTREAM"
log "Source: Qucsator-RF $QUCSATOR_VERSION ($QUCSATOR_COMMIT)"

if [ "$QW_CLEAN" = 1 ]; then rm -rf "$SRC_DIR" "$HOST_DIR" "$WASM_DIR"; fi
mkdir -p "$BUILD_DIR"
if [ ! -d "$SRC_DIR" ]; then
  mkdir -p "$SRC_DIR"
  (cd "$UPSTREAM" && tar --exclude=.git -cf - .) | (cd "$SRC_DIR" && tar -xf -)
  for p in "$ROOT"/patches/*.patch; do
    [ -e "$p" ] || continue
    log "Applying $(basename "$p")"
    patch -d "$SRC_DIR" -p1 --forward --batch < "$p"
  done
fi

# --- 3. Native generator tools -----------------------------------------------------
# A plain host build (no emsdk compilers): CC/CXX are not set by emsdk_env.
# qucsator_rf: "qucsator_rf -l" writes the converter's qucsdefs.h (patch 0003).
HOST_TARGETS=(repl_reg gperfappgen qucsator_rf)
if [ "$QW_HOST_FULL" = 1 ]; then HOST_TARGETS+=(qucsconv_rf); fi
log "Native build: ${HOST_TARGETS[*]}"
if [ ! -f "$HOST_DIR/build.ninja" ]; then
  cmake -S "$SRC_DIR" -B "$HOST_DIR" -G Ninja -DCMAKE_BUILD_TYPE=Release \
    > "$BUILD_DIR/host-configure.log" 2>&1 \
    || { tail -30 "$BUILD_DIR/host-configure.log"; die "native configure failed"; }
fi
ninja -C "$HOST_DIR" -j "$JOBS" "${HOST_TARGETS[@]}" > "$BUILD_DIR/host-build.log" 2>&1 \
  || { tail -30 "$BUILD_DIR/host-build.log"; die "native build failed"; }

# --- 4. WebAssembly build ----------------------------------------------------------
# Reproducibility: strip build and emsdk paths from the binary.
EMSDK_ROOT="$(cd "$(dirname "$(command -v emcc)")/../.." && pwd)"
COMMON_FLAGS="$QW_OPT -DNDEBUG -ffile-prefix-map=$SRC_DIR=/qucsator-src -ffile-prefix-map=$WASM_DIR=/qucsator-obj -ffile-prefix-map=$EMSDK_ROOT=/emsdk"
# shellcheck disable=SC2054  # the commas belong to -s option values
QW_LDFLAGS=(
  "$QW_OPT"
  -sMODULARIZE=1
  -sEXPORT_ES6=1
  -sEXPORT_NAME=createQucsatorModule
  -sENVIRONMENT=web,worker,node
  -sINVOKE_RUN=0
  -sEXIT_RUNTIME=1
  -sALLOW_MEMORY_GROWTH=1
  -sINITIAL_MEMORY=32MB
  -sMAXIMUM_MEMORY=4GB
  -sSTACK_SIZE=4MB
  -sFORCE_FILESYSTEM=1
  -sEXPORTED_RUNTIME_METHODS=FS,callMain
  -sINCOMING_MODULE_JS_API=arguments,print,printErr,stdin,preRun,noInitialRun,instantiateWasm,locateFile,wasmBinary,onExit,onAbort,quit
)
log "WebAssembly build (JOBS=$JOBS)"
if [ ! -f "$WASM_DIR/build.ninja" ]; then
  emcmake cmake -S "$SRC_DIR" -B "$WASM_DIR" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DQUCSATOR_HOST_TOOLS="$HOST_DIR/src" \
    -DMATH_LIB=m \
    -DBISON_EXECUTABLE="$(command -v bison)" \
    -DFLEX_EXECUTABLE="$(command -v flex)" \
    -DGPERF_TOOL="$(command -v gperf)" \
    -DCMAKE_C_FLAGS_RELEASE="$COMMON_FLAGS" \
    -DCMAKE_CXX_FLAGS_RELEASE="$COMMON_FLAGS" \
    -DCMAKE_PROJECT_INCLUDE="$HERE/wasm-link.cmake" \
    "-DQW_LINK_OPTIONS=$(IFS=';'; echo "${QW_LDFLAGS[*]}")" \
    > "$BUILD_DIR/wasm-configure.log" 2>&1 \
    || { tail -30 "$BUILD_DIR/wasm-configure.log"; die "WebAssembly configure failed"; }
fi
ninja -C "$WASM_DIR" -j "$JOBS" qucsator_rf qucsconv_rf > "$BUILD_DIR/wasm-build.log" 2>&1 \
  || { tail -40 "$BUILD_DIR/wasm-build.log"; die "WebAssembly build failed"; }

# --- 5. Assemble dist/ -------------------------------------------------------------
log "Assembling $DIST_DIR"
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"
# An ES module (EXPORT_ES6), although the toolchain names it .js.
# The factory looks for its .wasm under its own build name.
stage_module() {   # <build path without extension> <dist name>
  cp "$1.js" "$DIST_DIR/$2.mjs"
  cp "$1.wasm" "$DIST_DIR/$2.wasm"
  sed -i.bak "s/$(basename "$1")\\.wasm/$2.wasm/g" "$DIST_DIR/$2.mjs"
  rm -f "$DIST_DIR/$2.mjs.bak"
}
stage_module "$WASM_DIR/src/qucsator_rf" qucsator
stage_module "$WASM_DIR/src/converter/qucsconv_rf" qucsconv
sh "$HERE/stage-js.sh" "$DIST_DIR"

WASM_SHA="$(sha256 "$DIST_DIR/qucsator.wasm")"
WASM_SIZE="$(wc -c < "$DIST_DIR/qucsator.wasm" | tr -d ' ')"
WASM_GZ="$(gzip -9 -c "$DIST_DIR/qucsator.wasm" | wc -c | tr -d ' ')"
CONV_SHA="$(sha256 "$DIST_DIR/qucsconv.wasm")"
CONV_SIZE="$(wc -c < "$DIST_DIR/qucsconv.wasm" | tr -d ' ')"
PATCHES_SHA="$(cat "$ROOT"/patches/*.patch | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
cat > "$DIST_DIR/BUILDINFO.json" <<EOF
{
  "qucsator": "$QUCSATOR_VERSION",
  "qucsatorCommit": "$QUCSATOR_COMMIT",
  "patchesSha256": "$PATCHES_SHA",
  "emscripten": "$EMCC_VERSION",
  "optimisation": "$QW_OPT",
  "features": { "verilogA": false, "threads": false },
  "wasmSha256": "$WASM_SHA",
  "wasmBytes": $WASM_SIZE,
  "wasmGzipBytes": $WASM_GZ,
  "qucsconvWasmSha256": "$CONV_SHA",
  "qucsconvWasmBytes": $CONV_SIZE
}
EOF
log "Done: qucsator.wasm $WASM_SIZE bytes ($WASM_GZ gzip -9), sha256 $WASM_SHA; qucsconv.wasm $CONV_SIZE bytes"
