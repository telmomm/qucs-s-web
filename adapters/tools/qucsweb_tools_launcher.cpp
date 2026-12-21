// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_tools.h"
#include "qucsweb_tools_launcher.h"

#include "process/qucsweb_process_launcher.h"

// Upstream Qucs-S (include paths set in adapters/tools/CMakeLists.txt):
// QucsSettings.BinDir, where QucsApp::launchTool() looks for the programs.
#include "main.h"

#include <QtCore/QDir>
#include <QtCore/QEvent>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>
#include <QtCore/QHash>
#include <QtCore/QPointer>
#include <QtCore/QProcess>
#include <QtCore/QTimer>
#include <QtGui/QScreen>
#include <QtWidgets/QApplication>
#include <QtWidgets/QMessageBox>
#include <QtWidgets/QWidget>

namespace qucsweb::tools {
namespace {

struct Tool {
    const char *program;   // basename QucsApp::launchTool() starts
    const char *id;        // QUCSWEB_TOOL_ID of the tool's sources
    QWidget *(*start)(const QStringList &args);
};

// QUCS_NAME is "qucs-s": upstream starts QUCS_NAME "filter" = "qucs-sfilter".
const Tool kTools[] = {
    {"qucs-sfilter", "filter", &startFilter},
    {"qucs-sactivefilter", "activefilter", &startActiveFilter},
    {"qucs-strans", "transcalc", &startTranscalc},
    {"qucs-sattenuator", "attenuator", &startAttenuator},
    {"qucs-spowercombining", "powercombining", &startPowerCombining},
    {"qucs-sspar-viewer", "sparviewer", &startSparViewer},
    {"rxcalc", "rxcalc", &startRxCalc},
};

QHash<QString, ToolAppProxy *> &proxies()
{
    static QHash<QString, ToolAppProxy *> map;
    return map;
}

// The QProcess whose start() is opening a tool right now (see launch()).
QPointer<QProcess> g_launching;

class CloseWatcher;
QHash<QWidget *, CloseWatcher *> &watchers()
{
    static QHash<QWidget *, CloseWatcher *> map;
    return map;
}

// Watches a tool's main window: once it has been closed, runs the tool's
// close actions, finishes the "process" and deletes the window (or, for
// OnClose::Keep, leaves it hidden for the next launch).
class CloseWatcher : public QObject
{
public:
    CloseWatcher(const char *id, QWidget *window, QProcess *process, std::function<void()> onClose,
                 OnClose then)
        : QObject(window), m_id(id), m_window(window), m_process(process),
          m_onClose(std::move(onClose)), m_then(then)
    {
        window->installEventFilter(this);
        watchers().insert(window, this);
    }
    ~CloseWatcher() override { watchers().remove(watchers().key(this)); }

    bool keeps() const { return m_then == OnClose::Keep; }

    // A kept window opened again by a new "process".
    void reopen(QProcess *process)
    {
        m_process = process;
        m_done = false;
    }

protected:
    bool eventFilter(QObject *watched, QEvent *event) override
    {
        if (watched == m_window && event->type() == QEvent::Close) {
            // The tool's closeEvent() may still refuse: decide afterwards.
            QPointer<CloseWatcher> self(this);
            QTimer::singleShot(0, qApp, [self] {
                if (self)
                    self->closedMaybe();
            });
        }
        return false;
    }

private:
    void closedMaybe()
    {
        if (!m_window || m_window->isVisible() || m_done)
            return;
        m_done = true;
        if (m_onClose)
            m_onClose();
        qInfo("Qucs-S Web: tool %s closed", m_id);
        if (m_process)
            m_process->qucswebFinish(0, QProcess::NormalExit);
        m_process = nullptr;
        if (m_then == OnClose::Delete)
            m_window->deleteLater();
    }

