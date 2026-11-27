# ADR-0005: ngspice-WASM as independent sub-project

- **Status:** Proposed
- **Date:** 2026-11-27

## Decision
Keep the ngspice WebAssembly adaptation as an independent, reusable component (`ngspice-wasm/`), with no build-time coupling to Qucs-S Web.

## Consequences
Qucs-S Web consumes it as a versioned artefact. It must never block milestones M1–M3, M5 and M6.

**Update (ADR-0015):** simulation is local-only, so ngspice-WASM is now the critical path for simulation. It must still not block the editor milestones (M1–M3). M5 and M6 are out of scope.
