# ADR-0016: Xyce in the browser: serial build with Trilinos and CLAPACK

- **Status:** Accepted
- **Date:** 2026-11-29

## Context
Qucs-S drives three simulators. ngspice and Qucsator-RF already run in the
browser (ADR-0005, `qucsator-wasm/`); Xyce was the remaining one. Xyce is a
large C++ code base (about 1,500 files) on top of Trilinos (sparse linear
algebra, Newton and continuation solvers), BLAS/LAPACK and SuiteSparse AMD.
Desktop Qucs-S runs one `Xyce -a <netlist>` process per analysis and reads
the `.prn` files back (`extsimkernels/xyce.cpp`); parallel Xyce needs MPI.

Constraints: static hosting, local simulation only (ADR-0015), no Fortran
compiler for WebAssembly, C++ exceptions used for control flow by Xyce and
Trilinos, and a WebAssembly rule that a direct call whose signature differs
from the definition traps instead of working "by accident" as natively.

## Decision
- Build **Xyce 7.10.0 (latest release), serial only**, as a separate
  `xyce-wasm/` subproject with the same Worker API as qucsator-wasm,
  loaded on first use. Pinned tarballs with SHA-256 sums
  (`xyce-wasm/xyce.lock`), reproducible `emscripten/build.sh`, also run in
  the Docker image by `scripts/docker-build.sh`.
- **Trilinos 14.4.0**, the version Xyce 7.10 is tested with (newer releases
  remove Epetra, which Xyce requires), with the package set of Xyce's
  `trilinos-base.cmake` minus the optional Kokkos/Tpetra-based Stokhos, ROL
  and Amesos2. Static, serial, Fortran off.
- **BLAS/LAPACK: CLAPACK 3.2.1** (f2c translation of the reference
  routines), with subroutines rewritten to return `void`, REAL functions
  returning `float` and the 9-argument `ilaenv_`, so that every signature
  matches Trilinos' declarations. The link fails on any remaining
  `wasm-ld` signature mismatch. Reference BLAS is slow for large
  dense problems, but circuit matrices are sparse (KLU) and small.
- **Native WebAssembly exceptions** (`-fwasm-exceptions`) for all C++ code.
- **Xyce's basic FFT** for harmonic balance (no FFTW to port); the native
  reference build uses the same FFT so that results are comparable.
- **No MPI**: the launcher refuses `mpirun`/`mpiexec` with an explanation;
  no parallel executable is seeded. Upstream 26.1.1 shows no parallel option
  in its dialogs anyway.
- Run-time plugins (`dlopen`) are off, as for the other engines.

## Consequences
- Xyce appears in the simulator selector when the build ships xyce-wasm
  (placeholder `/usr/local/bin/Xyce`, as for Qucsator).
- The engine build is the longest in the project (about an hour on 4
  cores); `SKIP_XYCE=1` leaves it out of `scripts/docker-build.sh`.
- Licences: Xyce GPL-3.0-or-later; Trilinos BSD-3-Clause and
  LGPL-2.1-or-later parts, statically linked with published sources and
  build scripts; recorded in `xyce-wasm/third-party.json` and
  `THIRD_PARTY_NOTICES.md`.
- Two small Trilinos patches (AztecOO prototypes for builds without
  Fortran) and one Xyce patch: `Xyce_exit()` records the exit code and
  aborts, because `exit()` cannot unwind through the noexcept destructor
  Xyce exits from.
- Size: `xyce.wasm` 27.8 MB, 6.7 MB gzip-compressed (the largest engine;
  Octave excepted). The tab downloads it only when a Xyce run starts.
- Not available: parallel runs, `.PCE`/embedded sampling (Stokhos),
  Amesos2 solvers, Xyce plugins (ADMS Verilog-A).
