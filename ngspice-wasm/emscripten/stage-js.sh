#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Copy the JS API into dist/ next to the Emscripten module, keeping the
# src/ directory layout so relative imports and default URLs work:
#   dist/ngspice.mjs, dist/ngspice.wasm        (from build.sh)
#   dist/api/*.mjs, dist/runtime/*.mjs, dist/filesystem/*.mjs
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for d in api runtime filesystem; do
  mkdir -p "$ROOT/dist/$d"
  cp "$ROOT/src/$d/"*.mjs "$ROOT/dist/$d/"
done
