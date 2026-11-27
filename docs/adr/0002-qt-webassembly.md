# ADR-0002: Qt for WebAssembly as interface technology

- **Status:** Accepted. Gate G1 passed on 2026-11-27 (docs/FEASIBILITY_REPORT.md)
- **Date:** 2026-11-27

## Context
Qucs-S is a Qt 6 Widgets application. Qt for WebAssembly can compile Widgets applications for the browser.

## Decision
Compile the original application with Qt for WebAssembly + Emscripten.

## Consequences
Accepted only when the real Qucs-S compiles and runs with reasonable changes. If Gate G1 fails, scope is revisited; a custom editor is not an automatic fallback (ADR-0006).
