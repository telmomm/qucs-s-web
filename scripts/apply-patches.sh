#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Apply patches/series onto upstream/qucs_s (idempotent: resets the checkout first).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
up="$root/upstream/qucs_s"
source "$root/toolchain.lock"

git -C "$up" checkout -q --force "$QUCS_S_COMMIT"
git -C "$up" clean -fdq
series="$root/patches/series"
count=0
while IFS= read -r p; do
  [[ -z "$p" || "$p" == \#* ]] && continue
  echo "applying $p"
  git -C "$up" apply --index --whitespace=nowarn "$root/patches/$p"
  count=$((count+1))
done < "$series"
echo "$count patch(es) applied on $QUCS_S_TAG ($QUCS_S_COMMIT)"
