// SPDX-License-Identifier: GPL-3.0-or-later
//
// Qucs-S's Tools menu programs (filter synthesis, line calculator, ...) run
// inside the Qucs-S Web binary: there are no processes in a browser. A process
// launcher (qucsweb_tools_launcher.cpp) takes QProcess::start() for their
// program names and opens the tool's main window in-process instead; the
// "process" finishes when that window is closed.
//
// This header is included by the tool translation units after the rename
// macros of prefix/<tool>.h: it must not use any identifier those rename.
#pragma once

#include <QtCore/QObject>
#include <QtCore/QPointer>
#include <QtCore/QString>
#include <QtCore/QStringList>

#include <functional>

QT_BEGIN_NAMESPACE
class QWidget;
class QClipboard;
QT_END_NAMESPACE

namespace qucsweb::tools {

// Stand-in for qApp inside a tool (see prefix/common.h).
class ToolAppProxy : public QObject
{
    Q_OBJECT
public:
    explicit ToolAppProxy(const QString &toolId, QObject *parent = nullptr);

    // Applies to this tool's windows only (now and later ones).
    void setStyleSheet(const QString &sheet);
    QString styleSheet() const { return m_styleSheet; }
    // Event filters still go to the application.
    void installEventFilter(QObject *filter);
    void removeEventFilter(QObject *filter);

    void addWindow(QWidget *window);
    QList<QWidget *> windows() const;

public Q_SLOTS:
    // Close this tool's windows (never Qucs-S itself).
    void quit();
    void closeAllWindows();
    void aboutQt();

private:
    QString m_id;
    QString m_styleSheet;
    QList<QPointer<QWidget>> m_windows;
};

ToolAppProxy *appProxy(const char *toolId);
void toolExit(const char *toolId, int code);

// What happens to a tool's main window once it has been closed.
enum class OnClose {
    Delete,   // deleted; the next launch opens a new one
    // Hidden and shown again by the next launch. For tools whose destructor
    // is unsafe: on the desktop it never runs, as the program just exits.
    Keep,
};

// Called by a tool's start function with its new main window. onClose runs
// each time the window has been closed (e.g. to save the tool's settings).
void adoptWindow(const char *toolId, QWidget *window, std::function<void()> onClose = {},
                 OnClose then = OnClose::Delete);

// Start functions, one per tool (adapters/tools/start/*.cpp). They return the
// tool's main window, already shown.
QWidget *startFilter(const QStringList &args);
QWidget *startActiveFilter(const QStringList &args);
QWidget *startTranscalc(const QStringList &args);
QWidget *startAttenuator(const QStringList &args);
QWidget *startPowerCombining(const QStringList &args);
QWidget *startRxCalc(const QStringList &args);
QWidget *startSparViewer(const QStringList &args);

} // namespace qucsweb::tools
