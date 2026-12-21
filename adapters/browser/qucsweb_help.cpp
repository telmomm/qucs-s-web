// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_help.h"

#include <QtCore/QUrl>
#include <QtGui/QAction>
#include <QtGui/QDesktopServices>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QMenuBar>

namespace qucsweb {

const char *const kDocumentationUrl = "https://qucs-s-web.readthedocs.io/en/latest/";

void installHelpLinks(QMainWindow *w)
{
    if (!w || w->findChild<QAction *>(QStringLiteral("qucsweb_manual")))
        return;
    QMenu *help = nullptr;
    const auto bar = w->menuBar()->actions();
    for (QAction *a : bar)
        if (a->menu() && a->text().remove(u'&').compare(QStringLiteral("Help"), Qt::CaseInsensitive) == 0)
            help = a->menu();
    if (!help)
        return;
    auto *manual = new QAction(QObject::tr("Qucs-S &Web Manual..."), w);
    manual->setObjectName(QStringLiteral("qucsweb_manual"));
    manual->setStatusTip(QObject::tr("What is different in the browser: files, simulators, shortcuts, limits "
                                     "(opens in a new tab)"));
    QObject::connect(manual, &QAction::triggered, w,
                     [] { QDesktopServices::openUrl(QUrl(QString::fromLatin1(kDocumentationUrl))); });
    const auto items = help->actions();
    QAction *first = items.isEmpty() ? nullptr : items.first();
    help->insertAction(first, manual);
    help->insertSeparator(first);
}

} // namespace qucsweb
