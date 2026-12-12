#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Build Xyce (serial) for WebAssembly (xyce-wasm/README.md).
#
# Needs: emsdk (emcc on PATH, see toolchain.lock), CMake >= 3.23, Ninja,
# python3, flex >= 2.6 and bison >= 3.3 (Xyce generates its netlist and
# expression parsers), curl or pre-fetched tarballs in build/downloads/.
#
# Stages (each one is skipped when its stamp file exists, QW_CLEAN=1 redoes
# everything):
#   fetch     the tarballs pinned in xyce.lock (SHA-256 checked) -> build/src
#   lapack    CLAPACK 3.2.1 (f2c BLAS + LAPACK + the libf2c subset they use),
#             subroutines rewritten to return void (clapack-void.py)
#   amd       SuiteSparse_config + AMD (static)
#   trilinos  the Trilinos 14.4 packages Xyce needs, serial, static
#   xyce      Xyce, linked as an ES module factory (createXyceModule)
#   dist      dist/ (xyce.mjs, xyce.wasm, JS API, BUILDINFO.json)
#
# Every C++ object is built with -fwasm-exceptions (Xyce and Trilinos use
# C++ exceptions for control flow; native WebAssembly exceptions are much
# smaller and faster than the JavaScript-based emulation).
#
# Output (dist/, not versioned):
#   xyce.mjs, xyce.wasm        Emscripten module (createXyceModule)
#   api/ runtime/ filesystem/  JS API (src/, copied by stage-js.sh)
#   BUILDINFO.json             versions, flags and checksums
#
# Environment: JOBS (default 2), QW_OPT (default -O2), QW_CLEAN=1 to start
# from scratch, QW_STAGES="lapack amd ..." to run only some stages,
# QW_BUILD_DIR (default xyce-wasm/build) for the work tree.

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"            # xyce-wasm/
# shellcheck source=../xyce.lock
source "$ROOT/xyce.lock"

JOBS="${JOBS:-2}"
QW_OPT="${QW_OPT:--O2}"
QW_CLEAN="${QW_CLEAN:-0}"
QW_STAGES="${QW_STAGES:-fetch lapack amd trilinos xyce dist}"

