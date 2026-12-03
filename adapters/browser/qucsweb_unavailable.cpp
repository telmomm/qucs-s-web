// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_unavailable.h"

#include <QtCore/QFileInfo>
#include <QtGui/QAction>
#include <QtWidgets/QDockWidget>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QMenuBar>

namespace qucsweb {
namespace {

struct Unavailable {
    const char *text;    // upstream action text, without '&'
    const char *label;   // text shown instead
    const char *why;     // status tip / tool tip
    const char *unlessExists = nullptr;   // available after all if this file exists
};

const Unavailable kUnavailable[] = {
    {"Octave Window", QT_TRANSLATE_NOOP("QObject", "Octave Window (not available in the browser)"),
     QT_TRANSLATE_NOOP("QObject", "GNU Octave is not available in the browser version of Qucs-S")},
    // Tools > RF Layout runs the separate Qucs-RFLayout program, which is not
    // part of Qucs-S and has no browser build.
    {"RF Layout", QT_TRANSLATE_NOOP("QObject", "RF Layout (not available in the browser)"),
     QT_TRANSLATE_NOOP("QObject", "Qucs-RFLayout is a separate desktop program, not available in the browser")},
    // Tools > Data files converter runs qucsconv_rf, part of Qucsator-RF. The
    // simulation launcher runs it from qucsator-wasm; the placeholder exists
    // only when the build ships it (QucsWebWasm.cmake).
    {"Data files converter", QT_TRANSLATE_NOOP("QObject", "Data files converter (not available in the browser)"),
     QT_TRANSLATE_NOOP("QObject", "The converter (qucsconv_rf, part of Qucsator-RF) is not part of this build"),
     "/usr/local/bin/qucsconv_rf"},
};

void disableAction(QAction *a, const Unavailable &u)
{
    a->blockSignals(true);
    a->setChecked(false);
    a->blockSignals(false);
    a->setEnabled(false);
    a->setText(QObject::tr(u.label));
    a->setStatusTip(QObject::tr(u.why));
    a->setToolTip(QObject::tr(u.why));
}

void disableInMenu(QMenu *menu)
{
    const auto items = menu->actions();
    for (QAction *a : items) {
        if (a->menu()) {
            disableInMenu(a->menu());
            continue;
        }
        const QString text = a->text().remove(u'&');
        for (const Unavailable &u : kUnavailable)
            if (text.compare(QLatin1String(u.text), Qt::CaseInsensitive) == 0
                && !(u.unlessExists && QFileInfo::exists(QLatin1String(u.unlessExists))))
                disableAction(a, u);
    }
}

} // namespace

void disableUnavailableFeatures(QMainWindow *w)
{
    if (!w)
        return;

    // The dock is created hidden; hide it if a saved window state showed it.
    const auto docks = w->findChildren<QDockWidget *>();
    for (QDockWidget *dock : docks)
        if (dock->windowTitle().contains(QLatin1String("Octave"), Qt::CaseInsensitive))
            dock->hide();

    const auto menus = w->menuBar()->actions();
    for (QAction *m : menus)
        if (m->menu())
            disableInMenu(m->menu());
}

} // namespace qucsweb
