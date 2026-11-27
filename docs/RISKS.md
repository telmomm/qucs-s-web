# Risk register

| ID | Risk | Impact | Likelihood | Mitigation | Owner WP | Status |
|---|---|---|---|---|---|---|
| R1 | Qt modules unavailable on WASM (PrintSupport confirmed unsupported) | High | High | Optional-printing patch; early PoC | WP2 | Open |
| R2 | Heavy `QProcess` use (22 files) | High | Certain | Simulation adapter; guards | WP5 | Open |
| R3 | File-system access (35 static `QFileDialog` calls) | High | Certain | Filesystem adapter | WP3 | Open |
| R4 | Modal `exec()` (59+) breaks without Asyncify | High | Certain | ADR-0013 | WP2 | Open |
| R5 | Binary size / load time too large | Medium | Medium | `-Os`, brotli, lazy-loaded library data | WP2 | Open |
| R6 | Frequent upstream changes conflict with patches | High | Medium | Small patches, upstream guards, CI | WP8 | Open |
| R7 | ngspice does not fully compile to WASM | Medium | Medium | Remote first; limited scope | WP4 | Open |
| R8 | Numerical result mismatch | High | Low | Tolerance-based regression | WP5 | Open |
| R9 | Resource abuse / malicious netlists | High | Medium | Sandboxing, quotas | WP6/7 | Open |
| R10 | Browser differences | Medium | Medium | Browser matrix | WP2/3 | Open |
| R11 | Licence misattribution | High | Low | ADR-0007, THIRD_PARTY_NOTICES | WP8 | Mitigating |
| R12 | Docker amd64 emulation on Apple Silicon is slow | Low | High | Cache layers; native dev build allowed | WP2 | Open |
