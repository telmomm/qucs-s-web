# Upstream synchronisation

## Procedure
1. Check for a new upstream tag: `git ls-remote --tags https://github.com/ra3xdh/qucs_s`.
2. Read `NEWS.md` / commits between the pinned tag and the new one. Pay attention to `extsimkernels/`, file dialogs and CMake.
3. `./scripts/update-upstream.sh <tag>`: moves the submodule and updates `toolchain.lock`.
4. `./scripts/apply-patches.sh`. Fix rejects and refresh the patches (see `patches/README.md`).
5. Build with the pinned toolchain (Docker).
6. Run the GUI smoke tests and the simulation regression tests.
7. Update `docs/COMPATIBILITY.md` and `CHANGELOG.md`.
8. Release a new Qucs-S Web version (a MINOR bump if behaviour changed).

## Rules
- Never commit inside `upstream/qucs_s`.
- If a patch was accepted upstream, drop it from `patches/series`.
- A Qt or Emscripten bump is a separate change from an upstream bump.

## Rehearsal 2026-11-28: 26.1.1 → branch `current` (milestone M8)
Upstream's development branch `current` at `f2964897` is 251 commits and 310
changed files ahead of 26.1.1. Done in a separate worktree:

| Step | Result |
|---|---|
| `scripts/update-upstream.sh current` | Pinned `current@f296489` in `toolchain.lock` (branches resolve to their head commit) |
| `scripts/apply-patches.sh` | First attempt: 0001 and 0002 applied, **0003 rejected** (`settings.cpp` reorganised). Fixed by design: 0003 was replaced by browser defaults seeded at start-up (no patch). Second attempt: **all patches apply** |
| Native WASM build | **OK**, no source changes needed (`qucs-s.wasm` 30.7 MB) |
| Smoke tests | Start-up, persistence, files, zip and compat flows pass. **The editor checklist failed**: upstream added a toolbar icon, so the tools moved about 40 px right and the coordinate-based clicks miss |

Lessons, now part of the procedure:
1. Prefer adapters and runtime hooks over patches. The only patches left (0001, 0002)
   touch code that rarely changes.
2. After a bump, recalibrate the UI coordinates in `tests/smoke/helpers.mjs`
   (`UI`), using the step screenshots in `build/smoke-results/`.
3. Do the bump in its own commit, separate from toolchain bumps (rule above).
