# ADR-0013: Asyncify for modal dialogs

- **Status:** Accepted. Validated in Phase 1: modal QMessageBox/QDialog work. Cost still to measure (Q4).
- **Date:** 2026-11-27

## Context
Upstream calls `QDialog::exec()` and similar at least 59 times in 25 files, plus static `QMessageBox`/`QFileDialog` helpers. The default Qt WASM build cannot re-enter the event loop.

## Decision
Link with `-sASYNCIFY -Os` for the PoC instead of rewriting dialogs to `open()`.

## Consequences
Larger binary and some CPU overhead. Measure in Phase 1 (Q4). JSPI (requires Qt built from source with `-feature-wasm-jspi`) is the later alternative.
