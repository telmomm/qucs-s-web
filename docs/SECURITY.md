# Threat model and controls

**Architecture (ADR-0015):** a static site (GitHub Pages or any static host).
The Qucs-S GUI and the ngspice engine both run in the user's browser. There is
no server-side component, no account and no upload to any server. Projects stay
in the browser's IndexedDB for that origin, or on the user's disk.

Assets: the user's projects (confidentiality, integrity), the user's machine
(CPU and memory), and the integrity of the published build (supply chain).

| Threat | Surface | Control | Verified by |
|---|---|---|---|
| Malicious netlist or model runs shell commands (ngspice `shell`, `system`, `exec`) | engine (Web Worker) | ngspice-wasm is built without process spawning, and its API rejects or neutralises shell-style commands (ngspice-wasm/docs/API.md). Even if they ran, they stay inside the browser sandbox: no OS access | ngspice-wasm tests |
| Malicious uploaded `.zip` (path traversal, zip bomb) | client | `sanitizeZipPath` rejects `..`, absolute and drive paths. 256 MB / 10,000-entry limits. CRC-32 checked. No ZIP64 or encryption | `tests/smoke/files.spec.mjs` |
| Engine writes outside its work directory | launcher | Returned paths with `..` or a leading `/` are ignored. Files are written only under the request's `cwd` | `qucsweb_sim_launcher.cpp` |
| Resource exhaustion (huge sweeps, tiny time steps) | user's CPU and memory | Runs in a Web Worker, so the UI stays responsive. The user cancels from the Qucs-S simulation dialog (QProcess::kill → worker terminate). WASM memory is capped at 4 GB by the browser | Phase 5 tests |
| Cross-site access to stored projects | browser | Same-origin policy: IndexedDB is per origin. Nothing is sent to a server | by design |
| Supply chain (toolchain, dependencies) | build | Pinned versions (`toolchain.lock`), official emsdk image, aqtinstall pinned, reproducible Docker build in CI, `BUILD-INFO.txt` published with each deployment | CI |
| Tampered deployment | hosting | HTTPS (GitHub Pages). Deployment only from the `main` branch by GitHub Actions (`pages.yml`) | GitHub settings |
| Script injection via file names or contents | client | Qt renders to a canvas. No user content is inserted into the page DOM. The HTML shell is static | review |

Out of scope by design (ADR-0015): authentication, multi-tenant isolation,
server quotas and remote storage. Revisit them only if a server component is
ever reintroduced.

Reporting vulnerabilities: see the root [SECURITY.md](../SECURITY.md).
