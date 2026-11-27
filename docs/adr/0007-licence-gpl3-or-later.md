# ADR-0007: Licence GPL-3.0-or-later

- **Status:** Accepted
- **Date:** 2026-11-27

## Context
The goal is to publish everything as open source, compatibly with all incorporated tools. Inspection of Qucs-S 26.1.1:
- `COPYING` is the GPL-2.0 text.
- Most source headers are "GPL version 2 or (at your option) any later version".
- `qucs/qucsshortcutmanager.{h,cpp}` and `qucs/dialogs/qucsshortcutdialog.{h,cpp}` are **GPL-3.0-or-later**.

So the combined Qucs-S binary can only be distributed under GPL-3.0 (or later).

Compatibility of the other components with GPLv3:
- Qt 6 open-source modules: LGPL-3.0 / GPL-3.0, compatible. Static linking into WASM is fine because the full source is published.
- Emscripten runtime: MIT, UIUC, Apache-2.0 WITH LLVM-exception, all compatible with GPLv3.
- ngspice: modified BSD (+ per-file terms to verify in WP4), compatible.
- wokwi/ngspice-wasm: MIT, compatible.

## Decision
- Root licence: **GPL-3.0-or-later** for the Qucs-S Web code, patches and adapters.
- `ngspice-wasm/` and `simulation-backend/` also default to GPL-3.0-or-later while they are in the monorepo. When split out, a more permissive licence (e.g. MIT/BSD for ngspice-wasm, to match ngspice) **may** be chosen, because they contain no Qucs-S code. That is decided at split time.
- SPDX headers: `SPDX-License-Identifier: GPL-3.0-or-later` in every new source file.

## Consequences
Releases ship all licence texts and the corresponding source (THIRD_PARTY_NOTICES.md). This is not legal advice; a formal review is still required before the first binary release (WP8).
