# Adapters

Web-specific code that lives **outside** the upstream tree. Each adapter is
reached from upstream through the smallest possible hook (a patch in `patches/`).

| Folder | Purpose | Phase |
|---|---|---|
| `browser/` | JS glue, version info, page lifecycle (e.g. unsaved-changes guard) | 1–2 |
| `filesystem/` | Upload/download, project zip, IDBFS/OPFS persistence | 2 |
| `simulation/` | `SimulationProvider` interface: `UnsupportedProvider`, `RemoteApiProvider`, `LocalWasmProvider` | 3–5 |

All new files: `SPDX-License-Identifier: GPL-3.0-or-later`, namespace `qucsweb`.
