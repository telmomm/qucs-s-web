# Third-party notices

Qucs-S Web combines several independently licensed components. The licence
of this repository (GPL-3.0-or-later) does **not** automatically apply to
them. This file is a working inventory and is **not** a legal review
(see [docs/PROJECT.md §17](docs/PROJECT.md)). It must be completed before the
first binary release (WP8).

| Component | Version | Licence (as found) | How it is used | Status |
|-----------|---------|--------------------|----------------|--------|
| Qucs-S | 26.1.1 | GPL-2.0 (`COPYING`); in `qucs/`, 323 of 340 `.cpp` files carry an "or any later version" header, 4 files (`qucsshortcutmanager.*`, `qucsshortcutdialog.*`) are GPL-3.0-or-later, and 17 `.cpp` files have no such header (they fall under `COPYING`) | Compiled into the WASM binary (submodule) | Verified on 2026-11-27 |
| qucsator_rf (Qucs-S submodule) | as pinned by Qucs-S | TBD | Not built in the first PoC | To review |
| qucs-s-spar-viewer (Qucs-S submodule) | as pinned by Qucs-S | TBD | Not built in the first PoC | To review |
| rxcalc (Qucs-S submodule) | as pinned by Qucs-S | TBD | Not built in the first PoC | To review |
| Qt (Core, Gui, Widgets, Xml, PrintSupport, Svg, SvgWidgets) | 6.10.3 | LGPL-3.0 / GPL-2.0 / GPL-3.0 (open-source options) | Statically linked into the WASM binary | To review per module |
| Emscripten runtime (musl, libc++, compiler-rt) | 4.0.7 | MIT / UIUC / Apache-2.0 WITH LLVM-exception | Linked into the WASM binary | To review |
| ngspice | TBD | Modified BSD plus per-file exceptions | ngspice-wasm and backend workers | To review in WP4 |
| wokwi/ngspice-wasm | `a0c3b1a` (2022-11-01) | MIT | Reference only (audit) | Not adopted |
| Qucs-S component library and examples | 26.1.1 | Same as Qucs-S unless stated in the file | Shipped as data | To review per model file |

## Obligations to satisfy for a binary release

- Ship the licence texts of every component in the deployed site.
- Publish the corresponding source: upstream commit, `patches/`, `toolchain.lock`
  and build scripts, so anyone can rebuild the exact artefact.
- Keep every upstream copyright notice intact.
- Static linking of LGPL Qt is acceptable because the complete application
  source is published under the GPL, which allows relinking.
