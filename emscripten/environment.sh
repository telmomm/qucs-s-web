#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Source me: sets up emsdk + Qt WASM paths from toolchain.lock.
_root="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/.." && pwd)"
# shellcheck source=../toolchain.lock
source "$_root/toolchain.lock"

export EMSDK="${EMSDK:-$HOME/emsdk}"
export QT_ROOT="${QT_ROOT:-$HOME/Qt}"
export QT_WASM_DIR="$QT_ROOT/$QT_VERSION/$QT_WASM_ARCH"
# Host Qt (moc/rcc/uic/lrelease) of the same version.
case "$(uname -s)" in
  Darwin) export QT_HOST_PATH="${QT_HOST_PATH:-$QT_ROOT/$QT_VERSION/macos}" ;;
  *) case "$(uname -m)" in
       aarch64|arm64) export QT_HOST_PATH="${QT_HOST_PATH:-$QT_ROOT/$QT_VERSION/gcc_arm64}" ;;
       *)             export QT_HOST_PATH="${QT_HOST_PATH:-$QT_ROOT/$QT_VERSION/gcc_64}" ;;
     esac ;;
esac

if [[ -f "$EMSDK/emsdk_env.sh" ]]; then
  # shellcheck disable=SC1091
  source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1
else
  echo "warning: emsdk not found at $EMSDK" >&2
fi
export PATH="$QT_WASM_DIR/bin:$PATH"
