<!-- SPDX-License-Identifier: CC-BY-4.0 -->
# Lab: Find the cutoff of an RC low-pass filter

**Goal (15 minutes):** Predict the cutoff of a first-order RC filter and find
it in an AC sweep. Everything in this lab runs in the simulator.

## Circuit

[Open the circuit in Qucs-S Web](https://telmomm.github.io/qucs-s-web/qucs-s.html?open=https://github.com/telmomm/qucs-s-web/blob/main/ngspice-wasm/examples/ac/rc_lowpass_ac.sch&sim=ngspice).
You can also download the [schematic](../../ngspice-wasm/examples/ac/rc_lowpass_ac.sch)
and use **File > Open**.

An AC source drives `in` at 1 V. A 1 kΩ resistor connects `in` to `out`, and a
100 nF capacitor connects `out` to ground. The output is measured across the
capacitor. Calculate `f_c = 1 / (2πRC)` before running the sweep.

## Run and observe

1. Keep **Ngspice** selected. The schematic's AC block sweeps from 10 Hz to
   100 kHz on a logarithmic grid. Choose **Simulation > Simulate**.
2. Place a **Tabular** diagram from **Diagrams**. With the Ngspice dataset
   selected, add `ac.v(out)` and use **magnitude/angle (degree)** for the number
   notation. The first column is frequency in Hz. Since the input is 1 V,
   the magnitude in volts is also the numerical voltage gain.
3. Find the row nearest your predicted cutoff. Expect about **0.71 V** and
   **−45°** near **1.59 kHz**. That magnitude is 1/√2 of the low-frequency
   output, or about −3 dB. The sweep samples discrete frequencies, so the
   row need not be exactly at the cutoff.

| Frequency | Approximate output magnitude | Approximate phase |
| --- | ---: | ---: |
| 10 Hz | 1.00 V | −0.36° |
| 1.585 kHz (nearest sample) | 0.71 V | −45° |
| 10 kHz | 0.16 V | −81° |

## Questions

1. Compared with 10 Hz, does the 10 kHz output get larger or smaller? What
   does the capacitor do to the signal as frequency rises?
2. What happens to the cutoff if you double the capacitance to 200 nF?
   Predict the frequency first, then try it on a copy of the schematic.
