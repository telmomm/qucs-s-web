// SPDX-License-Identifier: GPL-3.0-or-later
// Opens the attenuator synthesis tool in-process (see start/filter.cpp).
#include "qucsattenuator.h"

bool loadSettings();
bool saveApplSettings(QucsAttenuator *qucs);

namespace qucsweb::tools {

QWidget *startAttenuator(const QStringList &)
{
    QucsSettings.x = 200;
    QucsSettings.y = 100;
    loadSettings();
    auto *w = new QucsAttenuator();
    w->move(QucsSettings.x, QucsSettings.y);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    adoptWindow(QUCSWEB_TOOL_ID, w, [w] { saveApplSettings(w); });
    return w;
}

} // namespace qucsweb::tools
