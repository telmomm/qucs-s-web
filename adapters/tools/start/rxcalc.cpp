// SPDX-License-Identifier: GPL-3.0-or-later
// Opens RxCalc (multistage receiver calculation) in-process (see
// start/filter.cpp).
#include "rxcalc.h"

namespace qucsweb::tools {

QWidget *startRxCalc(const QStringList &)
{
    static char name[] = "rxcalc";
    static char *argv[] = {name, nullptr};
    auto *w = new RxCalcApp(1, argv);
    w->showNormal();   // show() maximizes top-level windows on WebAssembly
    w->raise();
    adoptWindow(QUCSWEB_TOOL_ID, w);
    return w;
}

} // namespace qucsweb::tools
