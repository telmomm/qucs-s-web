#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Serve the WASM build with correct MIME types. Usage: scripts/serve.sh [dir] [port]
# Set HOST=0.0.0.0 to reach it from other machines on the LAN (default: localhost only).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dir="${1:-$root/build/wasm}"; port="${2:-8000}"
if [[ ! "$port" =~ ^[0-9]+$ ]]; then
  echo "error: port must be a number (got '$port')." >&2
  echo "hint: in zsh, '#' is not a comment unless 'setopt interactivecomments' is set." >&2
  exit 2
fi
[[ -f "$dir/qucs-s.html" ]] || { echo "error: no qucs-s.html in $dir (build first)" >&2; exit 1; }
exec python3 "$root/web/deployment/devserver.py" --dir "$dir" --port "$port" --host "${HOST:-127.0.0.1}"
