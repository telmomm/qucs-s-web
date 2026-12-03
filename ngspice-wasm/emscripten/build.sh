#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Build ngspice for WebAssembly (single-threaded, batch mode, ES module).
#
# Usage:
#   source ~/emsdk/emsdk_env.sh     # Emscripten 4.0.7 must be active
#   ngspice-wasm/emscripten/build.sh
#
# Environment:
#   JOBS=2            parallel make jobs (default 2; the Docker VM has 4 GB)
#   NGW_OPT=-O2       optimisation level for compile and link
#   NGW_CLEAN=1       remove the build tree first (default 1)
#   NGW_ALLOW_EMSDK_MISMATCH=1   build with another Emscripten version
#   NGW_BUILD_DIR, NGW_DIST_DIR  override build/ and dist/
#   CC_FOR_BUILD=cc   host C compiler for cmpp (XSPICE code model preprocessor)
#
# Outputs (ngspice-wasm/dist/, gitignored):
#   ngspice.mjs, ngspice.wasm     Emscripten module (factory createNgspiceModule)
#   api/ runtime/ filesystem/     JS API (client, worker, engine core)
#   BUILDINFO.json                versions, flags and checksums

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"            # ngspice-wasm/
# shellcheck source=../ngspice.lock
source "$ROOT/ngspice.lock"

JOBS="${JOBS:-2}"
NGW_OPT="${NGW_OPT:--O2}"
NGW_CLEAN="${NGW_CLEAN:-1}"

