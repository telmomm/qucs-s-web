// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

#include <QtCore/QStringList>

QT_BEGIN_NAMESPACE
class QMainWindow;
class QWidget;
QT_END_NAMESPACE

namespace qucsweb {

// Adds a "Browser" menu (before "Help") with file transfer between the
// browser's virtual file system and the user's computer:
//   - Upload from computer...       (into ~/QucsWorkspace; a .zip is extracted)
//   - Download file to computer...  (any file of the virtual file system)
//   - Download folder as .zip...    (e.g. a whole Qucs project)
// Uses Qt's browser-native QFileDialog::getOpenFileContent/saveFileContent.
void installBrowserFilesMenu(QMainWindow *window);

// ~/QucsWorkspace (created if needed): where uploads and opened files go.
QString workspaceDir();

// File name part of a browser-reported name; empty if unusable.
QString safeFileName(const QString &reported);

// Extracts an uploaded .zip into QucsWorkspace, keeping its folders (asks
// before replacing files). Returns the files written; *ok is false on error
// or when the user declined.
QStringList extractZipIntoWorkspace(QWidget *parent, const QString &name, const QByteArray &content,
                                    bool *ok = nullptr);

// Finds Qucs-S's main window once it exists and installs the menu. Safe to
// call from the start-up hook, before QucsApp is created. Also installs the
// local-file File > Open/Save integration (qucsweb_localfiles.h).
void installBrowserFilesMenuWhenReady();

} // namespace qucsweb
