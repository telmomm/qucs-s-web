# ADR-0009: Qt 6.10.3 + Emscripten 4.0.7, single-threaded

- **Status:** Accepted for the PoC
- **Date:** 2026-11-27

## Context
Upstream CI builds with Qt 6.10.3. Qt docs for 6.10 state "The supported version of Emscripten for 6.10.3 is Emscripten 4.0.7". Newer Qt (6.12, Emscripten 5.0.5) has better WASM support but would mix two variables.

## Decision
- Qt **6.10.3** prebuilt WebAssembly kit, **single-threaded** (`wasm_singlethread`), plus the matching Linux host Qt.
- Emscripten **4.0.7**.
- Recorded in `toolchain.lock`.

## Consequences
No COOP/COEP headers needed. Prebuilt kits lack Wasm SIMD/exceptions. A Qt 6.12 build is an explicit later experiment, not a silent bump.
