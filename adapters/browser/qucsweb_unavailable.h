// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Turns off upstream features that need a desktop program the browser build
// cannot run, instead of letting them fail with "Failed to execute":
//   - View > Octave Window (GNU Octave; docs/COMPATIBILITY.md);
//   - Tools > RF Layout (separate Qucs-RFLayout program);
//   - Tools > Data files converter (qucsconv_rf, Qucsator-RF), only when the
//     build does not ship qucsator-wasm's converter.
void disableUnavailableFeatures(QMainWindow *window);

} // namespace qucsweb
