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
| **XSPICE** (event-driven simulation, `A` devices, digital, code models, `POLY` sources) | **In** | The standard code model libraries (`spice2poly`, `digital`, `analog`, `xtradev`, `xtraevt`, `table`, `tlines`) are linked statically into `ngspice.wasm` and registered by the usual `codemodel` lines of `spinit` (patch 0004, `src/bindings/codemodels.c`). Tested in `tests/regression/xspice.test.mjs`. See below. |
| **OSDI** (compiled Verilog-A models, `pre_osdi`, `osdi`) | **Out** | Loads native `.osdi` shared libraries with `dlopen()`. A browser cannot load native code. Verilog-A would need OpenVAF to emit WebAssembly side modules: research, not planned. |
| CIDER (numerical device simulation) | Out | Not needed by Qucs-S; can be enabled with `--enable-cider` if asked. |
| FFTW | Out | ngspice falls back to its internal FFT (`fft`, `spec`, `.four` still work). |
| OpenMP / multithreading | Out | Needs pthreads and `SharedArrayBuffer`, which need COOP/COEP headers that GitHub Pages cannot send (ADR-0015). `set num_threads` in `spinit` has no effect. |
| Plotting (`plot`, `hardcopy`, `gnuplot`, `asciiplot` to terminal) | Out / no-op | No X11, no external programs. `asciiplot` to a file may work but is untested. Qucs-S plots results itself. |
| Host commands (`shell`, backquotes, `edit`, `rspice`, `aspice`, `unixcom`) | **Rejected on purpose** | Security (PROJECT.md §12). See [API.md](API.md#security). |
| Interactive console / stdin | **Not exposed** | The API is batch-only. stdin is at EOF. |
| Shared-library API (`ngSpice_Init`, callbacks, `bg_run`) | Out | Not needed for the Qucs-S process model; see [API.md](API.md#why-this-shape). |

### XSPICE: what is in and what is not

The seven code model libraries that ngspice-47 builds (`CMDIRS` in
`src/xspice/icm/GNUmakefile.in`) are compiled in, with the same models and
the same registration order as a desktop ngspice-47. So these Qucs-S 26.1.1
parts work:

- digital logic: `logical_and/or/nand/nor/xor/xnor/inv/buf`, `d_flipflop`,
  `dff_SR`, `jkff_SR`, `tff_SR`, digital sources, ADC/DAC bridges;
- file-driven sources `vfile`, `ifile` (XSPICE `filesource`; the data file
  must be in the run's files, as for any `.include`);
- XSPICE generic components in `spicecomponents/` (`xspicegeneric`),
  `XAPWL`, `SDTF` (s-domain transfer function), `core` (magnetic core),
  `Icouple`;
- vendor models that use `a` devices (for example the TI TLC555 model of
  the Qucs-S 555 example: its discharge switch is an `aswitch`) or `POLY`
  controlled sources (converted to `spice2poly`).

Not available:

- **Loading other code model libraries at run time.** `codemodel <file>`
  with any name other than the built-in `spice2poly.cm`, `digital.cm`,
  `analog.cm`, `xtradev.cm`, `xtraevt.cm`, `table.cm` and `tlines.cm` fails
  with `Error opening code model "<file>": this WebAssembly build cannot
  load code model libraries at run time.` and the list of built-in
  libraries; the run then stops like a desktop run whose `.cm` file is
  missing. The directory part of the path is ignored, so the absolute
  paths of a desktop `spinit` or `.spiceinit` still work.
- **User C code models** (cmpp + a C compiler at simulation time). Qucs-S
  26.1.1 does not build them either: its `XSPICE_CMbuilder` and the
  `XSP_CMlib`/`XSP_CodeModel` components are commented out upstream. A
  browser has no C compiler; compiling user models would need a WebAssembly
  C compiler and Emscripten dynamic linking. Not planned.
- **Digital co-simulation** with Verilog/VHDL (`d_cosim`, `vlnggen`,
  `ghnggen`): needs Icarus Verilog, Verilator or GHDL shared libraries.
  `d_cosim` itself is compiled in but has nothing to load.

#### Accuracy

`tests/regression/xspice.test.mjs` checks gate truth tables, a flip-flop
counter, ADC/DAC bridges, `POLY` and the 555 example against native
ngspice. The upstream digital example, the Gilbert mixer and the op-amp
templates agree with native ngspice-44.2 (digital edges within 3 ns,
analog within 3e-3 of the peak).

The 555 example's operating point does not converge, natively either
(gmin and source stepping fail; ngspice falls back to a pseudo-transient
operating point). That fallback depends on rounding, so the first few
milliseconds differ from a native ngspice-47 (edges up to 0.8 ms apart in
the example's 5 ms). After the CONT pin settles, both oscillate with the
same period (1.342 ms high, 1.048 ms low, within 0.1 %).

#### How the static linking works

1. `cmpp`, the code model preprocessor, is built with the host C compiler
   (`CC_FOR_BUILD`, the upstream cross-compilation path).
2. The upstream code model makefile runs it and compiles the generated
   `cfunc.c`/`ifspec.c` and the node types with `emcc`. Its `.cm` link step
   is turned into a relocatable link on every host (`makedefs`, step 4 of
   `build.sh`), so its output does not depend on the host OS; the `.cm`
   files themselves are not used.
3. `build.sh` archives the model objects (`libngwcm.a`) and compiles
   `src/bindings/codemodel_lib.c` once per library against that library's
   generated `cminfo.h`/`udninfo.h`: the device and node-type tables that
   `dlmain.c` exports from a `.cm` file.
4. Patch 0004: `load_opus()` (the `codemodel` command) looks up the library
   by file name in that table instead of calling `dlopen()`, then registers
   devices and node types with the same `add_device()`/`add_udn()` calls.
5. A `.cm` library reaches the ngspice core through a table of function
   pointers (`dlmain.c`). Linked into ngspice, the models call the core
   directly; the three helpers that only `dlmain.c` defines
   (`fopen_with_path`, `cm_message_printf`, `cm_is_inertial`) are copied into
   `src/bindings/codemodels.c`.

Alternative considered: Emscripten dynamic linking (`-sMAIN_MODULE` plus
`.cm` side modules loaded with `dlopen()`). It needs no ngspice patch, but
makes the main module larger and slower (relocatable code, all of libc
exported) and adds seven files to download. Static linking costs one small
patch and keeps a single, lazily loaded `ngspice.wasm`.

## Runtime limits

- **Memory.** Up to 4 GB of WebAssembly linear memory per run (`MAXIMUM_MEMORY`),
  starting at 32 MB and growing on demand. Browsers may refuse growth earlier on
  devices with little RAM. A run that cannot grow ends with
  `exitStatus: 'crash'`. Long transients that keep every vector in memory
  are the main risk: about 30 bytes per stored value, so about 10⁸ values
  (for example 100 nodes × 10⁶ points) reach the ceiling. At the ceiling
  the run ends with "Not enough memory or heap corruption" and exit code 1.
  Measurements: "Local limits" in the root `docs/COMPATIBILITY.md`
  (`scripts/measure-limits.mjs`).
- **CPU time.** No limit unless `timeoutMs` is given. Measured on an Apple
  M2: 6–10 µs per transient point for a 10-node circuit (10⁶ points in
  about 10 s), about 50 µs per point for 100 nodes. Speed relative to native
  ngspice has not been measured.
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
- The `spinit` file is the stock ngspice-47 one with `--enable-xspice
  --disable-osdi`: its `codemodel /ngspice/lib/ngspice/<lib>.cm` lines
  register the built-in code models; no `osdi` lines are executed.
- Results agree with a native ngspice-44.2 (Homebrew) on the examples: AC
  `v(out)` identical to 2e-16, transient same 526 time points and
  `v(out)` within 2.3e-5 V (1 V step). The transient difference is
  attributed to the version difference (44.2 vs 47); a same-version
  comparison is part of the next ROADMAP item (`tests/simulation/`).
