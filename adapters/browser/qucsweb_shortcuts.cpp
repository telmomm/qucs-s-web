// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_shortcuts.h"

#if defined(__EMSCRIPTEN__)

#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QMimeData>
#include <QtCore/QPointer>
#include <QtCore/QTimer>
#include <QtGui/QAction>
#include <QtGui/QClipboard>
#include <QtGui/QKeyEvent>
#include <QtGui/QKeySequence>
#include <QtGui/private/qguiapplication_p.h>
#include <QtGui/qpa/qplatformclipboard.h>
#include <QtGui/qpa/qplatformintegration.h>
#include <QtGui/qpa/qwindowsysteminterface.h>
#include <QtWidgets/QApplication>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QMenuBar>
#include <QtWidgets/QMessageBox>
#include <QtWidgets/QStatusBar>
#include <emscripten.h>

#include <cstdlib>

// clang-format off

// 1: full screen with the keyboard locked (Chromium); 2: full screen only
// (no Keyboard Lock API, e.g. Firefox); 0: refused. Must run during a user
// action (a menu click or a key press is one).
EM_JS(int, qucsweb_fullscreen_enter, (), {
    const el = document.documentElement;
    if (!el.requestFullscreen) return 0;
    const lock = navigator.keyboard && typeof navigator.keyboard.lock === "function";
    el.requestFullscreen({ navigationUI: "hide" }).then(() => {
        // Without a key list every key is captured, including the browser's
        // own shortcuts. Holding Esc still leaves full screen.
        if (lock) navigator.keyboard.lock().catch(() => {});
    }).catch(() => {});
    return lock ? 1 : 2;
});

EM_JS(void, qucsweb_fullscreen_leave, (), {
    if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
});

EM_JS(int, qucsweb_fullscreen_active, (), {
    return document.fullscreenElement ? 1 : 0;
});

EM_JS(int, qucsweb_is_mac, (), {
    const p = navigator.platform || (navigator.userAgentData && navigator.userAgentData.platform) || "";
    return /Mac/.test(p) ? 1 : 0;
});

// Text of a Ctrl+V that web/runtime/qucs-web-keys.js took from the browser
// (Firefox, Safari), as JSON {text, html}; 0 when there is none.
EM_JS(char *, qucsweb_take_paste, (), {
    const c = globalThis.qucsWebClipboard;
    if (!c || !c.pending) return 0;
    const p = c.pending;
    c.pending = null;
    return stringToNewUTF8(JSON.stringify(p));
});

// clang-format on

