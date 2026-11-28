#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Move upstream/qucs_s to a new tag (or branch head) and update toolchain.lock.
# Does not commit. Next steps: scripts/apply-patches.sh, build, test
# (docs/UPSTREAM_SYNC.md).
# Usage: scripts/update-upstream.sh <tag-or-branch>
# A branch (e.g. "current", upstream's development branch) is resolved to its
# current commit, which is what gets pinned.
set -euo pipefail
ref="${1:?usage: $0 <tag-or-branch>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
up="$root/upstream/qucs_s"

if git -C "$up" ls-remote --exit-code --tags origin "refs/tags/$ref" >/dev/null 2>&1; then
  git -C "$up" fetch --depth 1 origin tag "$ref"
  git -C "$up" checkout -q --force "$ref"
  label="$ref"
else
  git -C "$up" fetch --depth 1 origin "refs/heads/$ref"
  git -C "$up" checkout -q --force FETCH_HEAD
  label="$ref@$(git -C "$up" rev-parse --short HEAD)"
fi
commit="$(git -C "$up" rev-parse HEAD)"
# Upstream's own submodules: rxcalc and qucs-s-spar-viewer are built into the
# web binary (adapters/tools/), qucsator_rf is the RF engine.
git -C "$up" submodule update --init --recursive --depth 1
sed -i.bak -e "s/^QUCS_S_TAG=.*/QUCS_S_TAG=$label/" -e "s/^QUCS_S_COMMIT=.*/QUCS_S_COMMIT=$commit/" "$root/toolchain.lock"
rm -f "$root/toolchain.lock.bak"
echo "upstream -> $label ($commit). Next: scripts/apply-patches.sh, build, test (docs/UPSTREAM_SYNC.md)"
