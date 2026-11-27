# Threat model and controls

Scope: browser client, simulation API, workers, storage. Assets: user projects, compute capacity, credentials.

| Threat | Surface | Control | Verified by |
|---|---|---|---|
| Netlist executes shell commands (e.g. ngspice `shell`, `.control` scripts) | worker | Directive allow-list / filtering; no shell in the container; seccomp | `simulation-backend/tests/security/` |
| Resource exhaustion (huge sweeps, tiny timesteps) | worker | CPU, memory, wall-clock and output-size limits; quotas | load tests |
| Path traversal in `.include`/`.lib` | worker | Reject absolute paths and `..`; chroot-like workdir | unit tests |
| Cross-tenant access | API/storage | Opaque ids, per-principal authorisation, separate prefixes | integration tests |
| Container escape | worker | Rootless, no Docker socket, read-only rootfs, no network | image scan + manual |
| Token leakage | client/logs | HTTPS only, short-lived tokens, log scrubbing | review |
| Supply chain | build | Pinned versions (`toolchain.lock`), image scanning, Dependabot | CI |
| Large result DoS | API/client | Result size cap, streaming download | tests |

| Malicious uploaded .zip (path traversal, zip bomb) | client | `sanitizeZipPath` rejects `..`, absolute and drive paths. 256 MB / 10,000-entry limits. CRC-32 verified. No ZIP64 or encryption | `tests/smoke/files.spec.mjs` |

Client-side WASM code runs in the browser sandbox. Desktop features that launch processes are disabled (`Q_OS_WASM` guards).
