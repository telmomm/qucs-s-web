# ADR-0003: Decoupled simulation

- **Status:** Accepted. Implemented as the QProcess facade plus a simulation launcher (ADR-0014, docs/SIMULATION_API.md); the provider is the local ngspice-wasm engine (ADR-0015)
- **Date:** 2026-11-27

## Context
The browser cannot spawn processes; upstream runs ngspice/Xyce/Qucsator via `QProcess` (see docs/UPSTREAM_AUDIT.md §3).

## Decision
Separate the GUI from engine execution through an adaptation layer (`SimulationProvider`: LocalWasm / RemoteApi / Unsupported). The seam is expected at `extsimkernels/AbstractSpiceKernel`; the final shape follows the real code (open question Q7).

## Consequences
One patch in the simulation path; providers live in `adapters/simulation/`.
