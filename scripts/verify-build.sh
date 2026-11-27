#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Check tool versions against toolchain.lock and, if present, build artefacts.
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/toolchain.lock"
fail=0
check() { if eval "$2" >/dev/null 2>&1; then echo "ok   $1"; else echo "FAIL $1"; fail=1; fi; }

check "submodule at $QUCS_S_COMMIT" "[[ \$(git -C '$root/upstream/qucs_s' rev-parse HEAD) == '$QUCS_S_COMMIT' ]]"
check "emcc $EMSDK_VERSION" "emcc --version | head -1 | grep -q '$EMSDK_VERSION'"
check "qt-cmake present" "command -v qt-cmake"
check "cmake present" "command -v cmake"
check "ninja present" "command -v ninja"
if [[ -d "$root/build/wasm" ]]; then
  check "qucs-s.wasm built" "ls '$root'/build/wasm/**/qucs-s.wasm '$root'/build/wasm/qucs-s.wasm 2>/dev/null | grep -q wasm"
fi
exit $fail
