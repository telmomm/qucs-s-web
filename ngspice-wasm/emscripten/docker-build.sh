#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Run emscripten/build.sh inside the official Emscripten image pinned in
# ngspice.lock (no emsdk download at build time; the image already has it).
#
# Usage: ngspice-wasm/emscripten/docker-build.sh
# Environment:
#   JOBS=2                parallel jobs (the default Docker VM may have 4 GB)
#   NGW_DOCKER_IMAGE=...  override the image (default: by host architecture)
#   NGW_BUILD_DIR / NGW_DIST_DIR   paths relative to ngspice-wasm/
#                         (default: build-docker/ and dist/)

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
# shellcheck source=../ngspice.lock
source "$ROOT/ngspice.lock"

case "$(uname -m)" in
  arm64|aarch64) DEFAULT_IMAGE="$DOCKER_IMAGE_ARM64" ;;
  *)             DEFAULT_IMAGE="$DOCKER_IMAGE_AMD64" ;;
esac
IMAGE="${NGW_DOCKER_IMAGE:-$DEFAULT_IMAGE}"
BUILD_REL="${NGW_BUILD_DIR:-build-docker}"
DIST_REL="${NGW_DIST_DIR:-dist}"

echo "==> docker image $IMAGE, jobs ${JOBS:-2}"
docker image inspect "$IMAGE" >/dev/null 2>&1 || docker pull "$IMAGE"

# Runs as root inside the container (the image's emsdk cache is root-owned),
# then hands the outputs back to the calling user.
docker run --rm \
  -v "$ROOT:/ngspice-wasm" \
  -w /ngspice-wasm \
  -e JOBS="${JOBS:-2}" \
  -e NGW_OPT="${NGW_OPT:--O2}" \
  -e NGW_CLEAN="${NGW_CLEAN:-1}" \
  -e NGW_BUILD_DIR="/ngspice-wasm/$BUILD_REL" \
  -e NGW_DIST_DIR="/ngspice-wasm/$DIST_REL" \
  -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
  "$IMAGE" \
  bash -c 'emscripten/build.sh; status=$?;
           chown -R "$HOST_UID:$HOST_GID" "$NGW_BUILD_DIR" "$NGW_DIST_DIR" upstream 2>/dev/null || true;
           exit $status'