    const char *m_id;
    QPointer<QWidget> m_window;
    QPointer<QProcess> m_process;
    std::function<void()> m_onClose;
    OnClose m_then;
    bool m_done = false;
};

// Qucs-S's main window (QucsApp), the tools' transient parent.
QWidget *qucsMainWindow()
{
    const auto widgets = QApplication::topLevelWidgets();
    for (QWidget *w : widgets)
        if (qstrcmp(w->metaObject()->className(), "QucsApp") == 0)
            return w;
    return nullptr;
}

// Keeps a tool's window, title bar included, within the page. Some tools'
// layouts ask for more than a laptop's page (the S-parameter viewer, about
// 1440 px wide): the title bar and its close button then end up out of
// reach, as a page has no window manager to move them back. An explicit,
// smaller minimum size overrides the layout's; the contents get tighter.
void fitOnScreen(QWidget *window)
{
    QScreen *screen = window->screen();
    if (!screen)
        return;
    const QRect avail = screen->availableGeometry();
    const QRect frame = window->frameGeometry();
    const QSize margins = frame.size() - window->size();   // title bar, borders
    const QSize room = avail.size() - margins;
    if (frame.width() > avail.width() || frame.height() > avail.height()) {
        // Zero would not count as explicit: keep a small, real minimum.
        window->setMinimumSize(QSize(640, 400).boundedTo(room));
        window->resize(window->size().boundedTo(room));
    }
    QRect f = window->frameGeometry();
    f.moveLeft(qBound(avail.left(), f.left(), qMax(avail.left(), avail.right() - f.width() + 1)));
    f.moveTop(qBound(avail.top(), f.top(), qMax(avail.top(), avail.bottom() - f.height() + 1)));
    window->move(f.topLeft());
}

// On the desktop a tool is a separate program in its own window. Here every
// window shares the page, and Qucs-S's main window fills it: clicking the
// schematic would raise the main window over the tool, which then seems to
// have vanished. A Qt::Tool window with the main window as its parent stays
// above it (Qt's WebAssembly window stack keeps such windows above their
// transient parent), and can still be moved and closed.
void keepAboveMainWindow(QWidget *window)
{
    QWidget *main = qucsMainWindow();
    if (!main || window == main)
        return;
    const QPoint pos = window->pos();
    const Qt::WindowFlags flags = (window->windowFlags() & ~Qt::WindowType_Mask) | Qt::Tool;
    window->setParent(main, flags);   // hides the window
    window->move(pos);
    window->showNormal();
    fitOnScreen(window);
    window->raise();
    window->activateWindow();
}

// The main window of a tool that is open (visible), or closed but kept.
QWidget *toolWindow(const char *toolId, bool visible)
{
    const auto windows = appProxy(toolId)->windows();
    for (QWidget *w : windows)
        if (w->isVisible() == visible && w->parentWidget() == qucsMainWindow()
            && (visible || (watchers().contains(w) && watchers().value(w)->keeps())))
            return w;
    return nullptr;
}

void showOnTop(QWidget *window)
{
    window->showNormal();
    window->raise();
    window->activateWindow();
}

// QucsApp kills its tools when it exits: close the window instead.
void closeOnCancel(QProcess &process, QWidget *window)
{
    QPointer<QWidget> w(window);
    process.qucswebSetCancelHandler([w] {
        if (w)
            w->close();
    });
}

bool launch(QProcess &process)
{
    const QString base = QFileInfo(process.program()).fileName();
    for (const Tool &tool : kTools) {
        if (base != QLatin1String(tool.program))
            continue;
        process.qucswebSetRunning();
        // Already open: bring it to the front instead of opening a second
        // copy. This "process" ends at once (after launchTool() has seen it
        // start).
        if (QWidget *open = toolWindow(tool.id, true)) {
            showOnTop(open);
            QPointer<QProcess> p(&process);
            QTimer::singleShot(0, qApp, [p] {
                if (p)
                    p->qucswebFinish(0, QProcess::NormalExit);
            });
            qInfo("Qucs-S Web: tool %s raised", tool.id);
            return true;
        }
        // Closed but kept (OnClose::Keep): show it again, as it was left.
        if (QWidget *kept = toolWindow(tool.id, false)) {
            watchers().value(kept)->reopen(&process);
            showOnTop(kept);
            closeOnCancel(process, kept);
            qInfo("Qucs-S Web: tool %s opened again", tool.id);
            return true;
        }
        g_launching = &process;
        QWidget *window = tool.start(process.arguments());
        g_launching = nullptr;
        if (!window) {
            process.qucswebFinish(1, QProcess::NormalExit);
            return true;
        }
        keepAboveMainWindow(window);
        qInfo("Qucs-S Web: tool %s opened", tool.id);
        closeOnCancel(process, window);
        return true;
    }
    return false;   // not a tool: another launcher, or FailedToStart
}

// QucsApp::launchTool() checks that the executable exists before starting
// it: put an empty stand-in for each tool in QucsSettings.BinDir.
void createPlaceholders()
{
    const QString binDir = QucsSettings.BinDir;
    if (binDir.isEmpty())
        return;
    QDir().mkpath(binDir);
    for (const Tool &tool : kTools) {
        QFile f(QDir(binDir).filePath(QLatin1String(tool.program)));
        if (!f.exists() && f.open(QIODevice::WriteOnly))
            f.close();
    }
}

} // namespace

ToolAppProxy::ToolAppProxy(const QString &toolId, QObject *parent)
    : QObject(parent), m_id(toolId)
{
}

void ToolAppProxy::setStyleSheet(const QString &sheet)
{
    m_styleSheet = sheet;
    for (QWidget *w : windows())
        w->setStyleSheet(sheet);
}

void ToolAppProxy::installEventFilter(QObject *filter)
{
    QCoreApplication::instance()->installEventFilter(filter);
}

void ToolAppProxy::removeEventFilter(QObject *filter)
{
    QCoreApplication::instance()->removeEventFilter(filter);
}

void ToolAppProxy::addWindow(QWidget *window)
{
    m_windows.append(window);
    if (!m_styleSheet.isEmpty())
        window->setStyleSheet(m_styleSheet);
}

QList<QWidget *> ToolAppProxy::windows() const
{
    QList<QWidget *> list;
    for (const QPointer<QWidget> &w : m_windows)
        if (w)
            list.append(w);
    return list;
}

void ToolAppProxy::quit()
{
    closeAllWindows();
}

void ToolAppProxy::closeAllWindows()
{
    for (QWidget *w : windows())
        w->close();
}

void ToolAppProxy::aboutQt()
{
    QMessageBox::aboutQt(QApplication::activeWindow());
}

ToolAppProxy *appProxy(const char *toolId)
{
    ToolAppProxy *&proxy = proxies()[QLatin1String(toolId)];
    if (!proxy)
        proxy = new ToolAppProxy(QLatin1String(toolId), qApp);
    return proxy;
}

void toolExit(const char *toolId, int code)
{
    // On the desktop the tool program would end; here that would end Qucs-S.
    qCritical("Qucs-S Web: tool \"%s\" called exit(%d) after an internal error; ignored",
              toolId, code);
}

void adoptWindow(const char *toolId, QWidget *window, std::function<void()> onClose, OnClose then)
{
    if (!window)
        return;
    appProxy(toolId)->addWindow(window);
    new CloseWatcher(toolId, window, g_launching, std::move(onClose), then);
}

void installToolsLauncher()
{
    addProcessLauncher(&launch);
    // QucsSettings.BinDir is set in Qucs-S's main() after this start-up hook:
    // create the stand-ins once the event loop runs.
    QTimer::singleShot(0, qApp, [] { createPlaceholders(); });
}

} // namespace qucsweb::tools
