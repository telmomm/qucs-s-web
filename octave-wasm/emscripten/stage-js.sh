#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Copy the JS API into dist/ next to the Octave module, keeping the src/
# layout so relative imports and default URLs work:
#   dist/octave-cli.js, dist/octave-cli.wasm, dist/qw_octave_driver.so, ...
#   dist/api/*.mjs, dist/runtime/worker.js
# Usage: stage-js.sh [DIST_DIR]   (default: octave-wasm/dist)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="${1:-$ROOT/dist}"
mkdir -p "$DIST/api" "$DIST/runtime"
cp "$ROOT/src/api/"*.mjs "$DIST/api/"
cp "$ROOT/src/runtime/"*.js "$DIST/runtime/"
