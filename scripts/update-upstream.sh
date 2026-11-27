#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Move upstream/qucs_s to a new tag and update toolchain.lock. Does not commit.
# Usage: scripts/update-upstream.sh <tag>
set -euo pipefail
tag="${1:?usage: $0 <tag>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
up="$root/upstream/qucs_s"

git -C "$up" fetch --depth 1 origin tag "$tag"
git -C "$up" checkout -q "$tag"
commit="$(git -C "$up" rev-parse HEAD)"
sed -i.bak -e "s/^QUCS_S_TAG=.*/QUCS_S_TAG=$tag/" -e "s/^QUCS_S_COMMIT=.*/QUCS_S_COMMIT=$commit/" "$root/toolchain.lock"
rm -f "$root/toolchain.lock.bak"
echo "upstream -> $tag ($commit). Next: scripts/apply-patches.sh, build, test (docs/UPSTREAM_SYNC.md)"
