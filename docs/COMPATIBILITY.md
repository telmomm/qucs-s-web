# Compatibility matrix

Status values: Pending · Works · Partial · Broken · Excluded. Each "Works" needs a test in `tests/`.

| Feature | Initial target | Status | Test | Notes |
|---|---|---|---|---|
| GUI start | Yes | Pending | `tests/smoke/` | M1 |
| Schematic editor | Yes | Pending | | M2 |
| Add components | Yes | Pending | | |
| Edit properties | Yes | Pending | | Modal dialogs → Asyncify |
| Connect components | Yes | Pending | | |
| Save schematic | Yes | Pending | | |
| Open schematic | Yes | Pending | | |
| Import/export project | Yes | Pending | | M3 |
| Persistence across reload | Yes | Pending | | Q5 |
| Component library | Evaluate | Pending | | `library/` preload ~4 MB |
| External models | Evaluate | Pending | | |
| DC analysis | Yes, remote first | Pending | `tests/simulation/` | |
| AC analysis | Yes, remote first | Pending | | |
| Transient analysis | Yes, remote first | Pending | | |
| Plots / diagrams | Yes | Pending | | |
| Subcircuits | Evaluate | Pending | | |
| Printing | No (Qt WASM limitation) | Excluded | | Replace with PDF/SVG download |
| OSDI / Verilog-A models (`QLibrary`) | No | Excluded | | Q11 |
| Octave integration | No | Excluded | | Q12 |
| Companion tools (filter, transcalc, attenuator…) | Later | Not started | | Separate binaries |
| Qucsator-RF engine | Evaluate | Not started | | Q8 |
| Xyce | Future | Not started | | |
| External scripts | Not by default | Excluded | | Security §12.3 |
| Hardware integration | Future / REMELEC | Excluded from core | | |

## Browsers
| Browser | Version | Status |
|---|---|---|
| Chromium-based | current | Pending |
| Firefox | current | Pending |
| Safari | — | After validation |
