// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

namespace qucsweb {

// Installs the process launcher (ADR-0014) that runs "ngspice" in the
// browser, through the JavaScript engine bridge globalThis.qucsWebSim
// (web/runtime/qucs-web-sim.js, ngspice-wasm in a Web Worker; ADR-0015).
//
// Contract with upstream (TECHNICAL_DESIGN.md §4): Ngspice::slotSimulate
// writes spice4qucs.cir and .spiceinit into the QProcess working directory and
// starts `<ngspice> [params] spice4qucs.cir`. The launcher sends every regular
// file of that directory to the engine, writes the files the engine produced
// back into the same directory, forwards stdout/stderr and reports the exit
// code, so upstream's output parsing and dataset conversion run unchanged.
void installSimulationLauncher();

} // namespace qucsweb
