# Limitations

What the current ngspice-wasm build (ngspice-47, Emscripten 4.0.7,
single-threaded) does not do, and why.

## Feature set

| Feature | Status | Reason / plan |
|---------|--------|---------------|
| Core analog analyses: OP, DC, AC, TRAN, NOISE, PZ, SENS, DISTO, TF, FOURIER, S-parameters (`sp`) | **In** | DC, AC, TRAN and the Qucs-S output pattern are covered by tests. The others are compiled in but not yet tested. |
| Built-in device models (BSIM3/4, BSIM-SOI, HiSIM, VBIC, HICUM2, VDMOS, ...) | **In** | All of ngspice's `src/spicelib/devices`, including the C++ HICUM2 model. |
| KLU solver | **In** (untested) | Compiled in; the default solver is still Sparse 1.3, as the run logs show. KLU selection through options is not tested yet. |
| Control language (`.control`, `let`, `write`, `print`, `meas`, `alter`, `foreach`, ...) | **In** | |
| **XSPICE** (event-driven simulation, `A` devices, code models) | **Out** | Code models (`analog.cm`, `digital.cm`, `xtradev.cm`, ...) are separate native libraries that ngspice loads with `dlopen()` (`codemodel` in `spinit`), and their sources are generated at build time by the `cmpp` host tool. See below. |
| **OSDI** (compiled Verilog-A models, `pre_osdi`, `osdi`) | **Out** | Loads native `.osdi` shared libraries with `dlopen()`. A browser cannot load native code. Verilog-A would need OpenVAF to emit WebAssembly side modules: research, not planned. |
| CIDER (numerical device simulation) | Out | Not needed by Qucs-S; can be enabled with `--enable-cider` if asked. |
| FFTW | Out | ngspice falls back to its internal FFT (`fft`, `spec`, `.four` still work). |
| OpenMP / multithreading | Out | Needs pthreads and `SharedArrayBuffer`, which need COOP/COEP headers that GitHub Pages cannot send (ADR-0015). `set num_threads` in `spinit` has no effect. |
| Plotting (`plot`, `hardcopy`, `gnuplot`, `asciiplot` to terminal) | Out / no-op | No X11, no external programs. `asciiplot` to a file may work but is untested. Qucs-S plots results itself. |
| Host commands (`shell`, backquotes, `edit`, `rspice`, `aspice`, `unixcom`) | **Rejected on purpose** | Security (PROJECT.md §12). See [API.md](API.md#security). |
| Interactive console / stdin | **Not exposed** | The API is batch-only. stdin is at EOF. |
| Shared-library API (`ngSpice_Init`, callbacks, `bg_run`) | Out | Not needed for the Qucs-S process model; see [API.md](API.md#why-this-shape). |

### Qucs-S parts that need XSPICE (unavailable for now)

Qucs-S 26.1.1 netlists these components to XSPICE `A` devices or code
models, so a schematic that uses them fails in ngspice-wasm with an "unknown
model" / "unable to find definition of model" error (non-zero exit code):

- digital logic: `logical_and/or/nand/nor/xor/xnor/inv/buf`, `d_flipflop`,
  `dff_SR`, `jkff_SR`, `tff_SR`, digital sources;
- file-driven sources `vfile`, `ifile` (XSPICE `filesource`);
- XSPICE generic/code-model components in `spicecomponents/`
  (`xspicegeneric`, `xsp_codemodel`, `xsp_cmlib`), `XAPWL`, `SDTF`
  (s-domain transfer function), `core` (magnetic core), `Icouple`;
- user code models built with Qucs-S's XSPICE CMbuilder.

Purely analog schematics (passives, sources, diodes, BJTs, MOSFETs, JFETs,
op-amp macro-models, B-sources, subcircuits, `.lib`/`.include`) are not
affected.

### How XSPICE could be added (follow-up, estimated 1–3 days)

1. Build `cmpp` with the host compiler (not `emcc`) and run it on the code
   model sources during the cross build.
2. Either
   - **static linking (preferred):** compile the standard code-model
     libraries into the main module, renaming each library's entry tables
     (`CMdevs`, `CMdevNum`, `CMudns`, `CMudnNum`) and registering them at start
     instead of `codemodel` + `dlopen()`; small patch to `src/xspice/...`
     loading code; no change to the JS API; or
   - **Emscripten dynamic linking:** `-sMAIN_MODULE=2` plus `.cm` side modules
     placed in MEMFS for `dlopen()`. Less patching, but a larger and slower main
     module and more files to host.
3. Re-enable XSPICE in `configure` (drops patch 0002) and add tests with a
   Qucs-S digital schematic.

## Runtime limits

- **Memory.** Up to 4 GB of WebAssembly linear memory per run (`MAXIMUM_MEMORY`),
  starting at 32 MB and growing on demand. Browsers may refuse growth earlier on
  devices with little RAM. A run that cannot grow ends with
  `exitStatus: 'crash'`. Long transients that keep every vector in memory
  are the main risk. Not yet measured (ROADMAP: document in the root
  `docs/COMPATIBILITY.md`).
- **CPU time.** No limit unless `timeoutMs` is given. Speed relative to native
  ngspice has not been measured yet (the test circuits finish in a few ms).
- **No progress reporting.** ngspice runs to completion inside the worker;
  intermediate output is delivered only with the result. Upstream Qucs-S does
  not show live ngspice output either (it reads the log at the end).
- **Cancellation** terminates the worker; the next run pays the module
  compile again (about 0.1 s in a desktop browser).
- **ngspice's own memory statistics** (`rusage`, end-of-run "Total DRAM
  available" lines) report Emscripten values, not the user's machine.

## Differences from desktop ngspice output

- Paths printed in messages are the virtual paths of the run (for example
  `/home/web_user/QucsWorkspace/spice4qucs`).
- The `spinit` file is the stock ngspice-47 one with `--disable-xspice
  --disable-osdi`: no `codemodel`/`osdi` lines are executed.
- Results agree with a native ngspice-44.2 (Homebrew) on the examples: AC
  `v(out)` identical to 2e-16, transient same 526 time points and
  `v(out)` within 2.3e-5 V (1 V step). The transient difference is
  attributed to the version difference (44.2 vs 47); a same-version
  comparison is part of the next ROADMAP item (`tests/simulation/`).
