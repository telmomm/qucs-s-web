#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Canonical build: build the Docker image (if needed) and compile Qucs-S Web
# inside it. Output: build/wasm-docker/ (or $BUILD_DIR).
#
# Usage: scripts/docker-build.sh [Release|Debug]
# Env:   JOBS (default 3, safe for a 4 GB Docker Desktop VM)
#        IMAGE (default qucs-s-web-build)
#        REBUILD_IMAGE=1 to force "docker build"
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
image="${IMAGE:-qucs-s-web-build}"
jobs="${JOBS:-3}"
build_type="${1:-Release}"
mkdir -p "$root/build/logs"

if [[ "${REBUILD_IMAGE:-0}" == 1 ]] || ! docker image inspect "$image" >/dev/null 2>&1; then
  echo "==> Building image $image (log: build/logs/docker-image.log)"
  docker build -t "$image" -f "$root/docker/Dockerfile" "$root" > "$root/build/logs/docker-image.log" 2>&1 \
    || { tail -20 "$root/build/logs/docker-image.log"; exit 1; }
fi

echo "==> Toolchain check inside the image"
docker run --rm "$image" bash -c '
  set -e
  source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1
  emcc --version | head -1
  "$EMSDK/upstream/bin/wasm-opt" --version
  moc=$(ls -d /opt/Qt/*/gcc_*/libexec/moc | head -1)
  "$moc" --version'

echo "==> Applying patches"
"$root/scripts/apply-patches.sh"

echo "==> Building ($build_type, JOBS=$jobs) → build/wasm-docker"
docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" \
  -e BUILD_DIR=/src/build/wasm-docker -e JOBS="$jobs" \
  "$image" ./emscripten/build.sh "$build_type"

echo "==> Done. Serve with: scripts/serve.sh build/wasm-docker"
