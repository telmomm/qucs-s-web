# qucsator-wasm

Qucsator-RF, the RF and microwave circuit simulator of Qucs-S, compiled to
WebAssembly with the same asynchronous Web Worker API as
[ngspice-wasm](../ngspice-wasm/README.md). Qucs-S Web uses it when the user
selects **Qucsator** as simulator.

- **Source:** the `qucsator_rf` submodule of upstream Qucs-S (Qucsator-RF
  1.0.7, commit pinned in [qucsator.lock](qucsator.lock)), plus
  [patches/](patches/).
- **Analyses:** everything Qucsator-RF computes: DC, AC, S-parameters
  (including noise), transient and harmonic balance, with parameter sweeps,
  equations and optimisation-free netlists from Qucs-S.
- **Not included:** Verilog-A models loaded at run time (Qucs-S's
  "--module" annotation, `dlopen()`): a browser cannot load native code.
  Digital simulation (it needs external VHDL/Verilog tools) and ASCO
  optimisation (an external program) are not available either.
- **Size:** about 1.2 MB of WebAssembly, 0.4 MB compressed.

## Build

```sh
source ~/emsdk/emsdk_env.sh      # Emscripten 4.0.7 (toolchain.lock)
JOBS=4 ./qucsator-wasm/emscripten/build.sh
```

Also needs CMake, Ninja, a host C++ compiler, flex, bison >= 3 (Homebrew's on
macOS: `brew install bison`, found automatically), gperf and dos2unix. The
build first compiles Qucsator-RF's code generators natively (they cannot run
as WebAssembly), then the simulator for WebAssembly. Output in `dist/`.
`scripts/docker-build.sh` builds it in the project's Docker image.

`QW_HOST_FULL=1` also builds a native `qucsator_rf` (`build/host/src/`),
used to regenerate the reference results.

## API

```js
import { QucsatorWasm } from './dist/api/qucsator-wasm.mjs';
const qucsator = new QucsatorWasm();
const r = await qucsator.runBatch({
  args: ['-b', '-g', '-i', '/cache/netlist.txt', '-o', '/project/x.dat'],
  files: { '/cache/netlist.txt': netlist },
  outputs: ['/project/x.dat'],   // absolute paths to return
});
// r.exitCode, r.stdout, r.stderr, r.output, r.files['/project/x.dat']
```

Same contract as ngspice-wasm's `runBatch` (fresh instance per run, one run
at a time, cancel with an `AbortSignal` or `cancel()`, `timeoutMs`), plus
`outputs`: Qucs-S passes absolute paths and writes the dataset next to the
schematic, outside the working directory.

## Tests

```sh
npm --prefix qucsator-wasm test
```

`tests/regression/analyses.test.mjs` runs seven netlists written by desktop
Qucs-S 26.1.1 from upstream examples (S-parameters, microstrip, noise, AC, DC
sweep, transient, harmonic balance) and compares the datasets with
`reference.dat` from a native `qucsator_rf` built from the same source
([examples/make-references.sh](examples/make-references.sh)):
relative 1e-9 for linear analyses, 1e-6 for transient and harmonic balance,
the solver's own tolerances (1e-3, 1 pA) for the DC sweep.

## Patches

| Patch | Why | Upstreamable |
|---|---|---|
| `0001-host-generator-tools-for-cross-builds.patch` | The build runs two helper programs it compiles (`repl_reg`, `gperfappgen`); a cross build cannot run them. `-DQUCSATOR_HOST_TOOLS=<dir>` uses natively built ones. No change without the option. | Yes |
| `0002-do-not-hang-on-a-missing-netlist.patch` | With a missing input file, `main()` looped forever on `while (!file.eof())`. | Yes |

## Licence

Qucsator-RF is GPL-2.0-or-later (see its `COPYING`); this package
(build scripts, JS API, tests) is GPL-3.0-or-later, and so is the combined
build distributed by Qucs-S Web.