UPSTREAM_DIR="$ROOT/upstream"
BUILD_DIR="${NGW_BUILD_DIR:-$ROOT/build}"
SRC_DIR="$BUILD_DIR/ngspice-$NGSPICE_VERSION"
OBJ_DIR="$BUILD_DIR/obj"
DIST_DIR="${NGW_DIST_DIR:-$ROOT/dist}"
TARBALL="$UPSTREAM_DIR/ngspice-$NGSPICE_VERSION.tar.gz"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# --- 1. Toolchain check ---------------------------------------------------------
# Without an activated environment, fall back to an emsdk checkout given by
# $EMSDK (default ~/emsdk) without sourcing emsdk_env.sh.
if ! command -v emcc >/dev/null 2>&1; then
  EMSDK="${EMSDK:-$HOME/emsdk}"
  if [ -x "$EMSDK/upstream/emscripten/emcc" ]; then
    export PATH="$EMSDK/upstream/emscripten:$PATH"
    export EM_CONFIG="${EM_CONFIG:-$EMSDK/.emscripten}"
    for n in "$EMSDK"/node/*/bin; do [ -d "$n" ] && export PATH="$PATH:$n"; done
  fi
fi
command -v emcc >/dev/null || die "emcc not found: run 'source ~/emsdk/emsdk_env.sh' first"
EMCC_VERSION="$(emcc -dumpversion)"
if [ "$EMCC_VERSION" != "$EMSDK_VERSION" ]; then
  if [ "${NGW_ALLOW_EMSDK_MISMATCH:-0}" = 1 ]; then
    echo "warning: Emscripten $EMCC_VERSION, pinned $EMSDK_VERSION" >&2
  else
    die "Emscripten $EMCC_VERSION found, $EMSDK_VERSION pinned (ngspice.lock)"
  fi
fi
log "Emscripten $EMCC_VERSION, ngspice $NGSPICE_VERSION, jobs $JOBS, opt $NGW_OPT"

# Host C compiler for cmpp, the XSPICE code model preprocessor.
CC_FOR_BUILD="${CC_FOR_BUILD:-cc}"
HOSTCC_TMP="$(mktemp -d)"
printf 'int main(void) { return 0; }\n' > "$HOSTCC_TMP/t.c"
$CC_FOR_BUILD "$HOSTCC_TMP/t.c" -o "$HOSTCC_TMP/t" >/dev/null 2>&1 && "$HOSTCC_TMP/t" \
  || { rm -rf "$HOSTCC_TMP"; die "host C compiler '$CC_FOR_BUILD' cannot build a program (needed for cmpp; set CC_FOR_BUILD, or SDKROOT on macOS)"; }
rm -rf "$HOSTCC_TMP"

# --- 2. Fetch and verify the pinned source ------------------------------------------
mkdir -p "$UPSTREAM_DIR"
if [ ! -f "$TARBALL" ]; then
  log "Downloading $NGSPICE_TARBALL_URL"
  curl -fL --retry 3 -o "$TARBALL.part" "$NGSPICE_TARBALL_URL"
  mv "$TARBALL.part" "$TARBALL"
fi
GOT_SHA="$(sha256 "$TARBALL")"
[ "$GOT_SHA" = "$NGSPICE_TARBALL_SHA256" ] \
  || die "checksum mismatch for $TARBALL: got $GOT_SHA, want $NGSPICE_TARBALL_SHA256"
log "Source verified (sha256 $GOT_SHA)"

# --- 3. Extract and patch -------------------------------------------------------------
if [ "$NGW_CLEAN" = 1 ]; then rm -rf "$BUILD_DIR"; fi
mkdir -p "$BUILD_DIR"
if [ ! -d "$SRC_DIR" ]; then
  tar -xzf "$TARBALL" -C "$BUILD_DIR"
  for p in "$ROOT"/patches/*.patch; do
    [ -e "$p" ] || continue
    log "Applying $(basename "$p")"
    patch -d "$SRC_DIR" -p1 --forward --batch < "$p"
  done
fi

# --- 4. Configure -----------------------------------------------------------------
# Batch-mode console program only:
#   no X11, readline, editline, OpenMP or FFTW (not available / not needed);
#   OSDI needs dlopen() of native Verilog-A models: disabled
#   (docs/LIMITATIONS.md).
# XSPICE is enabled; its code models are linked statically (step 6 and
# src/bindings/codemodels.c) because there is no dlopen() either. The code
# model preprocessor cmpp is built with the host compiler (CC_FOR_BUILD).
# --prefix=/ngspice fixes the compiled-in path of spinit, which is embedded
# into the module at /ngspice/share/ngspice/scripts/spinit.
# Reproducibility across build hosts (docs/BUILDING.md):
#  - -ffile-prefix-map strips the build and emsdk paths;
#  - -fno-builtin-log10: clang constant-folds log10() of constants with the
#    *build host's* libm, and macOS and glibc differ by 1 ulp for
#    log10(4/3) (src/frontend/plotting/grid.c). The wasm calls libm at run
#    time anyway, so this costs nothing.
EMSDK_ROOT="$(cd "$(dirname "$(command -v emcc)")/../.." && pwd)"
COMMON_CFLAGS="$NGW_OPT -DNGSPICE_WASM_SANDBOX -DNGSPICE_WASM_STATIC_CM -fno-builtin-log10 -ffile-prefix-map=$SRC_DIR=/ngspice-src -ffile-prefix-map=$OBJ_DIR=/ngspice-obj -ffile-prefix-map=$EMSDK_ROOT=/emsdk"
mkdir -p "$OBJ_DIR"
if [ ! -f "$OBJ_DIR/config.status" ]; then
  log "Configuring"
  # Explicit cross-compilation: configure must not try to run test
  # programs (that works on some hosts and not in the Docker image, which
  # would make the two builds configure differently).
  (cd "$OBJ_DIR" && emconfigure "$SRC_DIR/configure" \
      --host=wasm32-unknown-emscripten \
      --build="$("$SRC_DIR/config.guess")" \
      --prefix=/ngspice \
      --disable-debug \
      --disable-openmp \
      --enable-xspice \
      --disable-osdi \
      --disable-shared --enable-static \
      --without-x \
      --with-readline=no \
      --with-editline=no \
      --with-fftw3=no \
      CFLAGS="$COMMON_CFLAGS" \
      CXXFLAGS="$COMMON_CFLAGS" \
      CC_FOR_BUILD="$CC_FOR_BUILD" \
      CFLAGS_FOR_BUILD="-O2" \
      ac_cv_header__proc_meminfo=no \
      ac_cv_prog_lex_yytext_pointer=yes \
      > "$BUILD_DIR/configure.log" 2>&1) \
    || { tail -40 "$BUILD_DIR/configure.log"; die "configure failed (see $BUILD_DIR/configure.log)"; }
  # Host-independent results (see docs/BUILDING.md, "Reproducibility"):
  #  - /proc/meminfo is probed on the *build* machine; the wasm has none.
  #  - YYTEXT_POINTER depends on the host flex; the tarball's pre-generated
  #    scanners use `char *yytext`.
  #  - the build date would differ between hosts (and GNU vs BSD date).
  # (configure ignores the yytext cache variable when no lex is installed,
  # so both values are also fixed in config.h.)
  sed -i.bak \
    -e 's/^#define NGSPICEBUILDDATE .*/#define NGSPICEBUILDDATE ""/' \
    -e 's|^/\* #undef YYTEXT_POINTER \*/|#define YYTEXT_POINTER 1|' \
    "$OBJ_DIR/src/include/ngspice/config.h"
  rm -f "$OBJ_DIR/src/include/ngspice/config.h.bak"
  # Code model makefile (src/xspice/icm/makedefs): the upstream link step
  # makes .cm shared libraries with host-specific flags (-bundle on macOS,
  # -shared elsewhere). Make it a relocatable link everywhere: the .cm files
  # are not used (step 6 links the objects), but must build the same way on
  # every host. -fPIC is not needed for objects linked into the program.
  cat >> "$OBJ_DIR/src/xspice/icm/makedefs" <<'EOF_MAKEDEFS'

