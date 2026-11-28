// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the power combining tool in-process (see start/filter.cpp).
#include "qucspowercombiningtool.h"

bool loadSettings();
bool saveApplSettings(QucsPowerCombiningTool *qucs);

namespace qucsweb::tools {

QWidget *startPowerCombining(const QStringList &)
{
    QucsSettings.x = 200;
    QucsSettings.y = 100;
    loadSettings();
    auto *w = new QucsPowerCombiningTool();
    w->resize(350, 350);
    w->move(QucsSettings.x, QucsSettings.y);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] { saveApplSettings(w); });
    return w;
}

} // namespace qucsweb::tools
