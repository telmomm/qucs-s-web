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