# ngspice-wasm (emscripten/build.sh): code models are linked statically.
EXTRA_CFLAGS = -Wshadow
LDFLAGS = -r
EOF_MAKEDEFS
  # Icarus Verilog co-simulation (src/xspice/verilog): two libtool shared
  # libraries that an external simulator loads; they cannot be built
  # without shared-library support and are of no use in a browser.
  sed -i.bak 's/^pkglib_LTLIBRARIES = .*/pkglib_LTLIBRARIES =/' "$OBJ_DIR/src/xspice/verilog/Makefile"
  rm -f "$OBJ_DIR/src/xspice/verilog/Makefile.bak"
fi

# --- 5. Compile -------------------------------------------------------------------
log "Compiling (make -j$JOBS)"
# cmpp=: the code model makefile runs `cmpp -p` to read its lists; use the
# host-built cmpp, not the WebAssembly one.
# ngspice_LDFLAGS: this default link of src/ngspice is replaced in step 6;
# it cannot resolve ngw_static_codemodel (patch 0004) yet, because the code
# model tables are built from this make's output.
CMPP_HOST="$OBJ_DIR/src/xspice/cmpp/build/cmpp"
(cd "$OBJ_DIR" && emmake make -j"$JOBS" cmpp="$CMPP_HOST" \
    ngspice_LDFLAGS=-sERROR_ON_UNDEFINED_SYMBOLS=0 > "$BUILD_DIR/make.log" 2>&1) \
  || { tail -60 "$BUILD_DIR/make.log"; die "make failed (see $BUILD_DIR/make.log)"; }

# --- 6. Final link as an ES module --------------------------------------------------
# Relink src/ngspice with our flags instead of the default Emscripten program.
log "Linking ngspice.mjs"
emcc $NGW_OPT -c "$ROOT/src/bindings/sandbox.c" -o "$OBJ_DIR/src/ngw_sandbox.o"

# Static XSPICE code models (docs/LIMITATIONS.md, patch 0004). The objects
# are the ones the upstream code model makefile compiled in step 5; each
# library also gets its device/node-type table (codemodel_lib.c compiled
# against that library's cmpp-generated cminfo.h/udninfo.h) and
# codemodels.c holds the lookup used by load_opus().
ICM_DIR="$OBJ_DIR/src/xspice/icm"
CM_LIBS="spice2poly digital analog xtradev xtraevt table tlines"
CM_INCLUDES="-I$OBJ_DIR/src/include -I$SRC_DIR/src/include -I$ROOT/src/bindings"
CM_OBJS=()
for cm in $CM_LIBS; do
  [ -f "$ICM_DIR/$cm/cminfo.h" ] || die "code model library $cm was not generated (see $BUILD_DIR/make.log)"
  emcc $COMMON_CFLAGS $CM_INCLUDES -I"$ICM_DIR/$cm" -DNGW_CM_LIB="$cm" \
      -c "$ROOT/src/bindings/codemodel_lib.c" -o "$ICM_DIR/ngw_cm_$cm.o"
  CM_OBJS+=("$ICM_DIR/ngw_cm_$cm.o")
  # Model and node-type objects, in the order of modpath.lst/udnpath.lst.
  for d in $("$CMPP_HOST" -p "$SRC_DIR/src/xspice/icm/$cm/modpath.lst"); do
    CM_OBJS+=("$ICM_DIR/$cm/$d/cfunc.o" "$ICM_DIR/$cm/$d/ifspec.o")
  done
  for d in $("$CMPP_HOST" -p "$SRC_DIR/src/xspice/icm/$cm/udnpath.lst"); do
    CM_OBJS+=("$ICM_DIR/$cm/$d/udnfunc.o")
  done
