#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Native (host) build of the same pinned Xyce + Trilinos sources, serial:
# the reference for the regression tests (examples/make-references.sh).
# Not part of the web build.
#
# Needs: the sources extracted by build.sh (stage "fetch"), a host C/C++
# compiler, CMake, Ninja, flex, bison >= 3.3, and BLAS/LAPACK + AMD
# (macOS: Accelerate is used by default and AMD is built from the pinned
# SuiteSparse; Linux: libblas-dev liblapack-dev).
#
# Output: build/native/xyce/src/Xyce
# Environment: JOBS (default 2), QW_BUILD_DIR as for build.sh.

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
# shellcheck source=../xyce.lock
source "$ROOT/xyce.lock"

JOBS="${JOBS:-2}"
BUILD_DIR="${QW_BUILD_DIR:-$ROOT/build}"
SRC_DIR="$BUILD_DIR/src"
N="$BUILD_DIR/native"
PREFIX="$N/prefix"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[ -d "$SRC_DIR/$XYCE_DIR" ] || die "run build.sh (stage fetch) first"
BISON_BIN="${BISON_DIR:-}"
if [ -z "$BISON_BIN" ] && [ -x /opt/homebrew/opt/bison/bin/bison ]; then BISON_BIN=/opt/homebrew/opt/bison/bin; fi
if [ -n "$BISON_BIN" ]; then export PATH="$BISON_BIN:$PATH"; fi
# A host build: no emsdk compilers.
unset CC CXX
mkdir -p "$N" "$PREFIX"

case "$(uname -s)" in
  Darwin) BLAS="-framework Accelerate"; LAPACK="-framework Accelerate" ;;
  *)      BLAS="blas"; LAPACK="lapack" ;;
esac

if [ ! -f "$PREFIX/lib/libamd.a" ]; then
  log "Native AMD"
  cmake -S "$SRC_DIR/$SUITESPARSE_DIR" -B "$N/amd" -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_INSTALL_PREFIX="$PREFIX" -DSUITESPARSE_ENABLE_PROJECTS="suitesparse_config;amd" \
    -DBUILD_SHARED_LIBS=OFF -DBUILD_STATIC_LIBS=ON -DSUITESPARSE_USE_OPENMP=OFF \
    -DSUITESPARSE_USE_CUDA=OFF -DSUITESPARSE_USE_FORTRAN=OFF -DSUITESPARSE_DEMOS=OFF \
    > "$N/amd.log" 2>&1 && ninja -C "$N/amd" -j "$JOBS" install >> "$N/amd.log" 2>&1 \
    || { tail -20 "$N/amd.log"; die "native AMD failed"; }
fi

if [ ! -f "$PREFIX/trilinos/lib/cmake/Trilinos/TrilinosConfig.cmake" ]; then
  log "Native Trilinos $TRILINOS_VERSION"
  cmake -S "$SRC_DIR/$TRILINOS_DIR" -B "$N/trilinos" -G Ninja \
    -C "$HERE/trilinos-wasm.cmake" -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_INSTALL_PREFIX="$PREFIX/trilinos" \
    -DTPL_BLAS_LIBRARIES="$BLAS" -DTPL_LAPACK_LIBRARIES="$LAPACK" \
    -DTPL_AMD_INCLUDE_DIRS="$PREFIX/include/suitesparse" \
    -DTPL_AMD_LIBRARIES="$PREFIX/lib/libamd.a;$PREFIX/lib/libsuitesparseconfig.a" \
    > "$N/trilinos-configure.log" 2>&1 || { tail -30 "$N/trilinos-configure.log"; die "native Trilinos configure failed"; }
  ninja -C "$N/trilinos" -j "$JOBS" install > "$N/trilinos-build.log" 2>&1 \
    || { grep -m3 -A8 'error:' "$N/trilinos-build.log"; die "native Trilinos build failed"; }
fi

log "Native Xyce $XYCE_VERSION"
# FlexLexer.h matching the host flex (see build.sh, stage "xyce").
FLEX_INC="$N/flex-include"
mkdir -p "$FLEX_INC"
cp "$SRC_DIR/$FLEX_DIR/src/FlexLexer.h" "$FLEX_INC/FlexLexer.h"
if flex --version | grep -q Apple; then
  sed -i.bak \
    -e 's/virtual int LexerInput( char\* buf, int max_size );/virtual size_t LexerInput( char* buf, size_t max_size );/' \
    -e 's/virtual void LexerOutput( const char\* buf, int size );/virtual void LexerOutput( const char* buf, size_t size );/' \
    "$FLEX_INC/FlexLexer.h"
  rm -f "$FLEX_INC/FlexLexer.h.bak"
fi
if [ ! -f "$N/xyce/build.ninja" ]; then
  cmake -S "$SRC_DIR/$XYCE_DIR" -B "$N/xyce" -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DTrilinos_ROOT="$PREFIX/trilinos" -DXyce_PLUGIN_SUPPORT=OFF -DXyce_TEST_BINARIES=OFF \
    -DXyce_USE_CURL=OFF -DXyce_USE_FFT=ON -DXyce_USE_BASICFFT=ON -DBUILD_SHARED_LIBS=OFF \
    -DBISON_EXECUTABLE="$(command -v bison)" -DFLEX_EXECUTABLE="$(command -v flex)" \
    -DFLEX_INCLUDE_DIR="$FLEX_INC" \
    > "$N/xyce-configure.log" 2>&1 || { tail -30 "$N/xyce-configure.log"; die "native Xyce configure failed"; }
fi
ninja -C "$N/xyce" -j "$JOBS" Xyce > "$N/xyce-build.log" 2>&1 \
  || { grep -m3 -A8 'error' "$N/xyce-build.log"; die "native Xyce build failed"; }
log "Done: $N/xyce/src/Xyce"
