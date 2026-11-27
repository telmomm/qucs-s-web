# Patches on upstream Qucs-S

Applied in the order of [`series`](series) by `scripts/apply-patches.sh` onto the commit in `toolchain.lock`.

## Creating / refreshing a patch
```bash
./scripts/apply-patches.sh
cd upstream/qucs_s && git checkout -b work   # temporary, never pushed
# ...edit, commit one logical change per commit...
git format-patch -1 -o ../../patches --start-number <NNNN>
git checkout --detach && git branch -D work
```
Then add the file name to `series` and document it below.

## Rules
- One logical change per patch; smallest diff possible; no cosmetic changes.
- Prefer `#ifdef Q_OS_WASM` guards that upstream could accept.
- Prefer new code in `adapters/` and a minimal hook over larger patches.

## Index
| Patch | Purpose | Files | Upstreamable | Since |
|---|---|---|---|---|
| 0001 | Do not read settings during static initialization (lazy `mousyMutationParams`/`keyboardMutationParams`) | `qucs/schematic_element.cpp` | Yes | 26.1.1 |
| 0002 | Create the component property validator on first use (lazy `Val_CompProp`) | `qucs/qucs_actions.cpp` | Yes | 26.1.1 |
| 0003 | WebAssembly default settings: `firstRun=false`, ngspice at `/usr/local/bin/ngspice` (placeholder preloaded from `adapters/simulation/ngspice-placeholder`) | `qucs/settings.cpp` (`#ifdef Q_OS_WASM`) | Maybe (WASM-only block) | 26.1.1 |
