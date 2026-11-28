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
#include "simulation/qucsweb_sim_launcher.h"

#ifdef __EMSCRIPTEN__

#include <QtCore/QCoreApplication>
#include <QtCore/QDir>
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
    seed("DefaultSimulator", 1);   // spicecompat::simNgspice
    s.sync();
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

    // "Browser" menu: upload/download between the virtual FS and the computer.
    installBrowserFilesMenuWhenReady();

    // ngspice runs in the browser (ngspice-wasm) through the QProcess facade.
    installSimulationLauncher();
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
