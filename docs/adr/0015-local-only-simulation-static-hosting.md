# ADR-0015: Local-only simulation, static hosting on GitHub Pages

- **Status:** Accepted
- **Date:** 2026-11-27
- **Supersedes:** [ADR-0004](0004-remote-backend-primary.md)

## Context
`base_docs/qucs-s-web_PROJECT.md` (§1.2, §2.1, §4.5) made remote simulation
workers the preferred mode and in-browser simulation an optional extra. The
owner wants the opposite: a zero-install web application whose computation,
GUI and simulation alike, runs on the user's own CPU, with no servers to run or
maintain.

The GUI already works this way (M1). The server only delivers static files
(`qucs-s.html`, `.js`, `.wasm`, `.data`). Docker is only the reproducible build
environment (ADR-0012). It is not part of the runtime.

## Decision
1. **Simulation always runs locally**, inside the browser, through an engine
   compiled to WebAssembly (ngspice-WASM, ADR-0005; qucsator_rf as a possible
   second engine, Q8). There is no remote simulation mode.
2. **Hosting is static.** The reference deployment is **GitHub Pages**, built
   and published by GitHub Actions using the Docker build image. Any other
   static host (nginx, `web/deployment/nginx.conf`) must keep working.
3. **Builds stay single-threaded** (ADR-0009) for as long as that is enough.
   This is what keeps GitHub Pages viable as it is (see below).

## Consequences
- ngspice-WASM moves from "optional, must never block" to **the critical path
  for simulation**. The `LocalWasmProvider` (ADR-0003) is the only real
  provider. `UnsupportedProvider` remains for engines that have no WASM build.
- Out of scope: `simulation-backend/`, the remote contract in
  `docs/SIMULATION_API.md`, `RemoteApiProvider`, backend quotas, queues,
  authentication, and milestones M5–M7. The folder and documents stay as
  historical reference until they are removed or split out (ADR-0008).
- Limits come from the user's machine: CPU speed, and WASM memory (in practice
  2–4 GB depending on build flags and browser). Long transients or very large
  circuits may be slow or fail where a server would not. These limits must be
  documented in `docs/COMPATIBILITY.md` once measured.
- GitHub Pages constraints that the build must respect:
  - Files under 100 MB each, and a site under about 1 GB.
  - No custom HTTP headers. In particular, no COOP/COEP and no control over
    `Cache-Control` (Pages applies a short fixed cache lifetime).
  - HTTPS is always on. Service workers need it.

## Option kept open: multi-threading on GitHub Pages
Multi-threaded WebAssembly (pthreads, Qt `wasm_multithread`, a threaded
ngspice) needs `SharedArrayBuffer`, which browsers only enable on
**cross-origin isolated** pages: `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp` (or `credentialless`). GitHub
Pages cannot send these headers. If threads become necessary, the options are:

1. **Service worker shim (preferred if we stay on Pages).** A small service
   worker such as [coi-serviceworker](https://github.com/gzuidhof/coi-serviceworker)
   (MIT) intercepts the page's own requests and adds the COOP/COEP headers to
   the responses. Costs:
   - The first visit reloads the page once, after the worker installs.
   - It does not work where service workers are disabled (for example some
     private-browsing modes). The page must detect `!crossOriginIsolated` and
     fall back to a single-threaded build, or show a clear message.
   - Every cross-origin resource must be CORS/CORP compatible. Today all
     assets are same-origin, so this is met.
   - The shim script must be listed in `THIRD_PARTY_NOTICES.md`.
2. **A host that supports header files**, such as Cloudflare Pages or Netlify
   (`_headers`). Native headers, no reload, no service worker, but it leaves
   GitHub Pages.
3. **A CDN in front of GitHub Pages** that adds the headers. Same result as 2,
   with more moving parts.

`web/deployment/devserver.py --cross-origin-isolation` and the commented lines
in `web/deployment/nginx.conf` already cover local testing and self-hosting.
Moving to threads is a separate decision with its own ADR. It must measure the
gain first, because it also changes the Qt kit, the Emscripten flags and the
ngspice build.
