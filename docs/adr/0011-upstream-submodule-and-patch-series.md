# ADR-0011: Upstream as submodule + patch series + superbuild

- **Status:** Accepted
- **Date:** 2026-11-27

## Decision
- `upstream/qucs_s` is a shallow git submodule pinned to a release tag. It is never committed to directly.
- Own modifications are `git format-patch` files in `patches/`, applied in the order of `patches/series` by `scripts/apply-patches.sh`.
- The root `CMakeLists.txt` is a superbuild that adds only the upstream `qucs/` GUI target and our `adapters/`, so the upstream top-level CMake is not patched just to skip companion tools.
- Prefer adapters (new files) over patches. Prefer `#ifdef Q_OS_WASM` guards that could be upstreamed over invasive rewrites.

## Consequences
Bumping upstream = move the submodule + re-apply the series + fix rejects (docs/UPSTREAM_SYNC.md).
