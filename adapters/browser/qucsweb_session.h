// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Session guards (browser side: web/runtime/qucs-web-session.js):
//   - publishes the documents with unsaved changes every second, so that
//     closing or reloading the tab asks for confirmation;
//   - shows whether the browser granted persistent storage, as a note in the
//     Browser menu and once in the status bar when it is not granted.
void installSessionGuards(QMainWindow *window);

} // namespace qucsweb
