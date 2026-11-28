// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the transmission line calculator in-process (see start/filter.cpp).
// Its input values are kept in QucsWorkspace/transrc, as on the desktop.
#include "qucstrans.h"

bool loadSettings();
bool saveApplSettings(QucsTranscalc *qucs);

namespace qucsweb::tools {

QWidget *startTranscalc(const QStringList &)
{
    QucsSettings.x = 100;
    QucsSettings.y = 50;
    QucsSettings.dx = 540;
    QucsSettings.dy = 400;
    QucsSettings.font = QFont("Helvetica", 12);
    QucsSettings.length_unit = 0;
    QucsSettings.res_unit = 0;
    QucsSettings.ang_unit = 0;
    QucsSettings.freq_unit = 0;
    QucsSettings.QucsHomeDir.setPath(QDir::homePath() + "/QucsWorkspace");
    loadSettings();
    // Not QApplication::setFont(QucsSettings.font): that would change Qucs-S too.

    auto *w = new QucsTranscalc();
    w->resize(QucsSettings.dx, QucsSettings.dy);
    w->move(QucsSettings.x, QucsSettings.y);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    w->loadFile(QucsSettings.QucsHomeDir.filePath("transrc"));
    w->setMode(QucsSettings.Mode);
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] {
        saveApplSettings(w);
        w->saveModes(QucsSettings.QucsHomeDir.filePath("transrc"));
    });
    return w;
}

} // namespace qucsweb::tools
