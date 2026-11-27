# ADR-0004: Remote backend as main scaling mode

- **Status:** Superseded by [ADR-0015](0015-local-only-simulation-static-hosting.md)
- **Date:** 2026-11-27

## Decision
Use remote simulation workers as the main mode for multi-user deployments (central resource control, isolation, quotas, horizontal scaling).

## Consequences
The frontend stays static; the backend contract is in docs/SIMULATION_API.md. The backend is not started before Gate G2.
