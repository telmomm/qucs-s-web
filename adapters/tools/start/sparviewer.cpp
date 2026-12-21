// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the S-parameter viewer in-process (see start/filter.cpp). Its theme
// style sheet goes to the viewer's window only (prefix/common.h redirects
// qApp->setStyleSheet), and Fusion style is not forced on Qucs-S.
#include "UI/qucs-s-spar-viewer.h"

#include <QtCore/QFileInfo>
#include <QtGui/QGuiApplication>
#include <QtGui/QScreen>
#include <QtWidgets/QMessageBox>

bool loadSettings();
bool saveApplSettings(Qucs_S_SPAR_Viewer *qucs);
bool loadTheme(const QString &themeName);

namespace qucsweb::tools {

QWidget *startSparViewer(const QStringList &args)
{
    QucsSettings.x = 200;
    QucsSettings.y = 100;
    loadSettings();
    if (!loadTheme(QucsSettings.theme)) {
        QucsSettings.theme = "light";
        loadTheme("light");
    }

    auto *w = new Qucs_S_SPAR_Viewer();
    // Qucs-S passes the open project folder: files there are watched.
    if (!args.isEmpty()) {
        const QFileInfo info(args.first());
        if (info.isDir())
            w->addPathToWatcher(info.absoluteFilePath());
        else if (info.isFile())
            w->addFile(info);
    }
    // Kept when closed: deleting the viewer crashes WebAssembly ("function
    // signature mismatch" in its destruction), which the desktop program,
    // ending with the viewer never deleted, does not reach.
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] { saveApplSettings(w); }, OnClose::Keep);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    w->resize(QSize(1200, 650));
    if (QScreen *screen = QGuiApplication::primaryScreen()) {
        QRect frame = w->frameGeometry();
        frame.moveCenter(screen->availableGeometry().center());
        w->move(frame.topLeft());
    }
    return w;
}

} // namespace qucsweb::tools
