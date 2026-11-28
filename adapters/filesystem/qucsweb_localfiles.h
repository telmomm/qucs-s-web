// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Connects Qucs-S's File menu to the user's computer (web/runtime/
// qucs-web-files.js does the browser side):
//
//   File > Open...                    picks files on the computer, copies them
//                                     into ~/QucsWorkspace (where Qucs-S and
//                                     the simulator work) and opens them; a
//                                     .zip is extracted. Several files can be
//                                     picked at once (schematic + subcircuits,
//                                     .lib, ...).
//   File > Open from browser storage...  upstream's Open dialog, unchanged.
//   File > Save / Save All            upstream save into browser storage; a
//                                     file opened from the computer in a
//                                     Chromium browser is also written back.
//   File > Save to computer...        saves the current document and puts a
//                                     copy on the computer (save dialog, or a
//                                     download where the browser has none).
//
// Upstream code is not patched: the actions are re-wired at run time.
void installLocalFiles(QMainWindow *window);

} // namespace qucsweb
