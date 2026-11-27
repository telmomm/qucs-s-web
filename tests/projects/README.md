# Reference projects

Real schematics saved by desktop Qucs-S, used for compatibility and
round-trip tests. All come from Qucs-S 26.1.1 (`b88d6fe`), `examples/`, and are
distributed under the Qucs-S licence (GPL).

| File | Upstream path | Covers |
|---|---|---|
| `AC_Passive_analysis.sch` | `templates_ngspice/AC_Passive_analysis.sch` | R, L, C; AC analysis |
| `RC_filter_FFT.sch` | `ngspice/General Electronics/RC_filter_FFT.sch` | RC; transient + FFT |
| `par_sweep_test.sch` | `ngspice/NGspice features/par_sweep_test.sch` | RLC; parameter sweep |
| `diode.sch` | `ngspice/Devices/diode.sch` | diode with a SPICE model card |
| `VoltageDoubler.sch` | `ngspice/RF/Power Detector/VoltageDoubler.sch` | Qucs diode; detector |
| `BJT_dc.sch` | `ngspice/Devices/BJT_dc.sch` | BJT; DC sweep |
| `active_bp.sch` | `ngspice/General Electronics/Active Filters/active_bp.sch` | op-amp; active filter |
| `example_sub_subcircuit.sch` + `example_subcircuit.sch` | `ngspice/Miscellaneous/` | subcircuit instances |
| `555timer_osc.sch` | `ngspice/General Electronics/555timer_osc.sch` | library component (`555_timer.lib`) |

Used by `tests/smoke/files.spec.mjs` (byte-identical upload/download) and
`tests/smoke/compat-desktop.spec.mjs` (desktop -> web -> desktop gives an
identical ngspice netlist). Upstream has no plain resistive-divider example;
R/L/C are covered by the first entries.
