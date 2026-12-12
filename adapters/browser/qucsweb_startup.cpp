// SPDX-License-Identifier: GPL-3.0-or-later
//
// Qucs-S Web startup hook (WebAssembly only).
//
// Q_COREAPP_STARTUP_FUNCTION runs inside the QApplication constructor, i.e.
// after static initialisation (embind ready) and before upstream main() reads
// its settings (loadSettings) or creates QucsApp, which lists the workspace.
// No upstream patch is needed to get this hook.
//
// It mounts the user's home directory (QucsWorkspace lives there) on IDBFS,
// Emscripten's IndexedDB-backed file system, and waits for the stored files
// to load (blocking via Asyncify). With autoPersist, every file that is
// written and closed, and every mkdir/rename/unlink, is saved back to
// IndexedDB automatically, so projects survive a page reload. Decision: Q5
// (docs/DECISIONS.md).
#include "qucsweb_startup.h"
#include "filesystem/qucsweb_filesmenu.h"
#include "octave/qucsweb_octave_launcher.h"
#include "simulation/qucsweb_sim_launcher.h"
#include "tools/qucsweb_tools_launcher.h"

#ifdef __EMSCRIPTEN__

#include <QtCore/QCoreApplication>
#include <QtCore/QDir>
#include <QtCore/QDirIterator>
#include <QtCore/QFile>
#include <QtCore/QFileInfo>
#include <QtCore/QSettings>
#include <QtCore/QStandardPaths>
#include <emscripten.h>

// clang-format off
EM_ASYNC_JS(int, qucsweb_mount_persistent_dir, (const char *pathUtf8), {
    const path = UTF8ToString(pathUtf8);
    if (typeof IDBFS === 'undefined' || typeof indexedDB === 'undefined') {
        console.warn('[qucs-s-web] IndexedDB not available: projects will not persist across reloads');
        return 0;
    }
    try { FS.mkdirTree(path); } catch (e) { /* already exists */ }
    try {
        FS.mount(IDBFS, { autoPersist: true }, path);
    } catch (e) {
        console.error('[qucs-s-web] IDBFS mount failed', e);
        return 0;
    }
    return await new Promise((resolve) => {
        FS.syncfs(/*populate=*/true, (err) => {
            if (err) console.error('[qucs-s-web] loading stored projects failed', err);
            resolve(err ? 0 : 1);
        });
    });
});
// clang-format on

namespace qucsweb {
namespace {
bool g_persistent = false;

// Browser defaults for upstream settings, written only when absent, before
// upstream reads them (loadSettings() runs after this hook). There are no
// desktop simulators to discover, so skip the first-run detection dialogs and
// point ngspice at the path the web runtime provides (a placeholder file in
// the virtual FS; the run itself goes through the simulation launcher). Same
// store and keys as upstream's settingsManager (QSettings "qucs"/"qucs_s").
// This replaces the former patch 0003 and survives upstream changes to
// settings.cpp.
void seedBrowserDefaults()
{
    QSettings s(QStringLiteral("qucs"), QStringLiteral("qucs_s"));
    const auto seed = [&s](const char *key, const QVariant &value) {
        if (!s.contains(QLatin1String(key)))
            s.setValue(QLatin1String(key), value);
    };
    seed("firstRun", false);
    seed("NgspiceExecutable", QStringLiteral("/usr/local/bin/ngspice"));
    // Qucsator-RF (qucsator-wasm), offered in the simulator selector when the
    // build ships it (the placeholder exists only then, QucsWebWasm.cmake).
    seed("Qucsator", QStringLiteral("/usr/local/bin/qucsator_rf"));
    // Xyce (xyce-wasm, serial), offered the same way. Parallel Xyce needs
    // MPI, which the browser cannot run: no mpirun command is seeded and the
    // launcher refuses one (qucsweb_sim_launcher.cpp).
    seed("XyceExecutable", QStringLiteral("/usr/local/bin/Xyce"));
    seed("XyceParExecutable", QString());
    seed("Nprocs", 1);
    seed("DefaultSimulator", 1);   // spicecompat::simNgspice
    s.sync();
}

// Demo examples for File > Examples. The build ships a curated copy of the
// upstream examples (cmake/modules/QucsWebExamples.cmake) at kExamplesDist,
// which is not persistent. Copy the files the user does not have yet into
// QucsWorkspace/examples, so an example can be edited, simulated (results are
// written next to the schematic) and kept across reloads, and point
// upstream's ExamplesDir (<prefix>/share/qucs-s/examples, main.cpp) at that
// copy with a symbolic link. Deleting a file there restores the original on
// the next start.
void installExamples()
{
    const QString dist = QStringLiteral("/share/qucs-s/examples-dist");
    if (!QFileInfo(dist).isDir())
        return;
    const QString target = QDir::homePath() + QStringLiteral("/QucsWorkspace/examples");
    const QDir distDir(dist);
    int copied = 0;
    QDirIterator it(dist, QDir::Files | QDir::Hidden, QDirIterator::Subdirectories);
    while (it.hasNext()) {
        const QString src = it.next();
        const QString dst = target + u'/' + distDir.relativeFilePath(src);
        if (QFileInfo::exists(dst))
            continue;
        QFile in(src);
        QDir().mkpath(QFileInfo(dst).absolutePath());
        QFile out(dst);
        if (!in.open(QIODevice::ReadOnly) || !out.open(QIODevice::WriteOnly)
            || out.write(in.readAll()) < 0) {
            qWarning("Qucs-S Web: cannot copy example %s", qPrintable(dst));
            continue;
        }
        out.close();   // persisted to IndexedDB (IDBFS autoPersist)
        ++copied;
    }
    if (copied)
        qInfo("Qucs-S Web: %d example file(s) copied to %s", copied, qPrintable(target));

    const QString link = QStringLiteral("/share/qucs-s/examples");
    if (!QFileInfo(link).isSymLink() && !QFileInfo::exists(link) && !QFile::link(target, link))
        qWarning("Qucs-S Web: cannot link %s to %s", qPrintable(link), qPrintable(target));
}

void startup()
{
    seedBrowserDefaults();

    const QString home = QDir::homePath();
    g_persistent = qucsweb_mount_persistent_dir(home.toUtf8().constData()) == 1;
    if (g_persistent)
        qInfo("Qucs-S Web: %s is persistent (IndexedDB)", qPrintable(home));
    else
        qWarning("Qucs-S Web: %s is NOT persistent; files are lost on reload", qPrintable(home));

    // After the mount, so the copy lands in (and is checked against) storage.
    installExamples();

    // "Browser" menu: upload/download between the virtual FS and the computer.
    installBrowserFilesMenuWhenReady();

    // ngspice runs in the browser (ngspice-wasm) through the QProcess facade.
    installSimulationLauncher();
    // View > Octave Window: GNU Octave in a worker (octave-wasm), if built.
    installOctaveLauncher();
    tools::installToolsLauncher();
}
} // namespace

bool isHomePersistent() { return g_persistent; }

} // namespace qucsweb

// The macro needs an unqualified function name.
static void qucswebStartupFunction() { qucsweb::startup(); }
Q_COREAPP_STARTUP_FUNCTION(qucswebStartupFunction)

#else

namespace qucsweb {
bool isHomePersistent() { return false; }
} // namespace qucsweb

#endif
