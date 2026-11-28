# Adapters

Web-specific code that lives **outside** the upstream tree. Each adapter is
reached from upstream through the smallest possible hook (a patch in `patches/`).

| Folder | Purpose | Phase |
|---|---|---|
| `process/` | QProcess facade for WASM, force-included (ADR-0014) | 1 |
| `browser/` | Start-up hook (`qucsweb_startup.cpp`: IDBFS persistence of the home directory), version info | 2 |
| `filesystem/` | "Browser" menu: upload and download, folder as .zip (minimal ZIP writer) | 2 |
| `simulation/` | ngspice placeholder (browser defaults seeded at start-up). Later the ngspice-wasm launcher behind the QProcess facade (ADR-0014/0015) | 3 |

All new files: `SPDX-License-Identifier: GPL-3.0-or-later`, namespace `qucsweb`.