done
CM_OBJS+=("$ICM_DIR/tline_common.o" "$ICM_DIR/msline_common.o")
for o in "${CM_OBJS[@]}"; do [ -f "$o" ] || die "missing code model object $o"; done
rm -f "$ICM_DIR/libngwcm.a"
# q (append): many members share a name (cfunc.o, ifspec.o).
emar qcs "$ICM_DIR/libngwcm.a" "${CM_OBJS[@]}"
emcc $COMMON_CFLAGS $CM_INCLUDES -c "$ROOT/src/bindings/codemodels.c" -o "$ICM_DIR/ngw_codemodels.o"
CM_COUNT="$(grep -c . "$ICM_DIR"/*/cminfo.h | awk -F: '{n+=$2} END {print n}')"

# ngw_sandbox.o replaces libc's system()/popen(): object files are always
# linked, so its definitions win over the archive members.
NGW_LDFLAGS=(
  "$OBJ_DIR/src/ngw_sandbox.o"
  "$ICM_DIR/ngw_codemodels.o"
  "$ICM_DIR/libngwcm.a"
  "$NGW_OPT"
  -sMODULARIZE=1
  -sEXPORT_ES6=1
  -sEXPORT_NAME=createNgspiceModule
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
  --embed-file "$OBJ_DIR/src/spinit@/ngspice/share/ngspice/scripts/spinit"
)
rm -f "$OBJ_DIR/src/ngspice" "$OBJ_DIR/src/ngspice.wasm"
(cd "$OBJ_DIR/src" && emmake make ngspice \
    LDFLAGS="${NGW_LDFLAGS[*]}" \
    >> "$BUILD_DIR/make.log" 2>&1) \
  || { tail -40 "$BUILD_DIR/make.log"; die "final link failed (see $BUILD_DIR/make.log)"; }

# --- 7. Assemble dist/ ------------------------------------------------------------
log "Assembling $DIST_DIR"
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"
cp "$OBJ_DIR/src/ngspice" "$DIST_DIR/ngspice.mjs"
cp "$OBJ_DIR/src/ngspice.wasm" "$DIST_DIR/ngspice.wasm"
sh "$HERE/stage-js.sh" "$DIST_DIR"

WASM_SHA="$(sha256 "$DIST_DIR/ngspice.wasm")"
WASM_SIZE="$(wc -c < "$DIST_DIR/ngspice.wasm" | tr -d ' ')"
WASM_GZ="$(gzip -9 -c "$DIST_DIR/ngspice.wasm" | wc -c | tr -d ' ')"
PATCHES_SHA="$(cat "$ROOT"/patches/*.patch | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
# The build script and the linked-in sources (sandbox, static code models):
# scripts/docker-build.sh rebuilds when they change. C collation, so that
# every host lists the files in the same order.
BUILD_SHA="$(LC_ALL=C; cat "$ROOT/emscripten/build.sh" "$ROOT"/src/bindings/*.[ch] | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
cat > "$DIST_DIR/BUILDINFO.json" <<EOF
{
  "ngspice": "$NGSPICE_VERSION",
  "ngspiceCommit": "$NGSPICE_GIT_COMMIT",
  "tarballSha256": "$NGSPICE_TARBALL_SHA256",
  "patchesSha256": "$PATCHES_SHA",
  "buildSha256": "$BUILD_SHA",
  "emscripten": "$EMCC_VERSION",
  "optimisation": "$NGW_OPT",
  "features": { "xspice": true, "osdi": false, "klu": true, "threads": false },
  "codeModels": { "libraries": "$CM_LIBS", "models": $CM_COUNT, "linking": "static" },
  "wasmSha256": "$WASM_SHA",
  "wasmBytes": $WASM_SIZE,
  "wasmGzipBytes": $WASM_GZ
}
EOF
log "Done: ngspice.wasm $WASM_SIZE bytes ($WASM_GZ gzip -9), sha256 $WASM_SHA"