BUILD_DIR="${QW_BUILD_DIR:-$ROOT/build}"   # ~3 GB; may live outside the checkout
DL_DIR="$BUILD_DIR/downloads"
SRC_DIR="$BUILD_DIR/src"
PREFIX="$BUILD_DIR/prefix"                # WebAssembly libraries and headers
STAMPS="$BUILD_DIR/stamps"
DIST_DIR="$ROOT/dist"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}
want() { case " $QW_STAGES " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
done_stage() { [ -f "$STAMPS/$1" ]; }
mark() { mkdir -p "$STAMPS"; date -u +%FT%TZ > "$STAMPS/$1"; }

if [ "$QW_CLEAN" = 1 ]; then rm -rf "$SRC_DIR" "$PREFIX" "$STAMPS" "$BUILD_DIR"/lapack "$BUILD_DIR"/amd "$BUILD_DIR"/trilinos "$BUILD_DIR"/xyce; fi
mkdir -p "$DL_DIR" "$SRC_DIR" "$PREFIX/lib" "$PREFIX/include" "$STAMPS"

# --- fetch -------------------------------------------------------------------------
fetch() {   # name url sha256 dir
  local name="$1" url="$2" sum="$3" dir="$4" file
  file="$DL_DIR/$(basename "$url")"
  case "$name" in xyce|trilinos|suitesparse) file="$DL_DIR/$name-$(basename "$url")" ;; esac
  if [ ! -f "$file" ]; then
    log "Downloading $url"
    curl -fL --retry 3 -o "$file.part" "$url" && mv "$file.part" "$file"
  fi
  [ "$(sha256 "$file")" = "$sum" ] || die "$file: SHA-256 mismatch (expected $sum)"
  if [ ! -d "$SRC_DIR/$dir" ]; then
    log "Extracting $(basename "$file")"
    tar -xzf "$file" -C "$SRC_DIR"
    for p in "$ROOT/patches/$name"/*.patch; do
      [ -e "$p" ] || continue
      log "Applying $name/$(basename "$p")"
      patch -d "$SRC_DIR/$dir" -p1 --forward --batch < "$p"
    done
  fi
}
if want fetch && ! done_stage fetch; then
  fetch xyce "$XYCE_URL" "$XYCE_SHA256" "$XYCE_DIR"
  fetch trilinos "$TRILINOS_URL" "$TRILINOS_SHA256" "$TRILINOS_DIR"
  fetch suitesparse "$SUITESPARSE_URL" "$SUITESPARSE_SHA256" "$SUITESPARSE_DIR"
  fetch clapack "$CLAPACK_URL" "$CLAPACK_SHA256" "$CLAPACK_DIR"
  fetch flex "$FLEX_URL" "$FLEX_SHA256" "$FLEX_DIR"
  mark fetch
fi

# --- Tools -------------------------------------------------------------------------
# The fetch stage needs only curl and tar (scripts/docker-build.sh runs it on
# the host, the other stages in the Docker image).
if [ "$QW_STAGES" = fetch ]; then log "Stages done: $(ls "$STAMPS" | tr '\n' ' ')"; exit 0; fi
command -v emcc >/dev/null || die "emcc not found: source emsdk_env.sh first"
for tool in cmake ninja python3 flex; do
  command -v "$tool" >/dev/null || die "$tool not found"
done
# bison >= 3.3 (macOS ships 2.3; Homebrew's is keg-only).
BISON_BIN="${BISON_DIR:-}"
if [ -z "$BISON_BIN" ] && [ -x /opt/homebrew/opt/bison/bin/bison ]; then BISON_BIN=/opt/homebrew/opt/bison/bin; fi
if [ -z "$BISON_BIN" ] && [ -x /usr/local/opt/bison/bin/bison ]; then BISON_BIN=/usr/local/opt/bison/bin; fi
if [ -n "$BISON_BIN" ]; then export PATH="$BISON_BIN:$PATH"; fi
EMCC_VERSION="$(emcc -dumpversion)"
EMSDK_ROOT="$(cd "$(dirname "$(command -v emcc)")/../.." && pwd)"
log "emcc $EMCC_VERSION, $(bison --version | head -1), $(flex --version)"

# Reproducibility: strip build and emsdk paths from the binary.
MAP_FLAGS="-ffile-prefix-map=$SRC_DIR=/src -ffile-prefix-map=$BUILD_DIR=/build -ffile-prefix-map=$EMSDK_ROOT=/emsdk"
C_FLAGS="$QW_OPT -DNDEBUG $MAP_FLAGS"
CXX_FLAGS="$QW_OPT -DNDEBUG -fwasm-exceptions $MAP_FLAGS"


# --- lapack ------------------------------------------------------------------------
# CLAPACK's own CMake build runs host programs (arithchk) and builds tests;
# the library is only a list of C files, compiled here directly.
if want lapack && ! done_stage lapack; then
  log "CLAPACK $CLAPACK_VERSION"
  L="$BUILD_DIR/lapack"
  rm -rf "$L"; mkdir -p "$L/src" "$L/obj"
  CL="$SRC_DIR/$CLAPACK_DIR"
  # BLAS and LAPACK both ship xerbla.c and xerbla_array.c; LAPACK's copies
  # win, as before. Two cp calls: newer coreutils refuse to overwrite a file
  # the same cp just created ("will not overwrite just-created").
  cp "$CL"/BLAS/SRC/*.c "$L/src/"
  cp -f "$CL"/SRC/*.c "$L/src/"
  # Machine parameters and LSAME from INSTALL/ (as the CLAPACK build does).
  cp "$CL"/INSTALL/{dlamch,slamch,lsame,second,dsecnd,ilaver}.c "$L/src/"
  # The extra-precise refinement routines need XBLAS (not built by CLAPACK
  # either): *xx.c drivers and *_extended.c kernels.
  rm -f "$L"/src/*xx.c "$L"/src/*_extended.c
  mkdir -p "$L/include"
  cp "$CL"/INCLUDE/*.h "$L/include/"
  # libf2c: the arithmetic, character and STOP support LAPACK calls (no I/O).
  F2C="$CL/F2CLIBS/libf2c"
  for f in s_rnge abort_ exit_ s_stop sig_die cabs f77_aloc s_cat s_cmp s_copy \
           pow_ci pow_dd pow_di pow_hh pow_ii pow_ri pow_zi pow_zz \
           c_abs c_cos c_div c_exp c_log c_sin c_sqrt \
           z_abs z_cos z_div z_exp z_log z_sin z_sqrt \
           r_abs r_acos r_asin r_atan r_atn2 r_cnjg r_cos r_cosh r_dim r_exp r_imag r_int \
           r_lg10 r_log r_mod r_nint r_sign r_sin r_sinh r_sqrt r_tan r_tanh \
           d_abs d_acos d_asin d_atan d_atn2 d_cnjg d_cos d_cosh d_dim d_exp d_imag d_int \
           d_lg10 d_log d_mod d_nint d_prod d_sign d_sin d_sinh d_sqrt d_tan d_tanh \
           i_abs i_dim i_dnnt i_indx i_len i_mod i_nint i_sign lbitbits lbitshft \
           l_ge l_gt l_le l_lt hl_ge hl_gt hl_le hl_lt; do
    cp "$F2C/$f.c" "$L/src/f2c_$f.c"
  done
  cp "$F2C"/*.h "$L/include/" 2>/dev/null || true
  cp "$CL"/INCLUDE/f2c.h "$L/include/f2c.h"
  # The few libI77 (Fortran I/O) entry points LAPACK references: stubs.
  cp "$HERE/f2c-io-stubs.c" "$L/src/f2c_io_stubs.c"
  python3 "$HERE/clapack-void.py" "$L"/src/*.c "$L/include/f2c.h" "$L/include/clapack.h"
  # REAL FUNCTIONs return float and ilaenv_ takes 9 arguments, as Trilinos
  # declares them (writes include/qw_abi_rename.h and src/qw_abi_wrappers.c).
  python3 "$HERE/clapack-abi.py" "$L"
  # sig_die/s_stop/exit_ end the program: exit() is fine in Emscripten.
  # -Wno-*: f2c output relies on implicit int and K&R prototypes.
  LAPACK_CFLAGS="$C_FLAGS -I$L/include -DNO_BLAS_WRAP -Wno-implicit-function-declaration -Wno-implicit-int -Wno-deprecated-non-prototype -Wno-parentheses -Wno-shift-op-parentheses -Wno-logical-op-parentheses -Wno-bitwise-op-parentheses -Wno-dangling-else -Wno-unused-value -Wno-pointer-sign -Wno-incompatible-pointer-types -Wno-int-conversion -Wno-return-type"
  export LAPACK_CFLAGS
  # Batches of 64 files per emcc call (its start-up dominates for f2c files).
  ( cd "$L/src" && ls *.c | grep -v '^qw_abi_wrappers\.c$' | xargs -n 64 -P "$JOBS" env EMCC_CORES=1 sh -c 'cd ../obj && emcc $LAPACK_CFLAGS -include ../include/qw_abi_rename.h -c $(printf "../src/%s " "$@") 2>>../compile.log' sh ) \
    || { grep -m10 'error' "$L/compile.log"; die "CLAPACK: compilation failed"; }
  ( cd "$L/obj" && emcc $LAPACK_CFLAGS -c ../src/qw_abi_wrappers.c ) || die "CLAPACK: ABI wrappers failed"
  rm -f "$PREFIX/lib/libclapack.a"
  ( cd "$L/obj" && ls *.o | xargs emar qc "$PREFIX/lib/libclapack.a" && emranlib "$PREFIX/lib/libclapack.a" )
  mark lapack
fi

# --- amd ---------------------------------------------------------------------------
if want amd && ! done_stage amd; then
  log "SuiteSparse $SUITESPARSE_VERSION: SuiteSparse_config + AMD"
  A="$BUILD_DIR/amd"
  rm -rf "$A"
  emcmake cmake -S "$SRC_DIR/$SUITESPARSE_DIR" -B "$A" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_INSTALL_PREFIX="$PREFIX" \
    -DCMAKE_C_FLAGS_RELEASE="$C_FLAGS" \
    -DSUITESPARSE_ENABLE_PROJECTS="suitesparse_config;amd" \
    -DBUILD_SHARED_LIBS=OFF -DBUILD_STATIC_LIBS=ON \
    -DSUITESPARSE_USE_OPENMP=OFF -DSUITESPARSE_USE_CUDA=OFF \
    -DSUITESPARSE_USE_FORTRAN=OFF -DSUITESPARSE_DEMOS=OFF \
    -DSUITESPARSE_USE_STRICT=ON \
    -DBLAS_LIBRARIES="$PREFIX/lib/libclapack.a" \
    > "$BUILD_DIR/amd-configure.log" 2>&1 \
    || { tail -30 "$BUILD_DIR/amd-configure.log"; die "AMD configure failed"; }
  ninja -C "$A" -j "$JOBS" install > "$BUILD_DIR/amd-build.log" 2>&1 \
    || { tail -30 "$BUILD_DIR/amd-build.log"; die "AMD build failed"; }
  mark amd
fi

# --- trilinos ----------------------------------------------------------------------
# The package set of Xyce's cmake/trilinos/trilinos-base.cmake, serial and
# static, minus the optional Stokhos, ROL and Amesos2 (they pull in Kokkos
# and Tpetra; Xyce builds without them: no PCE/embedded sampling, which
# Qucs-S does not use). Fortran is off (CLAPACK provides BLAS/LAPACK).
if want trilinos && ! done_stage trilinos; then
  log "Trilinos $TRILINOS_VERSION (serial, static)"
  T="$BUILD_DIR/trilinos"
  if [ ! -f "$T/build.ninja" ]; then
    emcmake cmake -S "$SRC_DIR/$TRILINOS_DIR" -B "$T" -G Ninja \
      -C "$HERE/trilinos-wasm.cmake" \
      -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_INSTALL_PREFIX="$PREFIX/trilinos" \
      -DCMAKE_C_FLAGS_RELEASE="$C_FLAGS" \
      -DCMAKE_CXX_FLAGS_RELEASE="$CXX_FLAGS" \
      -DCMAKE_EXE_LINKER_FLAGS="-fwasm-exceptions -sALLOW_MEMORY_GROWTH=1" \
      -DTPL_BLAS_LIBRARIES="$PREFIX/lib/libclapack.a" \
      -DTPL_LAPACK_LIBRARIES="$PREFIX/lib/libclapack.a" \
      -DTPL_AMD_INCLUDE_DIRS="$PREFIX/include/suitesparse" \
      -DTPL_AMD_LIBRARIES="$PREFIX/lib/libamd.a;$PREFIX/lib/libsuitesparseconfig.a" \
      > "$BUILD_DIR/trilinos-configure.log" 2>&1 \
      || { tail -40 "$BUILD_DIR/trilinos-configure.log"; die "Trilinos configure failed"; }
  fi
  ninja -C "$T" -j "$JOBS" install > "$BUILD_DIR/trilinos-build.log" 2>&1 \
    || { grep -B2 -A12 -m3 'error:' "$BUILD_DIR/trilinos-build.log" | head -60; die "Trilinos build failed"; }
  mark trilinos
fi

# --- xyce --------------------------------------------------------------------------
# FlexLexer.h must match the flex that generates the scanners. Apple's flex
# (macOS /usr/bin/flex, "Apple(flex-35)") emits LexerInput/LexerOutput with
# size_t lengths, upstream flex 2.6.4 with int: adapt the header copy.
FLEX_INC="$BUILD_DIR/flex-include"
mkdir -p "$FLEX_INC"
cp "$SRC_DIR/$FLEX_DIR/src/FlexLexer.h" "$FLEX_INC/FlexLexer.h"
if flex --version | grep -q Apple; then
  sed -i.bak \
    -e 's/virtual int LexerInput( char\* buf, int max_size );/virtual size_t LexerInput( char* buf, size_t max_size );/' \
    -e 's/virtual void LexerOutput( const char\* buf, int size );/virtual void LexerOutput( const char* buf, size_t size );/' \
    "$FLEX_INC/FlexLexer.h"
  rm -f "$FLEX_INC/FlexLexer.h.bak"
  grep -q 'size_t LexerInput' "$FLEX_INC/FlexLexer.h" || die "could not adapt FlexLexer.h to Apple flex"
fi
# shellcheck disable=SC2054  # the commas belong to -s option values
XYCE_LDFLAGS=(
  "$QW_OPT"
  -fwasm-exceptions
  -sMODULARIZE=1
  -sEXPORT_ES6=1
  -sEXPORT_NAME=createXyceModule
  -sENVIRONMENT=web,worker,node
  -sINVOKE_RUN=0
  -sEXIT_RUNTIME=1
  -sALLOW_MEMORY_GROWTH=1
  -sINITIAL_MEMORY=64MB
  -sMAXIMUM_MEMORY=4GB
  -sSTACK_SIZE=8MB
  -sFORCE_FILESYSTEM=1
  -sEXPORTED_RUNTIME_METHODS=FS,callMain
  -sINCOMING_MODULE_JS_API=arguments,print,printErr,stdin,preRun,noInitialRun,instantiateWasm,locateFile,wasmBinary,onExit,onAbort,quit
)
if want xyce && ! done_stage xyce; then
  log "Xyce $XYCE_VERSION (serial)"
  X="$BUILD_DIR/xyce"
  if [ ! -f "$X/build.ninja" ]; then
    emcmake cmake -S "$SRC_DIR/$XYCE_DIR" -B "$X" -G Ninja \
      -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_C_FLAGS_RELEASE="$C_FLAGS" \
      -DCMAKE_CXX_FLAGS_RELEASE="$CXX_FLAGS" \
      -DCMAKE_EXE_LINKER_FLAGS="-fwasm-exceptions" \
      -DCMAKE_FIND_ROOT_PATH="$PREFIX/trilinos;$PREFIX" \
      -DTrilinos_ROOT="$PREFIX/trilinos" \
      -DXyce_PLUGIN_SUPPORT=OFF \
      -DXyce_TEST_BINARIES=OFF \
      -DXyce_USE_CURL=OFF \
      -DXyce_USE_FFT=ON -DXyce_USE_BASICFFT=ON \
      -DBUILD_SHARED_LIBS=OFF \
      -DBISON_EXECUTABLE="$(command -v bison)" \
      -DFLEX_EXECUTABLE="$(command -v flex)" \
      -DFLEX_INCLUDE_DIR="$FLEX_INC" \
      -DCMAKE_PROJECT_INCLUDE="$HERE/wasm-link.cmake" \
      "-DQW_LINK_OPTIONS=$(IFS=';'; echo "${XYCE_LDFLAGS[*]}")" \
      > "$BUILD_DIR/xyce-configure.log" 2>&1 \
      || { tail -40 "$BUILD_DIR/xyce-configure.log"; die "Xyce configure failed"; }
  fi
  ninja -C "$X" -j "$JOBS" Xyce > "$BUILD_DIR/xyce-build.log" 2>&1 \
    || { grep -B2 -A12 -m3 'error' "$BUILD_DIR/xyce-build.log" | head -60; die "Xyce build failed"; }
  # wasm-ld only warns about a call whose signature differs from the callee,
  # but such a call traps at run time: treat it as a link error.
  if grep -q 'function signature mismatch' "$BUILD_DIR/xyce-build.log"; then
    grep -A2 'function signature mismatch' "$BUILD_DIR/xyce-build.log" | head -40
    rm -f "$X"/src/Xyce.wasm "$X"/src/Xyce.js
    die "Xyce link: function signature mismatches (see above)"
  fi
  mark xyce
fi

# --- dist --------------------------------------------------------------------------
if want dist; then
  X="$BUILD_DIR/xyce"
  log "Assembling $DIST_DIR"
  rm -rf "$DIST_DIR"
  mkdir -p "$DIST_DIR"
  # An ES module (EXPORT_ES6), although the toolchain names it .js.
  cp "$X/src/Xyce.js" "$DIST_DIR/xyce.mjs"
  cp "$X/src/Xyce.wasm" "$DIST_DIR/xyce.wasm"
  # The factory looks for its .wasm under its own build name.
  sed -i.bak 's/Xyce\.wasm/xyce.wasm/g' "$DIST_DIR/xyce.mjs"
  rm -f "$DIST_DIR/xyce.mjs.bak"
  sh "$HERE/stage-js.sh" "$DIST_DIR"

  WASM_SHA="$(sha256 "$DIST_DIR/xyce.wasm")"
  WASM_SIZE="$(wc -c < "$DIST_DIR/xyce.wasm" | tr -d ' ')"
  WASM_GZ="$(gzip -9 -c "$DIST_DIR/xyce.wasm" | wc -c | tr -d ' ')"
  PATCHES_SHA="$(cat "$ROOT"/patches/*/*.patch 2>/dev/null | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
  cat > "$DIST_DIR/BUILDINFO.json" <<EOF
{
  "xyce": "$XYCE_VERSION",
  "xyceCommit": "$XYCE_COMMIT",
  "trilinos": "$TRILINOS_VERSION",
  "suitesparse": "$SUITESPARSE_VERSION",
  "clapack": "$CLAPACK_VERSION",
  "patchesSha256": "$PATCHES_SHA",
  "emscripten": "$EMCC_VERSION",
  "optimisation": "$QW_OPT",
  "features": { "mpi": false, "fft": "basic", "plugins": false, "threads": false, "exceptions": "wasm" },
  "wasmSha256": "$WASM_SHA",
  "wasmBytes": $WASM_SIZE,
  "wasmGzipBytes": $WASM_GZ
}
EOF
  log "Done: xyce.wasm $WASM_SIZE bytes ($WASM_GZ gzip -9), sha256 $WASM_SHA"
fi

log "Stages done: $(ls "$STAMPS" | tr '\n' ' ')"
