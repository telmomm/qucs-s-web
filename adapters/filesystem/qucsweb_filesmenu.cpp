// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_filesmenu.h"
#include "qucsweb_localfiles.h"
#include "qucsweb_savename.h"
#include "browser/qucsweb_help.h"
#include "browser/qucsweb_shortcuts.h"
#include "browser/qucsweb_session.h"
#include "browser/qucsweb_unavailable.h"
#include "qucsweb_zip.h"

#include <QtCore/QDir>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>
#include <QtCore/QPointer>
#include <QtCore/QTimer>
#include <QtWidgets/QApplication>
#include <QtWidgets/QFileDialog>
#include <QtWidgets/QMainWindow>
#include <QtWidgets/QMenu>
#include <QtWidgets/QMenuBar>
#include <QtWidgets/QMessageBox>
#include <QtWidgets/QStatusBar>

#include <memory>

namespace qucsweb {
namespace {

const char *kMenuObjectName = "qucsweb_browser_menu";

void showStatus(QMainWindow *w, const QString &text)
{
    if (w && w->statusBar())
        w->statusBar()->showMessage(text, 8000);
}

} // namespace

QString workspaceDir()
{
    // Upstream default (settings.cpp: QucsHomeDir = home + "/QucsWorkspace").
    const QString ws = QDir::homePath() + QStringLiteral("/QucsWorkspace");
    QDir().mkpath(ws);
    return ws;
}

// Strip any directory part a browser might report and refuse odd names, so an
// upload can never write outside the chosen folder.
QString safeFileName(const QString &reported)
{
    QString name = QFileInfo(reported).fileName().trimmed();
    if (name.isEmpty() || name == QLatin1String(".") || name == QLatin1String(".."))
        return {};
    return name;
}

QStringList extractZipIntoWorkspace(QWidget *win, const QString &name, const QByteArray &content, bool *ok)
{
    if (ok)
        *ok = false;
    QList<ZipEntry> entries;
    QString error;
    int skipped = 0;
    if (!readZip(content, &entries, &error, &skipped)) {
        QMessageBox::warning(win, QObject::tr("Upload"),
                             QObject::tr("Could not extract %1:\n%2").arg(name, error));
        return {};
    }
    const QDir ws(workspaceDir());
    QStringList existing;
    for (const ZipEntry &e : std::as_const(entries))
        if (!e.isDir && QFileInfo::exists(ws.filePath(e.path)))
            existing << e.path;
    if (!existing.isEmpty()) {
        const QString list = existing.mid(0, 8).join(QStringLiteral("\n"))
                             + (existing.size() > 8 ? QStringLiteral("\n...") : QString());
        if (QMessageBox::question(win, QObject::tr("Upload"),
                                  QObject::tr("%n file(s) already exist in QucsWorkspace:\n%1\n\nReplace them?",
                                              nullptr, int(existing.size())).arg(list))
            != QMessageBox::Yes)
            return {};
    }
    QStringList written;
    QStringList topLevel;
    for (const ZipEntry &e : std::as_const(entries)) {
        const QString target = ws.filePath(e.path);
        const QString top = e.path.section(u'/', 0, 0);
        if (!topLevel.contains(top))
            topLevel << top;
        if (e.isDir) {
            QDir().mkpath(target);
            continue;
        }
        QDir().mkpath(QFileInfo(target).absolutePath());
        QFile f(target);
        if (!f.open(QIODevice::WriteOnly | QIODevice::Truncate) || f.write(e.data) != e.data.size()) {
            QMessageBox::warning(win, QObject::tr("Upload"),
                                 QObject::tr("Could not write %1: %2").arg(target, f.errorString()));
            return written;
        }
        f.close();   // triggers the IndexedDB persist
        written << target;
    }
    QString msg = QObject::tr("Extracted %1 file(s) from %2 into QucsWorkspace (%3).")
                      .arg(written.size()).arg(name, topLevel.join(QStringLiteral(", ")));
    if (skipped)
        msg += QObject::tr(" Skipped %1 unsafe or system entries.").arg(skipped);
    showStatus(qobject_cast<QMainWindow *>(win), msg);
    if (ok)
        *ok = true;
    return written;
}

namespace {

void uploadFromComputer(QMainWindow *w)
{
    QPointer<QMainWindow> win(w);
    QFileDialog::getOpenFileContent(
        QObject::tr("Qucs files and projects (*.sch *.dpl *.sym *.lib *.dat *.v *.va *.cir *.sp *.txt *.zip);;All files (*)"),
        [win](const QString &reportedName, const QByteArray &content) {
            if (reportedName.isEmpty())
                return;   // cancelled
            const QString name = safeFileName(reportedName);
            if (name.isEmpty()) {
                QMessageBox::warning(win, QObject::tr("Upload"), QObject::tr("Invalid file name."));
                return;
            }
            if (name.endsWith(QLatin1String(".zip"), Qt::CaseInsensitive)) {
                extractZipIntoWorkspace(win, name, content);
                return;
            }
            const QString target = QDir(workspaceDir()).filePath(name);
            if (QFileInfo::exists(target)
                && QMessageBox::question(win, QObject::tr("Upload"),
                                         QObject::tr("%1 already exists in QucsWorkspace. Replace it?").arg(name))
                       != QMessageBox::Yes)
                return;
            QFile f(target);
            if (!f.open(QIODevice::WriteOnly | QIODevice::Truncate) || f.write(content) != content.size()) {
                QMessageBox::warning(win, QObject::tr("Upload"),
                                     QObject::tr("Could not write %1: %2").arg(target, f.errorString()));
                return;
            }
            f.close();   // closing triggers the IndexedDB persist (IDBFS autoPersist)
            showStatus(win, QObject::tr("Uploaded to %1. Open it with File > Open.").arg(target));
        },
        w);
}

void downloadFile(QMainWindow *w)
{
    const QString path = QFileDialog::getOpenFileName(w, QObject::tr("Download file to your computer"),
                                                      workspaceDir(), QObject::tr("All files (*)"));
    if (path.isEmpty())
        return;
    QFile f(path);
    if (!f.open(QIODevice::ReadOnly)) {
        QMessageBox::warning(w, QObject::tr("Download"),
                             QObject::tr("Could not read %1: %2").arg(path, f.errorString()));
        return;
    }
    QFileDialog::saveFileContent(f.readAll(), QFileInfo(path).fileName(), w);
    showStatus(w, QObject::tr("Downloading %1").arg(QFileInfo(path).fileName()));
}

void downloadFolderZip(QMainWindow *w)
{
    const QString dir = QFileDialog::getExistingDirectory(w, QObject::tr("Download folder as .zip"),
                                                          workspaceDir());
    if (dir.isEmpty())
        return;
    int files = 0;
    const QByteArray zip = zipDirectory(dir, &files);
    if (files == 0) {
        QMessageBox::information(w, QObject::tr("Download"), QObject::tr("The folder is empty."));
        return;
    }
    const QString name = QFileInfo(dir).fileName() + QStringLiteral(".zip");
    QFileDialog::saveFileContent(zip, name, w);
    showStatus(w, QObject::tr("Downloading %1 (%2 files)").arg(name).arg(files));
}

} // namespace

void installBrowserFilesMenu(QMainWindow *w)
{
    if (!w || w->findChild<QMenu *>(QLatin1String(kMenuObjectName)))
        return;
    QMenuBar *bar = w->menuBar();
    auto *menu = new QMenu(QObject::tr("&Browser"), bar);
    menu->setObjectName(QLatin1String(kMenuObjectName));
    menu->setToolTipsVisible(true);

    QAction *up = menu->addAction(QObject::tr("&Upload from computer..."), w, [w] { uploadFromComputer(w); });
    up->setToolTip(QObject::tr("Copy a file from your computer into QucsWorkspace. A .zip is extracted (e.g. a project)."));
    QAction *down = menu->addAction(QObject::tr("&Download file to computer..."), w, [w] { downloadFile(w); });
    down->setToolTip(QObject::tr("Save a file from the browser workspace to your computer"));
    QAction *zip = menu->addAction(QObject::tr("Download folder as .&zip..."), w, [w] { downloadFolderZip(w); });
    zip->setToolTip(QObject::tr("Save a whole folder (e.g. a project) to your computer"));
    menu->addSeparator();
    QAction *note = menu->addAction(QObject::tr("File > Open/Save to computer also reach your files"));
    note->setEnabled(false);

    // Insert before "Help" (the last menu), or append if it is not found.
    QAction *before = nullptr;
    const auto actions = bar->actions();
    for (QAction *a : actions) {
        if (a->menu() && a->text().remove(u'&').compare(QLatin1String("Help"), Qt::CaseInsensitive) == 0) {
            before = a;
            break;
        }
    }
    if (before)
        bar->insertMenu(before, menu);
    else
        bar->addMenu(menu);
}

void installBrowserFilesMenuWhenReady()
{
    // QucsApp is created after the start-up hook runs. Poll briefly for the
    // main window once the event loop is running.
    auto *timer = new QTimer(qApp);
    timer->setInterval(200);
    auto attempts = std::make_shared<int>(0);
    QObject::connect(timer, &QTimer::timeout, qApp, [timer, attempts] {
        const auto widgets = QApplication::topLevelWidgets();
        for (QWidget *wgt : widgets) {
            if (auto *mw = qobject_cast<QMainWindow *>(wgt); mw && mw->menuBar() && !mw->menuBar()->actions().isEmpty()) {
                installBrowserFilesMenu(mw);
                installLocalFiles(mw);
                disableUnavailableFeatures(mw);
                installSessionGuards(mw);
                installSaveNamePrompt(mw);
                installBrowserShortcuts(mw);
                installHelpLinks(mw);
                timer->deleteLater();
                return;
            }
        }
        if (++*attempts > 300) {   // 60 s
            qWarning("Qucs-S Web: main window not found; Browser menu not installed");
            timer->deleteLater();
        }
    });
    timer->start();
}

} // namespace qucsweb
