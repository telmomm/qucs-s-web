#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Assemble octave-wasm (GNU Octave in a Web Worker) into dist/.
#
# Usage: octave-wasm/emscripten/build.sh [fetch|build|all]   (default: all)
#   fetch  download the pinned emscripten-forge package (octave.lock) into
#          build/cache and verify its SHA-256 (needs curl; run on the host
#          when the build itself runs in Docker, see scripts/docker-build.sh)
#   build  extract it, compile the driver side module and write dist/
#          (needs em++ of Emscripten $OCTAVE_EMSDK_VERSION, node, tar, bzip2)
#
# The Emscripten used for the driver is, in order: $OCTAVE_EMSDK (an emsdk
# directory), or the em++ on PATH. Its version must be OCTAVE_EMSDK_VERSION
# (3.1.73), the ABI of the prebuilt Octave; this is NOT the 4.0.7 of the Qt
# application (toolchain.lock), see octave.lock.
#
# Output (dist/, not versioned):
#   octave-cli.js, octave-cli.wasm    Octave main module (emscripten-forge)
#   qw_octave_driver.so               line-driven session (src/driver/)
#   octave-share.json, octave-share.bin   Octave function files (m/)
#   api/ runtime/                     JS API (src/, copied by stage-js.sh)
#   BUILDINFO.json                    versions and checksums

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"            # octave-wasm/
# shellcheck source=../octave.lock
source "$ROOT/octave.lock"

STEP="${1:-all}"
BUILD_DIR="$ROOT/build"
CACHE_DIR="$BUILD_DIR/cache"
PKG_DIR="$BUILD_DIR/pkg"
DIST_DIR="$ROOT/dist"
PKG="$CACHE_DIR/$OCTAVE_PKG_NAME"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }
sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

fetch() {
  mkdir -p "$CACHE_DIR"
  if [ ! -f "$PKG" ] || [ "$(sha256 "$PKG")" != "$OCTAVE_PKG_SHA256" ]; then
    log "Downloading $OCTAVE_PKG_NAME"
    curl -fL --retry 3 -o "$PKG.part" "$OCTAVE_PKG_URL"
    mv "$PKG.part" "$PKG"
  fi
  [ "$(sha256 "$PKG")" = "$OCTAVE_PKG_SHA256" ] || die "checksum mismatch for $PKG"
  log "Package OK: $OCTAVE_PKG_NAME ($OCTAVE_PKG_SHA256)"
}

