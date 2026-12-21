// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

#include <QtCore/qglobal.h>

QT_BEGIN_NAMESPACE
class QMainWindow;
QT_END_NAMESPACE

namespace qucsweb {

// The Qucs-S Web documentation (https://qucs-s-web.readthedocs.io/).
extern const char *const kDocumentationUrl;

// Adds Help > "Qucs-S Web Manual" (what is different in the browser) at the
// top of the Help menu, which keeps upstream's own Qucs-S help entries.
void installHelpLinks(QMainWindow *window);

} // namespace qucsweb
