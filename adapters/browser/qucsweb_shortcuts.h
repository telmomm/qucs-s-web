// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Keyboard shortcuts the browser keeps for itself.
//
// Some Qucs-S shortcuts are also browser shortcuts that a web page cannot
// override in a normal tab: Ctrl+W (Insert > Wire) closes the tab, Ctrl+N
// (File > New) opens a browser window, Ctrl+PgUp/PgDn switch browser tabs...
// (Cmd instead of Ctrl on a Mac). This adapter:
//   - on Windows and Linux, gives each of those commands a second shortcut
//     with Alt added (Ctrl+Alt+W for Wire, ...), shown in the menus; the
//     desktop shortcut stays assigned too;
//   - on a Mac, lets the Control key give them (Control+W for Wire): the
//     browser keeps Cmd+W and Cmd+Option+W, but not Control+W;
//   - adds View > Full Screen with Desktop Shortcuts: in Chrome and Edge, full
//     screen with the Keyboard Lock API lets the page receive Ctrl+W and the
//     others, so they work exactly as on the desktop (hold Esc to leave);
//   - makes Ctrl+V paste in Firefox and Safari, where Qt 6.10 never receives
//     the browser's paste event (with web/runtime/qucs-web-keys.js).
void installBrowserShortcuts(QMainWindow *window);

} // namespace qucsweb
