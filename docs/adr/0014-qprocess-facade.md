# ADR-0014: QProcess facade instead of patching process call sites

- **Status:** Accepted (validated in Phase 1: upstream compiles and starts)
- **Date:** 2026-11-27
- **Refines:** ADR-0003 (decoupled simulation)

## Context
Qt for WebAssembly is built with `QT_FEATURE_process = -1`. `<QProcess>`
then declares only a stub class with a deleted constructor and the static
`splitCommand()`. The first unmodified WASM build failed in exactly 15
translation units, all because of `QProcess` (22 upstream files reference it:
simulation kernels, SPICE import, companion tools, Octave). Everything else
compiled.

Patching every call site would create a large, conflict-prone patch set
(ADR-0011 says to keep patches minimal).

## Decision
Provide a source-compatible `QProcess` for WASM in
`adapters/process/qucsweb_qprocess_shim.h` and **force-include** it
(`-include`) into every C++ translation unit of the WASM build:

1. The header includes Qt's real `qprocess.h` with the stub class renamed
   through a macro, so `QProcessEnvironment` (available on WASM) keeps working
   and the include guard neutralises every later inclusion, including those
   coming through umbrella headers such as `<QtCore>`.
2. It declares a `QProcess : QIODevice` with the enums, signals, slots and
   methods that upstream uses (inventory in docs/UPSTREAM_AUDIT.md §3).
3. Default behaviour: `start()` fails asynchronously with `FailedToStart` and a
   clear message, as a desktop QProcess does for a missing executable.
   `execute()` returns -2 and `startDetached()` returns false.
4. Extension point: `qucsweb::addProcessLauncher()` (several launchers, tried in order). A launcher can take over a
   start request (e.g. program basename `ngspice`), read the program,
   arguments, working directory and environment, then report output and
   completion through `qucsweb*` methods. This is where the Remote API and
   ngspice-wasm providers will plug in (WP5/WP4), **without patching
   `Ngspice::slotSimulate`** (TECHNICAL_DESIGN.md §4).
5. `QProcess::splitCommand(QStringView)` is not reimplemented: QtCore already
   exports it under the same mangled name.
6. Interactive programs (added 2026-12, for *View > Octave Window*): a
   launcher may install an input handler (`qucswebSetInputHandler`) that
   receives every `write()` to the running process's stdin, synchronously,
   and optionally an end-of-input handler (`closeWriteChannel()`). Output is
   streamed with `qucswebAppendOutput()` as it arrives, which emits
   `readyRead`/`readyReadStandardOutput`/`readyReadStandardError` per chunk,
   so upstream's line-by-line dialogue code (`qucs/octave_window.cpp`) works
   unchanged. Without a handler, stdin is discarded as before.
   `adapters/octave/qucsweb_octave_launcher.cpp` is the first user.

## Consequences
- Upstream process code compiles unmodified, and behaves on WASM as on a desktop
  without the external program installed. Upstream already handles that case
  with its own error messages.
- `waitForFinished()` cannot block for launcher-driven runs and returns false.
  Call sites that rely on synchronous waits (8 in upstream) must be checked
  when the simulation launcher is implemented.
- The facade depends on Qt's `qprocess.h` layout. Re-check it on every Qt bump
  (`#error` fires if a WASM Qt ever ships with `process` enabled).
- Signals `started` and `stateChanged` keep Qt's `QPrivateSignal` signature,
  so string-based `SIGNAL()` connections in upstream match.
