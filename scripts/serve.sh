#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Serve the WASM build with correct MIME types. Usage: scripts/serve.sh [dir] [port]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dir="${1:-$root/build/wasm}"; port="${2:-8000}"
exec python3 "$root/web/deployment/devserver.py" --dir "$dir" --port "$port"
