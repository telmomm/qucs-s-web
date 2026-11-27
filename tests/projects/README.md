# Reference projects

Schematics used for compatibility and round-trip tests. Record where each one
comes from and under which licence.

| File | Source | Licence | Used by |
|---|---|---|---|
| `upstream-examples/AC_Passive_analysis.sch` | Qucs-S 26.1.1 `examples/templates_ngspice/AC_Passive_analysis.sch` (`b88d6fe`) | Qucs-S (GPL) | `tests/smoke/files.spec.mjs` (upload/download round trip, byte-identical) |

To do (ROADMAP Phase 2): RC, RL, resistive divider, diode, BJT, op-amp,
subcircuit, external model.
