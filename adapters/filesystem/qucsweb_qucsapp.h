// SPDX-License-Identifier: GPL-3.0-or-later
// The few QucsApp entry points the browser adapters need. Isolated in one
// translation unit (qucsweb_qucsapp.cpp), the only adapter that includes
// upstream headers.
#pragma once

#include <QtCore/QString>
#include <QtCore/QStringList>

class QMainWindow;

namespace qucsweb::app {

QMainWindow *mainWindow();
// Opens (or switches to) a document, as File > Open does.
bool openDocument(const QString &path);
bool isDocumentOpen(const QString &path);
// Absolute file name of the current document; empty when untitled.
QString currentDocumentPath();
// File names of the open documents with unsaved changes ("untitled" for a
// document that was never saved).
QStringList modifiedDocuments();
// Upstream actions, unchanged.
void fileOpenDialog();
void fileSave();
void fileSaveAll();

} // namespace qucsweb::app
