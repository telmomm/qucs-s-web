# simulation-backend (sub-project, WP6)

Remote simulation API + queue + isolated stateless workers. It is independent of REMELEC and of Qucs-S Web internals: the only contract is [`../docs/SIMULATION_API.md`](../docs/SIMULATION_API.md). Lives in this monorepo temporarily (ADR-0008).

**Status:** not started. Do not start before Gate G2 (PROJECT.md §20.1).

The stack is undecided (Q9). Suggested default: Python/FastAPI + Redis queue + PostgreSQL + rootless containers running pinned ngspice.

Layout: `api/ scheduler/ queue/ workers/ngspice storage/ security/ deployment/{docker,compose} tests/ docs/`.
