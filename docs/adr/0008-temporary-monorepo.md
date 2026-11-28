# ADR-0008: Temporary monorepo

- **Status:** Accepted
- **Date:** 2026-11-27

## Decision
Develop `qucs-s-web`, `ngspice-wasm/` and `simulation-backend/` in one repository during the early phases. Rules that keep the split cheap:
1. No relative imports or build references between the three top-level trees; they talk only through documented artefacts (WASM package, HTTP API).
2. Each sub-project has its own README, docs/ and (later) its own CI workflow filtered by path.
3. The backend is named `simulation-backend` (not REMELEC-specific).

## Consequences
Split with `git filter-repo --subdirectory-filter` at WP8 or when a sub-project gets external users.

## Update 2026-11-28
`simulation-backend/` was removed: there is no server component (ADR-0015). `ngspice-wasm/` stays here until it has users outside Qucs-S Web; it has no build coupling, its own lock, tests and docs, so it can be split with `git filter-repo --subdirectory-filter ngspice-wasm` at any time.
