// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_octave_launcher.h"

#if defined(__EMSCRIPTEN__) && defined(QUCSWEB_HAVE_OCTAVE)

#include "process/qucsweb_process_launcher.h"

#include <QtCore/QDir>
#include <QtCore/QFileInfo>
#include <QtCore/QJsonArray>
#include <QtCore/QJsonDocument>
#include <QtCore/QJsonObject>
#include <QtCore/QPointer>
#include <QtCore/QProcess>
#include <QtCore/QTimer>
#include <emscripten.h>

#include <cstdlib>

// clang-format off

// Starts a session; returns its id, or 0 when the bridge is not loaded.
// FS is this module's file system: the bridge copies files between it and
// Octave's (see web/runtime/qucs-web-octave.js).
EM_JS(int, qucsweb_octave_start, (const char *requestJson), {
    const bridge = globalThis.qucsWebOctave;
    if (!bridge || typeof bridge.start !== "function") return 0;
    return bridge.start(FS, JSON.parse(UTF8ToString(requestJson)));
});

EM_JS(void, qucsweb_octave_write, (int id, const char *data, int len), {
    const bridge = globalThis.qucsWebOctave;
    if (bridge) bridge.write(id, UTF8ToString(data, len));
});

// Returns {"out":[{"s":"o"|"e","t":...}],"exited":null|int} (caller frees).
EM_JS(char *, qucsweb_octave_poll, (int id), {
    const bridge = globalThis.qucsWebOctave;
    const r = bridge ? bridge.poll(id) : { out: [], exited: -1 };
    if (!r.out.length && r.exited === null) return 0;
    return stringToNewUTF8(JSON.stringify(r));
});

EM_JS(void, qucsweb_octave_kill, (int id), {
    const bridge = globalThis.qucsWebOctave;
    if (bridge) bridge.kill(id);
});

// clang-format on

namespace qucsweb {
namespace {

bool isOctave(const QString &program)
{
    const QString base = QFileInfo(program).fileName().toLower();
    return base == QLatin1String("octave") || base == QLatin1String("octave-cli")
        || base == QLatin1String("octave.exe") || base == QLatin1String("octave-cli.exe");
}

bool launch(QProcess &process)
{
    if (!isOctave(process.program()))
        return false;

    // Upstream: octave --no-history -i -f -p <QucsSettings.OctaveDir>.
    // --no-history, -i and -f are what octave-wasm does anyway; -p adds the
    // Qucs-S scripts (loadQucsDataSet.m, ...) to the load path.
    const QStringList args = process.arguments();
    QString octaveDir;
    for (int i = 0; i + 1 < args.size(); ++i)
        if (args.at(i) == QLatin1String("-p") || args.at(i) == QLatin1String("--path"))
            octaveDir = QDir::cleanPath(args.at(i + 1));

    QJsonArray roots{QDir::homePath()};   // QucsWorkspace, projects, datasets
    if (!octaveDir.isEmpty() && QFileInfo(octaveDir).isDir())
        roots.append(octaveDir);
    else
        octaveDir.clear();
    QJsonObject req;
    req[QStringLiteral("roots")] = roots;
    req[QStringLiteral("octaveDir")] = octaveDir;

    const QByteArray json = QJsonDocument(req).toJson(QJsonDocument::Compact);
    const int id = qucsweb_octave_start(json.constData());
    if (id == 0) {
        process.qucswebFailToStart(QStringLiteral("GNU Octave (octave-wasm) is not loaded."));
        return true;
    }

    process.qucswebSetRunning();
    process.qucswebSetInputHandler([id](const QByteArray &data) {
        qucsweb_octave_write(id, data.constData(), int(data.size()));
    });
    process.qucswebSetCancelHandler([id] { qucsweb_octave_kill(id); });

    // Output is delivered from the Qt event loop, never from a JavaScript
    // callback (no re-entry into wasm while Asyncify may be unwound).
    QPointer<QProcess> proc(&process);
    auto *timer = new QTimer(&process);
    timer->setInterval(50);
    QObject::connect(timer, &QTimer::timeout, &process, [proc, timer, id] {
        char *raw = qucsweb_octave_poll(id);
        if (!raw)
            return;
        const QJsonObject r = QJsonDocument::fromJson(QByteArray(raw)).object();
        std::free(raw);
        if (!proc)
            return;
        const QJsonArray out = r.value(QStringLiteral("out")).toArray();
        for (const QJsonValue &chunk : out) {
            const QJsonObject c = chunk.toObject();
            const bool err = c.value(QStringLiteral("s")).toString() == QLatin1String("e");
            proc->qucswebAppendOutput(c.value(QStringLiteral("t")).toString().toUtf8(),
                                      err ? QProcess::StandardError : QProcess::StandardOutput);
        }
        const QJsonValue exited = r.value(QStringLiteral("exited"));
        if (!exited.isNull() && !exited.isUndefined()) {
            timer->stop();
            timer->deleteLater();
            const int code = exited.toInt();
            proc->qucswebFinish(code, code < 0 ? QProcess::CrashExit : QProcess::NormalExit);
        }
    });
    timer->start();
    return true;
}

} // namespace

bool octaveAvailable() { return true; }

void installOctaveLauncher()
{
    addProcessLauncher(&launch);
}

} // namespace qucsweb

#else

namespace qucsweb {
bool octaveAvailable() { return false; }
void installOctaveLauncher() {}
} // namespace qucsweb

#endif
