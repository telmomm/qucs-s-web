# ADR-0001: Keep Qucs-S as upstream

- **Status:** Accepted
- **Date:** 2026-11-27

## Context
Maintaining an alternative editor or a hard fork is too expensive and contradicts the guiding principle ("adapt Qucs-S for the web, do not create another Qucs-S").

## Decision
Qucs-S remains the upstream project. Qucs-S Web only adds the adaptations needed for WebAssembly and the browser. Baseline: tag 26.1.1 (`b88d6fe`).

## Consequences
Every own change must be a documented patch or an adapter outside the upstream tree. Upstream bumps are a routine, tested process (docs/UPSTREAM_SYNC.md).
