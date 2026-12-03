# Third-party notices

Qucs-S Web combines several independently licensed components. The licence of
this repository (GPL-3.0-or-later) does **not** automatically apply to them.

**The complete list** (66 components, versions, copyright lines and all licence
texts) is generated at build time from the Qt kit's SPDX SBOMs and
[`LICENSES/`](LICENSES/) by
[`scripts/gen-third-party-licenses.py`](scripts/gen-third-party-licenses.py),
and published next to the binary as `THIRD_PARTY_LICENSES.txt` (linked in the
app footer).

## Summary and licence choices (review of 2026-11-28)

| Component | Version | Licence | How it is used / choice made |
|---|---|---|---|
| Qucs-S | 26.1.1 + `patches/` | GPL-2.0-or-later and GPL-3.0-or-later files (`COPYING` is GPL-2.0) | Compiled into the WASM binary. The combination is GPL-3.0 |
| Qucs-S Tools menu programs: RxCalc (`rxcalc` submodule, 0.7.0) and the S-parameter viewer (`qucs-s-spar-viewer` submodule, with QCustomPlot 2.1.1) | pinned by Qucs-S 26.1.1 | GPL-3.0-or-later | Compiled into the WASM binary (`adapters/tools/`). The filter, active filter, line calculator, attenuator and power combining tools are part of Qucs-S above |
| Qt Core, Gui, Widgets, Xml, PrintSupport, Svg, SvgWidgets, plugins | 6.10.3 | LGPL-3.0-only OR GPL-2.0-only OR GPL-3.0-only (or commercial) | Statically linked. **GPL-3.0-only chosen** |
| Qt for WebAssembly platform plugin (QWasmIntegrationPlugin) | 6.10.3 | GPL-3.0-only (or commercial) | **Only GPL-3.0 is available**, so the distributed binary is GPL-3.0 |
| DejaVu fonts (in the WASM platform plugin) | 2.37 | Bitstream-Vera | Embedded |
| zlib (Qt bundled) | 1.3.2 | Zlib | Linked (Qt, uploaded `.zip` inflation) |
| FreeType (Qt bundled) | 2.14.3 | FTL OR GPL-2.0-only | **FTL chosen** (GPL-2.0-only is not GPLv3-compatible). Credit in THIRD_PARTY_LICENSES.txt |
| HarfBuzz, libpng, libjpeg-turbo, PCRE2 (Qt bundled) | see generated file | MIT; Libpng/libpng-2.0; IJG + BSD-3-Clause; BSD-3-Clause with PCRE2 exception | Linked |
| Qt Core/Gui third-party parts (double-conversion, tinycbor, md4c, Unicode data, ...) | see generated file | BSD/MIT/CC0/Unicode-3.0/Apache-2.0/... | Linked |
| Emscripten runtime (musl, libc++, compiler-rt, JS support) | 4.0.7 | MIT; Apache-2.0 WITH LLVM-exception; MIT OR NCSA | Linked |
| ngspice (ngspice-wasm) | 47, `a80f6e3e`, 2 patches (`ngspice-wasm/patches/`) | BSD-3-Clause; KLU LGPL-2.1-or-later; numparam LGPL-2.0-or-later | Separate `ngspice.wasm` loaded in a Web Worker. LGPL parts are statically linked; full source and build scripts are published, so relinking is possible |
| Xyce (xyce-wasm, serial) | 7.10.0, `a592a42a`, no source patches | GPL-3.0-or-later | Separate `xyce.wasm` loaded in a Web Worker on first use. Source tarballs pinned in `xyce-wasm/xyce.lock` |
| Trilinos packages in xyce-wasm (Teuchos, Epetra, EpetraExt, Triutils, AztecOO, Belos, Ifpack, NOX/LOCA, TrilinosCouplings, Amesos, Sacado) | 14.4.0, 2 patches (`xyce-wasm/patches/trilinos/`) | BSD-3-Clause; Amesos, Sacado and some NOX/Belos/Ifpack/TrilinosCouplings files LGPL-2.1-or-later | Statically linked into `xyce.wasm`; full source and build scripts are published, so relinking is possible |
| KLU, BTF, COLAMD (copies bundled with Trilinos), SuiteSparse_config + AMD 7.8.3 | see `xyce-wasm/third-party.json` | KLU, BTF: LGPL-2.1-or-later; COLAMD, AMD: BSD-3-Clause | Statically linked into `xyce.wasm` |
| CLAPACK (reference BLAS + LAPACK in C) and the libf2c subset it uses | 3.2.1 | BSD-3-Clause; libf2c: HPND-style (AT&T/Lucent/Bellcore) | Statically linked into `xyce.wasm`. Subroutines rewritten to return `void` (`xyce-wasm/emscripten/clapack-void.py`) |
| GNU Octave (octave-wasm) | 10.3.0, emscripten-forge package `octave-10.3.0-pl5321h9022273_3` (SHA-256 in `octave-wasm/octave.lock`) | GPL-3.0-or-later | Separate `octave-cli.wasm` loaded in a Web Worker on first use of the Octave window. The package's recipe and patches ship in `octave-wasm/recipe/`; the Octave source is the GNU tarball named in `octave.lock` |
| Netlib BLAS/LAPACK, PCRE2, FreeType, LLVM Flang runtime (inside octave-wasm) | 3.12.1; 10.47; 2.14.1; 20.1.8 | BSD-3-Clause; BSD-3-Clause with PCRE2 exception; FTL OR GPL-2.0-only (**FTL chosen**); Apache-2.0 WITH LLVM-exception | Statically linked into `octave-cli.wasm` (listed in `octave-wasm/third-party.json`) |
| Emscripten runtime of octave-wasm | 3.1.73 | MIT; Apache-2.0 WITH LLVM-exception; MIT OR NCSA | Linked into `octave-cli.wasm` and the driver |
| Playwright (`@playwright/test` 1.57.0) | dev/test only | Apache-2.0 | Not distributed |
| Qucs-S component library and examples | 26.1.1 | Qucs-S (GPL) unless stated in the file | Shipped as data. `tests/projects` copies examples |
| Qucs-S Web brand assets | — | Project assets (`assets/`) | Not affiliated with Qucs-S. See `assets/brand/brand-guide.md` |

## Obligations met by every deployment
- `LICENSE.txt` (GPL-3.0), `THIRD_PARTY_LICENSES.txt` and this file are served next to the binary.
- Corresponding source: `BUILD-INFO.txt` names the exact Qucs-S Web and Qucs-S
  commits and toolchain versions. Everything needed to rebuild is in this
  repository (patches, `toolchain.lock`, Docker build).
- Upstream copyright notices are kept intact.

This is not legal advice. The trademark and name use of "Qucs-S" is covered in
`assets/brand/brand-guide.md` §10.
