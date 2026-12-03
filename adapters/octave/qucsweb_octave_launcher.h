// SPDX-License-Identifier: GPL-3.0-or-later
//
// Process launcher for "octave" (ADR-0014): runs the interactive Octave
// session of View > Octave Window (upstream qucs/octave_window.cpp) on
// octave-wasm, through web/runtime/qucs-web-octave.js.
#pragma once

namespace qucsweb {
// True when this build ships octave-wasm (CMake: QUCSWEB_HAVE_OCTAVE).
bool octaveAvailable();
// Registers the launcher (no-op without octave-wasm or outside WASM).
void installOctaveLauncher();
} // namespace qucsweb
