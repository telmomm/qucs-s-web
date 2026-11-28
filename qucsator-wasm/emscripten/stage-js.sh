#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Copy the JS API into dist/ next to the Emscripten module, keeping the
# src/ directory layout so relative imports and default URLs work:
#   dist/qucsator.mjs, dist/qucsator.wasm        (from build.sh)
#   dist/api/*.mjs, dist/runtime/*.mjs, dist/filesystem/*.mjs
# Usage: stage-js.sh [DIST_DIR]   (default: qucsator-wasm/dist)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="${1:-$ROOT/dist}"
for d in api runtime filesystem; do
  mkdir -p "$DIST/$d"
  cp "$ROOT/src/$d/"*.mjs "$DIST/$d/"
done