namespace qucsweb {
namespace {

// Shortcuts that Chromium and Firefox keep in a normal tab (pages never see
// them): new/close tab or window, reopen tab, next/previous tab, quit. Qt's
// Ctrl is Cmd on a Mac, where the same keys are reserved with Cmd.
const QKeySequence kReserved[] = {
    QKeySequence(Qt::CTRL | Qt::Key_W),
    QKeySequence(Qt::CTRL | Qt::SHIFT | Qt::Key_W),
    QKeySequence(Qt::CTRL | Qt::Key_N),
    QKeySequence(Qt::CTRL | Qt::SHIFT | Qt::Key_N),
    QKeySequence(Qt::CTRL | Qt::Key_T),
    QKeySequence(Qt::CTRL | Qt::SHIFT | Qt::Key_T),
    QKeySequence(Qt::CTRL | Qt::Key_PageUp),
    QKeySequence(Qt::CTRL | Qt::Key_PageDown),
    QKeySequence(Qt::CTRL | Qt::Key_Tab),
    QKeySequence(Qt::CTRL | Qt::SHIFT | Qt::Key_Tab),
    QKeySequence(Qt::CTRL | Qt::SHIFT | Qt::Key_Q),
    QKeySequence(Qt::CTRL | Qt::Key_Q),
};

bool isReserved(const QKeySequence &key)
{
    for (const QKeySequence &r : kReserved)
        if (key == r)
            return true;
    return false;
}

QKeySequence withAlt(const QKeySequence &key)
{
    const QKeyCombination c = key[0];
    return QKeySequence(QKeyCombination(c.keyboardModifiers() | Qt::AltModifier, c.key()));
}

// Windows and Linux: every action of the main window whose (first) shortcut
// the browser keeps gets the same shortcut with Alt added, first so the menus
// show it. Not on a Mac (see MacControlKeys).
QStringList addAlternatives(QMainWindow *w)
{
    QStringList added;
    QList<QKeySequence> taken;
    const auto all = w->findChildren<QAction *>();
    for (QAction *a : all)
        for (const QKeySequence &k : a->shortcuts())
            taken << k;
    for (QAction *a : all) {
        const QList<QKeySequence> keys = a->shortcuts();
        if (keys.size() != 1 || !isReserved(keys.first()))
            continue;
        const QKeySequence alt = withAlt(keys.first());
        if (taken.contains(alt)) {
            qWarning("Qucs-S Web: %s is taken; no alternative for %s", qPrintable(alt.toString()),
                     qPrintable(keys.first().toString()));
            continue;
        }
        a->setShortcuts({alt, keys.first()});
        taken << alt;
        added << QStringLiteral("%1 → %2").arg(keys.first().toString(QKeySequence::NativeText),
                                               alt.toString(QKeySequence::NativeText));
    }
    return added;
}

// On a Mac, Qt for WebAssembly reads Cmd as Ctrl and the Control key as Meta.
// Browsers keep Cmd+W, Cmd+N, ... and Cmd+Option+W too (Safari and Edge close
// tabs with it), and Option changes the key ("∑" for W), but they leave
// Control+W, Control+N, ... to the page. So for the shortcuts the browser
// keeps, Control+<key> (Meta for Qt) is turned into Qt's Ctrl+<key>: Control+W
// draws a wire, which is also what the menus show ("Ctrl+W"), and what
// desktop Qucs-S users on Windows and Linux press. The key is sent again
// through Qt's window system interface, as the paste bridge does: Qt for
// WebAssembly ignores keyboard events made in JavaScript.
class MacControlKeys : public QObject
{
public:
    using QObject::QObject;

protected:
    bool eventFilter(QObject *, QEvent *event) override
    {
        if (event->type() != QEvent::KeyPress && event->type() != QEvent::KeyRelease)
            return false;
        auto *k = static_cast<QKeyEvent *>(event);
        const Qt::KeyboardModifiers mods = k->modifiers() & ~Qt::KeypadModifier;
        if (!(mods & Qt::MetaModifier) || (mods & (Qt::ControlModifier | Qt::AltModifier)))
            return false;
        const Qt::KeyboardModifiers asCtrl = (mods & ~Qt::MetaModifier) | Qt::ControlModifier;
        if (!isReserved(QKeySequence(QKeyCombination(asCtrl, Qt::Key(k->key())))))
            return false;
        QWindowSystemInterface::handleKeyEvent(nullptr, k->type(), k->key(), asCtrl, k->text());
        return true;
    }
};

QMenu *menuNamed(QMainWindow *w, const QString &name)
{
    const auto bar = w->menuBar()->actions();
    for (QAction *a : bar)
        if (a->menu() && a->text().remove(u'&').compare(name, Qt::CaseInsensitive) == 0)
            return a->menu();
    return nullptr;
}

void addFullScreenAction(QMainWindow *w)
{
    QMenu *view = menuNamed(w, QStringLiteral("View"));
    if (!view)
        return;
    auto *full = new QAction(QObject::tr("Full Screen with Desktop &Shortcuts"), w);
    full->setObjectName(QStringLiteral("qucsweb_fullscreen"));
    full->setCheckable(true);
    full->setShortcut(QKeySequence(Qt::Key_F11));
    full->setStatusTip(QObject::tr("Full screen, where Chrome and Edge let Qucs-S use Ctrl+W, Ctrl+N, ... "
                                   "as on the desktop. Hold Esc to leave."));
    QPointer<QMainWindow> win(w);
    QObject::connect(full, &QAction::triggered, w, [win, full](bool on) {
        if (!on) {
            qucsweb_fullscreen_leave();
            return;
        }
        const int mode = qucsweb_fullscreen_enter();
        if (!win || !win->statusBar())
            return;
        if (mode == 1)
            win->statusBar()->showMessage(
                QObject::tr("Full screen: Ctrl+W, Ctrl+N and the other desktop shortcuts work. "
                            "Hold Esc to leave."),
                15000);
        else if (mode == 2)
            win->statusBar()->showMessage(
                QObject::tr("Full screen. This browser still keeps Ctrl+W, Ctrl+N, ... for itself: "
                            "use Ctrl+Alt+W, Ctrl+Alt+N, ... (on a Mac, the Control key: "
                            "Control+W, Control+N, ...)."),
                15000);
        else
            full->setChecked(false);
    });
    // Leaving full screen with Esc or the browser's own controls.
    auto *timer = new QTimer(full);
    timer->setInterval(500);
    QObject::connect(timer, &QTimer::timeout, full, [full] {
        const bool active = qucsweb_fullscreen_active() != 0;
        if (full->isChecked() != active) {
            const QSignalBlocker block(full);
            full->setChecked(active);
        }
    });
    timer->start();

    view->addSeparator();
    view->addAction(full);
}

// Ctrl+V outside Chromium: what Qt's own paste handler does in Chromium
// (QWasmClipboard::sendClipboardData): put the browser's clipboard on Qt's
// clipboard, then send Qt the Ctrl+V key, which Qucs-S's Paste reacts to.
void deliverPaste(const QJsonObject &data)
{
    QPlatformIntegration *integration = QGuiApplicationPrivate::platformIntegration();
    QPlatformClipboard *platform = integration ? integration->clipboard() : nullptr;
    if (!platform)
        return;
    auto *mime = new QMimeData;
    const QString text = data.value(QStringLiteral("text")).toString();
    const QString html = data.value(QStringLiteral("html")).toString();
    if (!text.isEmpty())
        mime->setText(text);
    if (!html.isEmpty())
        mime->setHtml(html);
    // The base implementation stores the data without writing it back to the
    // browser's clipboard (it came from there).
    platform->QPlatformClipboard::setMimeData(mime, QClipboard::Clipboard);
    QWindowSystemInterface::handleKeyEvent(nullptr, QEvent::KeyPress, Qt::Key_V, Qt::ControlModifier,
                                           QStringLiteral("V"));
    QWindowSystemInterface::handleKeyEvent(nullptr, QEvent::KeyRelease, Qt::Key_V, Qt::ControlModifier,
                                           QStringLiteral("V"));
}

void installPasteBridge(QObject *owner)
{
    // Polled from the Qt event loop, as the other adapters do: the paste
    // arrives as an ordinary Qt event, never inside a JavaScript callback.
    auto *timer = new QTimer(owner);
    timer->setInterval(50);
    QObject::connect(timer, &QTimer::timeout, owner, [] {
        char *raw = qucsweb_take_paste();
        if (!raw)
            return;
        const QJsonObject data = QJsonDocument::fromJson(QByteArray(raw)).object();
        std::free(raw);
        deliverPaste(data);
    });
    timer->start();
}

} // namespace

void installBrowserShortcuts(QMainWindow *w)
{
    if (!w || w->property("qucsweb_shortcuts_installed").toBool())
        return;
    w->setProperty("qucsweb_shortcuts_installed", true);
    if (qucsweb_is_mac()) {
        qApp->installEventFilter(new MacControlKeys(w));
        qInfo("Qucs-S Web: browser-safe shortcuts: the Control key (Control+W, Control+N, ...)");
    } else {
        const QStringList added = addAlternatives(w);
        qInfo("Qucs-S Web: browser-safe shortcuts: %s", qPrintable(added.join(QStringLiteral(", "))));
    }
    addFullScreenAction(w);
    installPasteBridge(w);
}

} // namespace qucsweb

#else

namespace qucsweb {
void installBrowserShortcuts(QMainWindow *) {}
} // namespace qucsweb

#endif
