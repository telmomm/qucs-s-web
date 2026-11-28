// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_unavailable.h"

#include <QtGui/QAction>
#include <QtWidgets/QDockWidget>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QMenuBar>

namespace qucsweb {

void disableUnavailableFeatures(QMainWindow *w)
{
    if (!w)
        return;
    const QString why = QObject::tr("GNU Octave is not available in the browser version of Qucs-S");

    // The dock is created hidden; hide it if a saved window state showed it.
    const auto docks = w->findChildren<QDockWidget *>();
    for (QDockWidget *dock : docks)
        if (dock->windowTitle().contains(QLatin1String("Octave"), Qt::CaseInsensitive))
            dock->hide();

    const auto menus = w->menuBar()->actions();
    for (QAction *m : menus) {
        if (!m->menu())
            continue;
        const auto items = m->menu()->actions();
        for (QAction *a : items) {
            if (a->text().remove(u'&').compare(QLatin1String("Octave Window"), Qt::CaseInsensitive) != 0)
                continue;
            a->blockSignals(true);
            a->setChecked(false);
            a->blockSignals(false);
            a->setEnabled(false);
            a->setText(QObject::tr("Octave Window (not available in the browser)"));
            a->setStatusTip(why);
            a->setToolTip(why);
        }
    }
}

} // namespace qucsweb
