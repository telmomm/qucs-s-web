# Simulators

Three simulators run inside the browser, compiled to WebAssembly: **ngspice**,
**Qucsator-RF** and **Xyce**. They use your computer's processor; nothing is
sent to a server. Choose one in the simulator selector of the toolbar, as on
the desktop, and start a simulation with *Simulation > Simulate* (F2). A long
run can be stopped from the simulation window.

:::{important}
Choose the simulator **before opening** a schematic made for Qucsator or
Xyce. As on the desktop, components that only one simulator has (harmonic
balance in Qucsator, for example) are not loaded while another simulator is
selected.
:::

## ngspice

The default simulator: ngspice 47. DC, AC, transient, noise and the other
ngspice analyses run as on the desktop, and results match desktop Qucs-S.

**XSPICE** is included: digital gates and flip-flops, ADC/DAC bridges,
analog code models (switch, magnetic core, s-domain transfer function, file
sources) and `POLY` sources simulate. The seven standard code model
libraries are built in; other `.cm` libraries cannot be loaded.

Differences from the desktop:

- FFT results have the same peaks but different bins: ngspice is built
  without FFTW, so it pads to a power of two.
- Verilog-A models compiled with OpenVAF (OSDI) are not available.

## Qucsator-RF

Qucs-S's RF and microwave simulator (Qucsator-RF 1.0.7). Choose
**Qucsator** in the selector. S-parameters, AC, DC, transient, harmonic
balance and noise work as on the desktop, with the same results.

Not available: Verilog-A modules loaded at run time, digital simulation and
ASCO optimisation.

## Xyce

Sandia's SPICE-compatible simulator (Xyce 7.10.0, serial). Choose **Xyce**
in the selector. DC and parameter sweeps, AC, transient, noise,
S-parameters, harmonic balance, DC and transient sensitivity and Xyce scripts
work as on the desktop.

Not available: parallel Xyce (MPI; the serial engine runs instead) and
Verilog-A plugins.

## How big a simulation can be

Simulations run on one processor core, in the background, so the app stays
responsive while they compute.

- **Memory:** each run can use up to 4 GB. Memory grows with *nodes × saved
  points*: a transient with about 100 million stored values (for example 100
  nodes × 1 million points) reaches the limit. ngspice then stops with "Not
  enough memory" and the app keeps working. Computers with little memory may
  reach the limit earlier.
- **Time:** there is no time limit; *Stop* ends a run at any moment. ngspice
  handles a million points of a small circuit in about 10 seconds.
  Qucsator's time grows quickly with circuit size: for circuits with
  hundreds of nodes, use ngspice.
- **Results:** a result file of a few hundred MB works, but takes seconds to
  load into the diagrams. Save only the points the diagram needs.

The measurements behind these numbers are in
[Local limits](../COMPATIBILITY.md#local-limits-in-browser-simulation).
