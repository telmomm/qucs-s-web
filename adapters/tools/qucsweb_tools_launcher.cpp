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

// Watches a tool's main window: once it has been closed, runs the tool's
// close actions, finishes the "process" and deletes the window.
class CloseWatcher : public QObject
{
public:
    CloseWatcher(const char *id, QWidget *window, QProcess *process, std::function<void()> onClose)
        : QObject(window), m_id(id), m_window(window), m_process(process), m_onClose(std::move(onClose))
    {
        window->installEventFilter(this);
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
        m_window->deleteLater();
    }

    const char *m_id;
    QPointer<QWidget> m_window;
    QPointer<QProcess> m_process;
    std::function<void()> m_onClose;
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
    window->raise();
    window->activateWindow();
}

// The open main window of a tool, if any.
QWidget *openWindow(const char *toolId)
{
    const auto windows = appProxy(toolId)->windows();
    for (QWidget *w : windows)
        if (w->isVisible() && w->parentWidget() == qucsMainWindow())
            return w;
    return nullptr;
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
        if (QWidget *open = openWindow(tool.id)) {
            open->showNormal();
            open->raise();
            open->activateWindow();
            QPointer<QProcess> p(&process);
            QTimer::singleShot(0, qApp, [p] {
                if (p)
                    p->qucswebFinish(0, QProcess::NormalExit);
            });
            qInfo("Qucs-S Web: tool %s raised", tool.id);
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
        QPointer<QWidget> w(window);
        // QucsApp kills its tools when it exits: close the window instead.
        process.qucswebSetCancelHandler([w] {
            if (w)
                w->close();
        });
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

void adoptWindow(const char *toolId, QWidget *window, std::function<void()> onClose)
{
    if (!window)
        return;
    appProxy(toolId)->addWindow(window);
    new CloseWatcher(toolId, window, g_launching, std::move(onClose));
}

void installToolsLauncher()
{
    addProcessLauncher(&launch);
    // QucsSettings.BinDir is set in Qucs-S's main() after this start-up hook:
    // create the stand-ins once the event loop runs.
    QTimer::singleShot(0, qApp, [] { createPlaceholders(); });
}

} // namespace qucsweb::tools
