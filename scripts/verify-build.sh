#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Check tool versions against toolchain.lock and, if present, build artefacts.
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/toolchain.lock"
# shellcheck source=../emscripten/environment.sh
source "$root/emscripten/environment.sh" >/dev/null 2>&1 || true
fail=0
check() { if eval "$2" >/dev/null 2>&1; then echo "ok   $1"; else echo "FAIL $1"; fail=1; fi; }

check "submodule at $QUCS_S_COMMIT" "[[ \$(git -C '$root/upstream/qucs_s' rev-parse HEAD) == '$QUCS_S_COMMIT' ]]"
check "emcc $EMSDK_VERSION" "emcc --version | head -1 | grep -q '$EMSDK_VERSION'"
check "Qt $QT_VERSION WASM kit" "test -f '${QT_WASM_DIR:-}/lib/cmake/Qt6/qt.toolchain.cmake'"
check "host Qt $QT_VERSION" "test -d '${QT_HOST_PATH:-}'"
check "cmake present" "command -v cmake"
check "ninja present" "command -v ninja"
build_dir="${BUILD_DIR:-$root/build/wasm}"
if [[ -d "$build_dir" ]]; then
  for f in qucs-s.html qucs-s.js qucs-s.wasm qucs-s.data qtloader.js; do
    check "artefact $f" "test -s '$build_dir/$f'"
  done
fi
exit $fail
