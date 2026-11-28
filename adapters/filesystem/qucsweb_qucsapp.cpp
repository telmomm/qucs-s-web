// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_qucsapp.h"

// Upstream Qucs-S headers (include paths set in adapters/CMakeLists.txt).
#include "main.h"
#include "qucs.h"
#include "qucsdoc.h"

#include <QtCore/QFileInfo>
#include <QtGui/QAction>

namespace qucsweb::app {

QMainWindow *mainWindow()
{
    return QucsMain;
}

bool openDocument(const QString &path)
{
    if (!QucsMain)
        return false;
    // slotOpenRecentFile() is upstream's public "open this path" slot: it
    // calls gotoPage() and also records the file in File > Recent files.
    QAction action(QucsMain);
    action.setData(path);
    QObject::connect(&action, &QAction::triggered, QucsMain, &QucsApp::slotOpenRecentFile);
    action.trigger();
    return QucsMain->findDoc(path) != nullptr;
}

bool isDocumentOpen(const QString &path)
{
    return QucsMain && QucsMain->findDoc(path) != nullptr;
}

QString currentDocumentPath()
{
    QucsDoc *doc = QucsMain ? QucsMain->getDoc() : nullptr;
    return doc ? doc->getDocName() : QString();
}

QStringList modifiedDocuments()
{
    QStringList names;
    if (!QucsMain)
        return names;
    QucsDoc *doc = nullptr;
    for (int i = 0; (doc = QucsMain->getDoc(i)) != nullptr; ++i) {
        if (!doc->getDocChanged())
            continue;
        const QString name = doc->getDocName();
        names << (name.isEmpty() ? QStringLiteral("untitled") : QFileInfo(name).fileName());
    }
    return names;
}

void fileOpenDialog()
{
    if (QucsMain)
        QucsMain->slotFileOpen();
}

void fileSave()
{
    if (QucsMain)
        QucsMain->slotFileSave();
}

void fileSaveAll()
{
    if (QucsMain)
        QucsMain->slotFileSaveAll();
}

} // namespace qucsweb::app
