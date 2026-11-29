# ngspice-wasm (sub-project, WP4)

ngspice compiled to WebAssembly, with a structured, asynchronous JS API that
runs every simulation in a Web Worker. It is independent of Qucs-S Web and
lives in this monorepo only temporarily (ADR-0008). Nothing here references
`../`.

**Status:** ngspice-47 builds with Emscripten 4.0.7 (local or Docker); DC, AC
and transient work and are covered by Node.js and browser (Playwright, MS Edge)
tests. XSPICE is included (code models linked statically); OSDI is not available. Not yet wired into Qucs-S Web.

```js
import { NgspiceWasm } from './dist/api/ngspice-wasm.mjs';
const ngspice = new NgspiceWasm();
const r = await ngspice.runBatch({
  args: ['spice4qucs.cir'],
  cwd: '/home/web_user/QucsWorkspace/spice4qucs',
  files: { 'spice4qucs.cir': netlist },
});
// r.exitCode, r.stdout, r.stderr, r.output, r.files['spice4qucs.ac1.plot']
```

| Document | Contents |
|----------|----------|
| [docs/API.md](docs/API.md) | `runBatch` contract, errors, cancellation, security |
| [docs/BUILDING.md](docs/BUILDING.md) | Local and Docker builds, outputs, tests |
| [docs/UPSTREAM.md](docs/UPSTREAM.md) | Pinned ngspice version, patches, wokwi/EEsim audit |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | What is out (OSDI, extra XSPICE code model libraries, threads, ...) and why |

## Layout

```text
ngspice.lock       pinned inputs (ngspice tarball + SHA-256, Emscripten)
emscripten/        build.sh, docker-build.sh, stage-js.sh
patches/           patches applied to the ngspice sources
src/api/           client API (NgspiceWasm)
src/runtime/       worker script and engine core
src/filesystem/    work-directory helpers
src/bindings/      C sources linked into ngspice (sandbox)
examples/          Qucs-S schematics and the netlists Qucs-S 26.1.1 generates
tests/regression/  Node.js tests (node --test)
tests/browser/     Playwright test (real Web Worker, no COOP/COEP)
upstream/          downloaded ngspice tarball (gitignored)
build/, dist/      build tree and artefacts (gitignored)
```

## Licence

The scripts, JS API and tests in this directory are GPL-3.0-or-later, like the
rest of Qucs-S Web. The built `ngspice.wasm` contains ngspice, which is under
the ngspice "Modified BSD" licence, with parts under LGPL-2.1 (KLU,
`frontend/numparam`) and an MIT-style licence (Sparse); see `COPYING` in the
ngspice tarball. Files in `patches/` modify ngspice files and are offered under
the ngspice licence. If this directory is split out, it may be relicensed to
match ngspice.
