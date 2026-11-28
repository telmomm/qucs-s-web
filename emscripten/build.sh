#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Configure and build the Qucs-S GUI for WebAssembly.
# Usage: emscripten/build.sh [Release|Debug]
# Env: BUILD_DIR (default build/wasm), JOBS (default: all cores; use 2-3 in a
#      4 GB Docker VM to avoid running out of memory).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/emscripten/environment.sh"

build_type="${1:-Release}"
case "$build_type" in
  Release|Debug|RelWithDebInfo|MinSizeRel) ;;
  *) echo "error: build type must be Release, Debug, RelWithDebInfo or MinSizeRel (got '$build_type')." >&2
     echo "hint: in zsh, '#' is not a comment unless 'setopt interactivecomments' is set." >&2
     exit 2 ;;
esac
build_dir="${BUILD_DIR:-$root/build/wasm}"
log_dir="$build_dir/logs"; mkdir -p "$log_dir"

emcc --version | head -1 | grep -q "$EMSDK_VERSION" \
  || { echo "error: emcc is not $EMSDK_VERSION" >&2; exit 1; }

# Call cmake with Qt's toolchain file directly: the kit's qt-cmake wrapper comes
# from a Windows-built archive (not executable, hard-coded C:/ paths).
cmake -S "$root" -B "$build_dir" -G Ninja \
  -DCMAKE_TOOLCHAIN_FILE="$QT_WASM_DIR/lib/cmake/Qt6/qt.toolchain.cmake" \
  -DCMAKE_BUILD_TYPE="$build_type" -DQT_HOST_PATH="$QT_HOST_PATH" 2>&1 | tee "$log_dir/configure.log"
cmake --build "$build_dir" --parallel ${JOBS:+"$JOBS"} 2>&1 | tee "$log_dir/build.log"

echo "Artefacts in $build_dir. Serve with scripts/serve.sh"
