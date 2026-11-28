// SPDX-License-Identifier: GPL-3.0-or-later
// Opens Qucs-S's filter synthesis tool in-process: what qucs-filter/main.cpp
// does, minus QApplication, the translator (the web build is English) and
// the event loop. Compiled with prefix/filter.h, like the tool itself.
#include "qucsfilter.h"

bool loadSettings();
bool saveApplSettings(QucsFilter *qucs);

namespace qucsweb::tools {

QWidget *startFilter(const QStringList &)
{
    QucsSettings.x = 200;
    QucsSettings.y = 100;
    loadSettings();
    auto *w = new QucsFilter();
    w->move(QucsSettings.x, QucsSettings.y);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] { saveApplSettings(w); });
    return w;
}

} // namespace qucsweb::tools
