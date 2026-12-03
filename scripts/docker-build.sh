#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Canonical build: build the Docker image (if needed) and compile Qucs-S Web
# inside it. Output: build/wasm-docker/ (or $BUILD_DIR).
#
# Usage: scripts/docker-build.sh [Release|Debug]
# Env:   JOBS (default 3, safe for a 4 GB Docker Desktop VM)
#        REBUILD_NGSPICE=1 to force rebuilding ngspice-wasm
#        REBUILD_OCTAVE=1 / SKIP_OCTAVE=1 for octave-wasm
#        IMAGE (default qucs-s-web-build)
#        REBUILD_IMAGE=1 to force "docker build"
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
image="${IMAGE:-qucs-s-web-build}"
jobs="${JOBS:-3}"
build_type="${1:-Release}"
case "$build_type" in
  Release|Debug|RelWithDebInfo|MinSizeRel) ;;
  *) echo "error: build type must be Release, Debug, RelWithDebInfo or MinSizeRel (got '$build_type')." >&2
     echo "hint: in zsh, '#' is not a comment unless 'setopt interactivecomments' is set." >&2
     exit 2 ;;
esac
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

# ngspice-wasm (in-browser simulation engine). The pinned tarball is fetched
# on the host (network inside Docker Desktop builds proved unreliable, E10)
# and verified against ngspice-wasm/ngspice.lock; then built in the image.
ngw="$root/ngspice-wasm"
# shellcheck source=../ngspice-wasm/ngspice.lock
source "$ngw/ngspice.lock"
tarball="$ngw/upstream/ngspice-$NGSPICE_VERSION.tar.gz"
if [[ ! -f "$tarball" ]]; then
  echo "==> Downloading ngspice-$NGSPICE_VERSION"
  mkdir -p "$ngw/upstream"
  curl -fL --retry 3 -o "$tarball.part" "$NGSPICE_TARBALL_URL" && mv "$tarball.part" "$tarball"
fi
if command -v sha256sum >/dev/null; then
  got="$(sha256sum "$tarball" | cut -d' ' -f1)"
else
  got="$(shasum -a 256 "$tarball" | cut -d' ' -f1)"
fi
[[ "$got" == "$NGSPICE_TARBALL_SHA256" ]] || { echo "checksum mismatch for $tarball" >&2; exit 1; }
# Rebuild when the pinned commit, the patch series or the build script and
# linked-in sources (src/bindings: sandbox, static XSPICE code models) changed.
patches_sha="$(cat "$ngw"/patches/*.patch | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
ngw_build_sha="$(LC_ALL=C; cat "$ngw/emscripten/build.sh" "$ngw"/src/bindings/*.[ch] | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
if [[ "${REBUILD_NGSPICE:-0}" == 1 ]] \
   || ! grep -q "\"ngspiceCommit\": \"$NGSPICE_GIT_COMMIT\"" "$ngw/dist/BUILDINFO.json" 2>/dev/null \
   || ! grep -q "\"patchesSha256\": \"$patches_sha\"" "$ngw/dist/BUILDINFO.json" 2>/dev/null \
   || ! grep -q "\"buildSha256\": \"$ngw_build_sha\"" "$ngw/dist/BUILDINFO.json" 2>/dev/null; then
  echo "==> Building ngspice-wasm $NGSPICE_VERSION (JOBS=$jobs)"
  docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" -e JOBS="$jobs" \
    "$image" bash -c 'source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1 && ./ngspice-wasm/emscripten/build.sh'
else
  echo "==> ngspice-wasm $NGSPICE_VERSION already built (REBUILD_NGSPICE=1 to force)"
fi

# qucsator-wasm (Qucsator-RF). Its source is a nested submodule of upstream
# Qucs-S: fetch it on the host (the image has no git), then build in the image.
qw="$root/qucsator-wasm"
# shellcheck source=../qucsator-wasm/qucsator.lock
source "$qw/qucsator.lock"
if [[ ! -f "$root/upstream/qucs_s/qucsator_rf/src/CMakeLists.txt" ]]; then
  echo "==> Fetching the qucsator_rf submodule"
  git -C "$root/upstream/qucs_s" submodule update --init --depth 1 qucsator_rf
