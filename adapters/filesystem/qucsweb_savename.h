// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// Saving a document asks only for its name.
//
// On the desktop, saving a document that has no file name yet (File > Save,
// Save as, Save all, closing it, simulating it) opens Qucs-S's "Enter a
// Document Name" file dialog. In the browser that dialog would show the
// virtual file system (/home/web_user/QucsWorkspace), a folder that does not
// exist on the user's computer. This adapter replaces that one dialog with a
// prompt for the name: the document is saved where Qucs-S would save it (the
// open project, the document's own folder, otherwise QucsWorkspace), in the
// browser's storage. Upstream's saveAs() keeps doing the rest (extension,
// "already exists" question, saving).
//
// File > Open from browser storage (upstream's open dialog) starts in
// QucsWorkspace instead of the bare home directory. Other file dialogs
// (export, ...) are unchanged.
void installSaveNamePrompt(QMainWindow *window);

} // namespace qucsweb
