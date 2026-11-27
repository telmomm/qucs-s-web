// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Adds a "Browser" menu (before "Help") with file transfer between the
// browser's virtual file system and the user's computer:
//   - Upload from computer...       (into ~/QucsWorkspace; a .zip is extracted)
//   - Download file to computer...  (any file of the virtual file system)
//   - Download folder as .zip...    (e.g. a whole Qucs project)
// Uses Qt's browser-native QFileDialog::getOpenFileContent/saveFileContent.
void installBrowserFilesMenu(QMainWindow *window);

// Finds Qucs-S's main window once it exists and installs the menu. Safe to
// call from the start-up hook, before QucsApp is created.
void installBrowserFilesMenuWhenReady();

} // namespace qucsweb