fi
qw_got="$(git -C "$root/upstream/qucs_s/qucsator_rf" rev-parse HEAD)"
[[ "$qw_got" == "$QUCSATOR_COMMIT" ]] || { echo "qucsator_rf is at $qw_got, qucsator.lock pins $QUCSATOR_COMMIT" >&2; exit 1; }
qw_patches_sha="$(cat "$qw"/patches/*.patch | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
if [[ "${REBUILD_QUCSATOR:-0}" == 1 ]] \
   || ! grep -q "\"qucsatorCommit\": \"$QUCSATOR_COMMIT\"" "$qw/dist/BUILDINFO.json" 2>/dev/null \
   || ! grep -q "\"patchesSha256\": \"$qw_patches_sha\"" "$qw/dist/BUILDINFO.json" 2>/dev/null; then
  echo "==> Building qucsator-wasm $QUCSATOR_VERSION (JOBS=$jobs)"
  docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" -e JOBS="$jobs" -e QW_SKIP_GIT_CHECK=1 \
    "$image" bash -c 'source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1 && ./qucsator-wasm/emscripten/build.sh'
else
  echo "==> qucsator-wasm $QUCSATOR_VERSION already built (REBUILD_QUCSATOR=1 to force)"
fi

# xyce-wasm (Xyce + the Trilinos subset it needs, serial). The pinned
# tarballs are fetched and checked on the host (stage "fetch"), the rest is
# built in the image. The longest engine build (about an hour on 4 cores):
# SKIP_XYCE=1 leaves it out (Xyce is then not offered as a simulator).
xw="$root/xyce-wasm"
# shellcheck source=../xyce-wasm/xyce.lock
source "$xw/xyce.lock"
xw_patches_sha="$(cat "$xw"/patches/*/*.patch | { sha256sum 2>/dev/null || shasum -a 256; } | cut -d' ' -f1)"
if [[ "${SKIP_XYCE:-0}" == 1 ]]; then
  echo "==> xyce-wasm skipped (SKIP_XYCE=1)"
elif [[ "${REBUILD_XYCE:-0}" == 1 ]] \
   || ! grep -q "\"xyceCommit\": \"$XYCE_COMMIT\"" "$xw/dist/BUILDINFO.json" 2>/dev/null \
   || ! grep -q "\"patchesSha256\": \"$xw_patches_sha\"" "$xw/dist/BUILDINFO.json" 2>/dev/null; then
  echo "==> Building xyce-wasm $XYCE_VERSION (JOBS=$jobs)"
  QW_STAGES=fetch "$xw/emscripten/build.sh"
  docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" -e JOBS="$jobs" \
    "$image" bash -c 'source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1 && ./xyce-wasm/emscripten/build.sh'
else
  echo "==> xyce-wasm $XYCE_VERSION already built (REBUILD_XYCE=1 to force)"
fi

# octave-wasm (GNU Octave, View > Octave Window). The pinned emscripten-forge
# package is fetched and verified on the host; the driver side module is
# compiled with the Emscripten of that package (octave.lock), in its own image.
ow="$root/octave-wasm"
# shellcheck source=../octave-wasm/octave.lock
source "$ow/octave.lock"
if [[ "${SKIP_OCTAVE:-0}" != 1 ]]; then
  "$ow/emscripten/build.sh" fetch
  if [[ "${REBUILD_OCTAVE:-0}" == 1 ]] \
     || ! grep -q "\"packageSha256\": \"$OCTAVE_PKG_SHA256\"" "$ow/dist/BUILDINFO.json" 2>/dev/null \
     || [[ "$ow/src/driver/qw_octave_driver.cc" -nt "$ow/dist/BUILDINFO.json" ]]; then
    ow_image="$OCTAVE_EMSDK_IMAGE"
    [[ "$(uname -m)" == arm64 || "$(uname -m)" == aarch64 ]] && ow_image="$OCTAVE_EMSDK_IMAGE-arm64"
    echo "==> Building octave-wasm $OCTAVE_VERSION ($ow_image)"
    docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" -e HOME=/tmp \
      "$ow_image" ./octave-wasm/emscripten/build.sh build
  else
    echo "==> octave-wasm $OCTAVE_VERSION already built (REBUILD_OCTAVE=1 to force)"
  fi
fi

echo "==> Building ($build_type, JOBS=$jobs) → build/wasm-docker"
run_build() {
  docker run --rm -v "$root":/src -w /src --user "$(id -u):$(id -g)" \
    -e BUILD_DIR=/src/build/wasm-docker -e JOBS="$jobs" \
    "$image" ./emscripten/build.sh "$build_type"
}
# On macOS bind mounts, wasm-opt occasionally reads a half-written qucs-s.wasm
# ("Section extends beyond end of input", FEASIBILITY_REPORT E13). Ninja only
# redoes the failed link step, so one retry is cheap.
if ! run_build; then
  echo "==> Build failed; retrying once (see E13 in docs/FEASIBILITY_REPORT.md)"
  run_build
fi

echo "==> Done. Serve with: scripts/serve.sh build/wasm-docker"
