// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_session.h"

#if defined(__EMSCRIPTEN__)

#include "filesystem/qucsweb_qucsapp.h"

#include <QtCore/QJsonArray>
#include <QtCore/QJsonDocument>
#include <QtCore/QPointer>
#include <QtCore/QTimer>
#include <QtGui/QAction>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QStatusBar>
#include <emscripten.h>

#include <memory>

// clang-format off

// Publishes the list of modified documents for the beforeunload handler.
EM_JS(void, qucsweb_session_set_unsaved, (const char *jsonPtr), {
    const s = (globalThis.qucsWebSession = globalThis.qucsWebSession || { unsaved: [], persisted: null });
    s.unsaved = JSON.parse(UTF8ToString(jsonPtr));
});

// Persistent storage: 1 granted, 0 not granted, -1 pending, -2 unsupported.
EM_JS(int, qucsweb_session_persisted, (), {
    const s = globalThis.qucsWebSession;
    if (!s || s.persisted === null || s.persisted === undefined) return -1;
    if (s.persistSupported === false) return -2;
    return s.persisted ? 1 : 0;
});

// clang-format on

namespace qucsweb {
namespace {

const char *kStorageNoteName = "qucsweb_storage_note";

QString storageText(int state)
{
    switch (state) {
    case 1:
        return QObject::tr("Browser storage: persistent");
    case 0:
        return QObject::tr("Browser storage: may be cleared when disk space is low");
    case -2:
        return QObject::tr("Browser storage: persistence not supported");
    default:
        return QObject::tr("Browser storage: checking...");
    }
}

// Adds (or updates) a disabled note at the end of the Browser menu.
void showStorageState(QMainWindow *w, int state)
{
    QMenu *menu = w->findChild<QMenu *>(QStringLiteral("qucsweb_browser_menu"));
    if (!menu)
        return;
    QAction *note = nullptr;
    const auto actions = menu->actions();
    for (QAction *a : actions)
        if (a->objectName() == QLatin1String(kStorageNoteName))
            note = a;
    if (!note) {
        note = menu->addAction(QString());
        note->setObjectName(QLatin1String(kStorageNoteName));
        note->setEnabled(false);
    }
    note->setText(storageText(state));
}

} // namespace

void installSessionGuards(QMainWindow *w)
{
    if (!w || w->property("qucsweb_session_installed").toBool())
        return;
    w->setProperty("qucsweb_session_installed", true);

    auto *timer = new QTimer(w);
    timer->setInterval(1000);
    auto lastUnsaved = std::make_shared<QByteArray>();
    auto lastStorage = std::make_shared<int>(-3);
    QPointer<QMainWindow> win(w);
    QObject::connect(timer, &QTimer::timeout, w, [win, lastUnsaved, lastStorage] {
        if (!win)
            return;
        const QByteArray json =
            QJsonDocument(QJsonArray::fromStringList(app::modifiedDocuments())).toJson(QJsonDocument::Compact);
        if (json != *lastUnsaved) {
            *lastUnsaved = json;
            qucsweb_session_set_unsaved(json.constData());
        }
        const int storage = qucsweb_session_persisted();
        if (storage != *lastStorage) {
            *lastStorage = storage;
            showStorageState(win, storage);
            if (storage == 0 && win->statusBar())
                win->statusBar()->showMessage(
                    QObject::tr("This browser did not grant persistent storage: keep copies of your "
                                "work with File > Save to computer."),
                    15000);
        }
    });
    timer->start();
}

} // namespace qucsweb

#else

namespace qucsweb {
void installSessionGuards(QMainWindow *) {}
} // namespace qucsweb

#endif
