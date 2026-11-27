#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Configure and build the Qucs-S GUI for WebAssembly.
# Usage: emscripten/build.sh [Release|Debug]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/emscripten/environment.sh"

build_type="${1:-Release}"
build_dir="$root/build/wasm"
log_dir="$root/build/logs"; mkdir -p "$log_dir"

emcc --version | head -1 | grep -q "$EMSDK_VERSION" \
  || { echo "error: emcc is not $EMSDK_VERSION" >&2; exit 1; }

qt-cmake -S "$root" -B "$build_dir" -G Ninja \
  -DCMAKE_BUILD_TYPE="$build_type" 2>&1 | tee "$log_dir/configure.log"
cmake --build "$build_dir" --parallel 2>&1 | tee "$log_dir/build.log"

echo "Artefacts in $build_dir. Serve with scripts/serve.sh"