build() {
  [ -f "$PKG" ] || die "missing $PKG: run '$0 fetch' first"
  [ "$(sha256 "$PKG")" = "$OCTAVE_PKG_SHA256" ] || die "checksum mismatch for $PKG"
  command -v node >/dev/null || die "node not found"

  EMXX="em++"
  if [ -n "${OCTAVE_EMSDK:-}" ]; then EMXX="$OCTAVE_EMSDK/upstream/emscripten/em++"; fi
  command -v "$EMXX" >/dev/null || [ -x "$EMXX" ] || die "em++ not found (set OCTAVE_EMSDK to an emsdk $OCTAVE_EMSDK_VERSION)"
  EM_VERSION="$("$EMXX" -dumpversion)"
  [ "$EM_VERSION" = "$OCTAVE_EMSDK_VERSION" ] \
    || die "the driver needs Emscripten $OCTAVE_EMSDK_VERSION (got $EM_VERSION); set OCTAVE_EMSDK"

  log "Extracting the package"
  rm -rf "$PKG_DIR"
  mkdir -p "$PKG_DIR"
  V="$OCTAVE_VERSION"
  MEMBERS=("bin/octave-cli-$V" bin/octave-cli.wasm "include/octave-$V" "share/octave/$V/m"
           "share/octave/$V/etc/built-in-docstrings" "share/octave/$V/etc/macros.texi"
           info/licenses info/recipe)
  if command -v bzip2 >/dev/null 2>&1; then
    tar -xjf "$PKG" -C "$PKG_DIR" "${MEMBERS[@]}"
  else
    # Some images (e.g. emscripten/emsdk) have no bzip2: use Python's.
    python3 - "$PKG" "$PKG_DIR" "${MEMBERS[@]}" <<'PY'
import sys, tarfile
pkg, dest, *members = sys.argv[1:]
with tarfile.open(pkg, "r:bz2") as t:
    sel = [m for m in t.getmembers() if any(m.name == x or m.name.startswith(x + "/") for x in members)]
    t.extractall(dest, members=sel)
PY
  fi

  log "Driver side module (em++ $EM_VERSION)"
  mkdir -p "$BUILD_DIR/driver"
  EMSDK_ROOT="$(cd "$(dirname "$(command -v "$EMXX")")/.." && pwd)"
  "$EMXX" -O2 -fPIC -fexceptions -std=gnu++17 -DNDEBUG -Wno-deprecated-declarations \
    -ffile-prefix-map="$ROOT"=/octave-wasm -ffile-prefix-map="$EMSDK_ROOT"=/emsdk \
    -I"$PKG_DIR/include/octave-$V" -I"$PKG_DIR/include/octave-$V/octave" \
    -sSIDE_MODULE=1 \
    -o "$BUILD_DIR/driver/qw_octave_driver.so" "$ROOT/src/driver/qw_octave_driver.cc"

  log "Assembling $DIST_DIR"
  rm -rf "$DIST_DIR"
  mkdir -p "$DIST_DIR"
  cp "$PKG_DIR/bin/octave-cli-$V" "$DIST_DIR/octave-cli.js"
  cp "$PKG_DIR/bin/octave-cli.wasm" "$DIST_DIR/octave-cli.wasm"
  cp "$BUILD_DIR/driver/qw_octave_driver.so" "$DIST_DIR/"
  node "$HERE/pack-share.mjs" "$PKG_DIR" "$DIST_DIR" "share/octave/$V/m" \
    "share/octave/$V/etc/built-in-docstrings" "share/octave/$V/etc/macros.texi"
  mkdir -p "$DIST_DIR/licenses"
  cp -R "$PKG_DIR/info/licenses/." "$DIST_DIR/licenses/"
  # Corresponding source: the recipe (build script + patches) that built
  # the package; the Octave tarball is OCTAVE_SOURCE_URL (octave.lock).
  mkdir -p "$DIST_DIR/recipe"
  cp -R "$PKG_DIR/info/recipe/." "$DIST_DIR/recipe/"
  cp "$ROOT/octave.lock" "$ROOT/src/driver/qw_octave_driver.cc" "$DIST_DIR/recipe/"
  sh "$HERE/stage-js.sh" "$DIST_DIR"

  WASM_SHA="$(sha256 "$DIST_DIR/octave-cli.wasm")"
  WASM_SIZE="$(wc -c < "$DIST_DIR/octave-cli.wasm" | tr -d ' ')"
  WASM_GZ="$(gzip -6 -c "$DIST_DIR/octave-cli.wasm" | wc -c | tr -d ' ')"
  SHARE_SIZE="$(wc -c < "$DIST_DIR/octave-share.bin" | tr -d ' ')"
  SHARE_GZ="$(gzip -6 -c "$DIST_DIR/octave-share.bin" | wc -c | tr -d ' ')"
  DRIVER_SHA="$(sha256 "$DIST_DIR/qw_octave_driver.so")"
  cat > "$DIST_DIR/BUILDINFO.json" <<EOF
{
  "octave": "$OCTAVE_VERSION",
  "package": "$OCTAVE_PKG_NAME",
  "packageSha256": "$OCTAVE_PKG_SHA256",
  "driverEmscripten": "$EM_VERSION",
  "driverSha256": "$DRIVER_SHA",
  "features": { "fftw": false, "graphics": false, "readline": false, "threads": false },
  "wasmSha256": "$WASM_SHA",
  "wasmBytes": $WASM_SIZE,
  "wasmGzipBytes": $WASM_GZ,
  "shareBytes": $SHARE_SIZE,
  "shareGzipBytes": $SHARE_GZ
}
EOF
  log "Done: octave-cli.wasm $WASM_SIZE bytes ($WASM_GZ gzip), function files $SHARE_SIZE bytes ($SHARE_GZ gzip)"
}

case "$STEP" in
  fetch) fetch ;;
  build) build ;;
  all) fetch; build ;;
  *) die "usage: $0 [fetch|build|all]" ;;
esac
