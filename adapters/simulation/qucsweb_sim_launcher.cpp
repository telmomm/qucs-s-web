// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_sim_launcher.h"

#if defined(__EMSCRIPTEN__)

#include "process/qucsweb_process_launcher.h"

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

// Starts a run. Reads the regular files of `cwd` (top level; netlist,
// .spiceinit and auxiliary files) from the virtual FS, plus every file they
// pull in with .include/.inc/.lib (absolute or cwd-relative, recursively:
// e.g. /share/qucs-s/xspice_cmlib/include/ngspice_mathfunc.inc or a library
// .lib), calls the engine and, when it resolves, writes the returned files
// into `cwd`. Returns a job id (> 0), or 0 when no engine is available.
EM_JS(int, qucsweb_sim_start, (const char *requestJson), {
    const req = JSON.parse(UTF8ToString(requestJson));
    const sim = globalThis.qucsWebSim;
    if (!sim || typeof sim.runBatch !== "function") return 0;
    const jobs = (globalThis.__qucsWebSimJobs = globalThis.__qucsWebSimJobs || new Map());
    const id = (globalThis.__qucsWebSimNextId = (globalThis.__qucsWebSimNextId || 0) + 1);
    const job = { done: false, result: null };
    jobs.set(id, job);
    const files = {};
    try {
        for (const name of FS.readdir(req.cwd)) {
            if (name === "." || name === "..") continue;
            const path = req.cwd + "/" + name;
            if (FS.isFile(FS.stat(path).mode)) files[name] = FS.readFile(path);
        }
        // Follow includes (bounded): absolute paths are sent as absolute keys.
        // Built without backslashes: EM_JS code goes through several rounds of
        // string unescaping, which would turn a regex "\\s" into "s".
        const BS = String.fromCharCode(92), Q = String.fromCharCode(34), A = String.fromCharCode(39);
        const INCLUDE = new RegExp(
            "^" + BS + "s*" + BS + ".(?:include|inc|lib)" + BS + "s+(?:" + Q + "([^" + Q + "]+)" + Q +
            "|" + A + "([^" + A + "]+)" + A + "|(" + BS + "S+))", "gim");
        const queue = Object.keys(files).map((n) => ({ key: n, data: files[n] }));
        let count = 0, bytes = 0;
        while (queue.length && count < 500 && bytes < 64 * 1024 * 1024) {
            const { data } = queue.shift();
            const text = new TextDecoder().decode(data);
            for (const m of text.matchAll(INCLUDE)) {
                const ref = m[1] || m[2] || m[3];
                const abs = ref.startsWith("/") ? ref : req.cwd + "/" + ref;
                const key = ref;   // absolute stays absolute; relative is cwd-relative
                if (files[key] !== undefined) continue;
                try {
                    if (!FS.isFile(FS.stat(abs).mode)) continue;
                } catch (e) { continue; }   // missing: ngspice reports it
                const content = FS.readFile(abs);
                files[key] = content;
                bytes += content.length; count++;
                queue.push({ key, data: content });
            }
        }
    } catch (e) {
        job.done = true;
        job.result = { exitCode: -1, stdout: "", stderr: "Cannot read simulation files: " + e, files: {} };
        return id;
    }
    const finish = (result) => {
        try {
            for (const [name, data] of Object.entries(result.files || {})) {
                if (name.includes("..") || name.startsWith("/")) continue;   // stay inside cwd
                const path = req.cwd + "/" + name;
                const dir = path.substring(0, path.lastIndexOf("/"));
                try { FS.mkdirTree(dir); } catch (e) {}
                FS.writeFile(path, data);
            }
        } catch (e) {
            result = { ...result, exitCode: result.exitCode || -1, stderr: (result.stderr || "") + "\nCannot write simulation results: " + e };
        }
        job.result = result;
        job.done = true;
    };
    job.handle = sim.runBatch({ args: req.args, cwd: req.cwd, files });
    Promise.resolve(job.handle).then(finish, (err) => finish({ exitCode: -1, stdout: "", stderr: String(err && err.message || err), files: {} }));
    return id;
});

// Returns the finished job as a JSON string (caller frees), or null.
EM_JS(char *, qucsweb_sim_poll, (int id), {
    const jobs = globalThis.__qucsWebSimJobs;
    const job = jobs && jobs.get(id);
    if (!job || !job.done) return 0;
    jobs.delete(id);
    const r = job.result || {};
    return stringToNewUTF8(JSON.stringify({ exitCode: r.exitCode | 0, crashed: !!r.crashed, stdout: r.stdout || "", stderr: r.stderr || "" }));
});

EM_JS(void, qucsweb_sim_cancel, (int id), {
    const jobs = globalThis.__qucsWebSimJobs;
    const job = jobs && jobs.get(id);
    if (job && !job.done && globalThis.qucsWebSim && globalThis.qucsWebSim.cancel) globalThis.qucsWebSim.cancel(job.handle);
});

// clang-format on

namespace qucsweb {
namespace {

bool isNgspice(const QString &program)
{
    const QString base = QFileInfo(program).fileName().toLower();
    return base == QLatin1String("ngspice") || base == QLatin1String("ngspice_con.exe");
}

bool launch(QProcess &process)
{
    if (!isNgspice(process.program()))
        return false;   // other programs keep failing with FailedToStart

    QJsonObject req;
    req[QStringLiteral("cwd")] = process.workingDirectory();
    req[QStringLiteral("args")] = QJsonArray::fromStringList(process.arguments());
    const QByteArray json = QJsonDocument(req).toJson(QJsonDocument::Compact);
    const int id = qucsweb_sim_start(json.constData());
    if (id == 0) {
        process.qucswebFailToStart(QStringLiteral(
            "The in-browser simulation engine (ngspice-wasm) is not loaded."));
        return true;
    }

    process.qucswebSetRunning();
    QPointer<QProcess> proc(&process);
    process.qucswebSetCancelHandler([id] { qucsweb_sim_cancel(id); });

    // Poll from the Qt event loop: results are delivered as ordinary Qt
    // events, never from inside a JavaScript callback (no re-entry into wasm
    // while Asyncify may be unwound in a modal dialog).
    auto *timer = new QTimer(&process);
    timer->setInterval(50);
    QObject::connect(timer, &QTimer::timeout, &process, [proc, timer, id] {
        char *raw = qucsweb_sim_poll(id);
        if (!raw)
            return;
        const QJsonObject r = QJsonDocument::fromJson(QByteArray(raw)).object();
        std::free(raw);
        timer->stop();
        timer->deleteLater();
        if (!proc)
            return;
        proc->qucswebAppendOutput(r.value(QStringLiteral("stdout")).toString().toUtf8(),
                                  QProcess::StandardOutput);
        proc->qucswebAppendOutput(r.value(QStringLiteral("stderr")).toString().toUtf8(),
                                  QProcess::StandardError);
        const int exitCode = r.value(QStringLiteral("exitCode")).toInt();
        const bool crashed = r.value(QStringLiteral("crashed")).toBool() || exitCode < 0;
        proc->qucswebFinish(exitCode, crashed ? QProcess::CrashExit : QProcess::NormalExit);
    });
    timer->start();
    return true;
}

} // namespace

void installSimulationLauncher()
{
    addProcessLauncher(&launch);
}

} // namespace qucsweb

#else

namespace qucsweb {
void installSimulationLauncher() {}
} // namespace qucsweb

#endif
