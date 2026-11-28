// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the active filter synthesis tool in-process (see start/filter.cpp).
#include "qucsactivefilter.h"

bool loadSettings();
bool saveApplSettings(QucsActiveFilter *qucs);

namespace qucsweb::tools {

QWidget *startActiveFilter(const QStringList &)
{
    QucsSettings.x = 200;
    QucsSettings.y = 100;
    QucsSettings.showConsole = true;
    loadSettings();
    auto *w = new QucsActiveFilter();
    w->move(QucsSettings.x, QucsSettings.y);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] { saveApplSettings(w); });
    return w;
}

} // namespace qucsweb::tools
