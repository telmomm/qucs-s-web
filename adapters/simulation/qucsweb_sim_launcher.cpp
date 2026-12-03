// SPDX-License-Identifier: GPL-3.0-or-later
#include "qucsweb_sim_launcher.h"

#if defined(__EMSCRIPTEN__)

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

// Starts a run on the engine `req.engine` ("ngspice", "qucsator", "qucsconv"
// or "xyce", see web/runtime/qucs-web-sim.js). Collects the input files from
// the virtual FS:
//  - req.scanCwd: the regular files at the top level of `cwd` (ngspice and
//    Xyce: the netlist, .spiceinit and auxiliary files), keyed by name;
//  - req.inputs: absolute paths (qucsator: the netlist; qucsconv: the file
//    to convert), keyed by path;
//  - followed references, bounded: req.follow == "spice" follows
//    .include/.inc/.lib lines (absolute or cwd-relative, recursively: e.g.
//    /share/qucs-s/xspice_cmlib/include/ngspice_mathfunc.inc or a .lib);
//    req.follow == "quoted" sends every quoted absolute path that is a file
//    (Qucsator netlists: File="/.../x.s2p" of SPfile, Vfile, Ifile...).
// When the engine resolves, writes back the returned files: relative names
// into `cwd`, absolute names only when listed in req.outputs (qucsator: the
// dataset given with -o; qucsconv: the converted file). Returns a job id (> 0), or 0 when no engine is
// available.
EM_JS(int, qucsweb_sim_start, (const char *requestJson), {
    const req = JSON.parse(UTF8ToString(requestJson));
    const sim = globalThis.qucsWebSim;
    if (!sim || typeof sim.runBatch !== "function") return 0;
    const jobs = (globalThis.__qucsWebSimJobs = globalThis.__qucsWebSimJobs || new Map());
    const id = (globalThis.__qucsWebSimNextId = (globalThis.__qucsWebSimNextId || 0) + 1);
    const job = { done: false, result: null };
    jobs.set(id, job);
    const files = {};
    const outputs = req.outputs || [];
    try {
        if (req.scanCwd) {
            for (const name of FS.readdir(req.cwd)) {
                if (name === "." || name === "..") continue;
                const path = req.cwd + "/" + name;
                if (FS.isFile(FS.stat(path).mode)) files[name] = FS.readFile(path);
            }
        }
        for (const path of req.inputs || []) files[path] = FS.readFile(path);
        // Built without backslashes: EM_JS code goes through several rounds of
        // string unescaping, which would turn a regex "\\s" into "s".
        const BS = String.fromCharCode(92), Q = String.fromCharCode(34), A = String.fromCharCode(39);
        const PATTERN = req.follow === "spice"
            ? new RegExp(
                "^" + BS + "s*" + BS + ".(?:include|inc|lib)" + BS + "s+(?:" + Q + "([^" + Q + "]+)" + Q +
                "|" + A + "([^" + A + "]+)" + A + "|(" + BS + "S+))", "gim")
            : req.follow === "quoted"
                ? new RegExp(Q + "(/[^" + Q + "]+)" + Q, "g")
                : null;
        const queue = PATTERN ? Object.keys(files).map((n) => ({ key: n, data: files[n] })) : [];
        let count = 0, bytes = 0;
        while (queue.length && count < 500 && bytes < 64 * 1024 * 1024) {
            const { data } = queue.shift();
            const text = new TextDecoder().decode(data);
            for (const m of text.matchAll(PATTERN)) {
                const ref = m[1] || m[2] || m[3];
                const abs = ref.startsWith("/") ? ref : req.cwd + "/" + ref;
                const key = ref;   // absolute stays absolute; relative is cwd-relative
                if (files[key] !== undefined) continue;
                try {
                    if (!FS.isFile(FS.stat(abs).mode)) continue;
                } catch (e) { continue; }   // missing: the simulator reports it
                const content = FS.readFile(abs);
                files[key] = content;
                bytes += content.length; count++;
                if (req.follow === "spice") queue.push({ key, data: content });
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
                let path;
                if (name.startsWith("/")) {
                    if (!outputs.includes(name)) continue;   // only the declared outputs
                    path = name;
                } else {
                    if (name.includes("..")) continue;   // stay inside cwd
                    path = req.cwd + "/" + name;
                }
                const dir = path.substring(0, path.lastIndexOf("/"));
                try { FS.mkdirTree(dir); } catch (e) {}
                FS.writeFile(path, data);
            }
        } catch (e) {
            result = { ...result, exitCode: result.exitCode || -1, stderr: (result.stderr || "") + String.fromCharCode(10) + "Cannot write simulation results: " + e };
        }
        job.result = result;
        job.done = true;
    };
    job.handle = sim.runBatch({ engine: req.engine, args: req.args, cwd: req.cwd, files, outputs });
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

enum class Engine { None, Ngspice, Qucsator, Qucsconv, Xyce, Mpi };

Engine engineFor(const QString &program)
{
    const QString base = QFileInfo(program).fileName().toLower();
    if (base == QLatin1String("ngspice") || base == QLatin1String("ngspice_con.exe"))
        return Engine::Ngspice;
    if (base == QLatin1String("qucsator_rf") || base == QLatin1String("qucsator_rf.exe"))
        return Engine::Qucsator;
    if (base == QLatin1String("qucsconv_rf") || base == QLatin1String("qucsconv_rf.exe"))
        return Engine::Qucsconv;
    if (base == QLatin1String("xyce") || base == QLatin1String("xyce.exe"))
        return Engine::Xyce;
    // Parallel Xyce (XyceParExecutable, "mpirun -np %p .../Xyce"): MPI has no
    // browser equivalent; xyce-wasm is the serial build.
    if (base == QLatin1String("mpirun") || base == QLatin1String("mpiexec"))
        return Engine::Mpi;
    return Engine::None;
}

// Value of a "-x value" argument, or empty.
QString argValue(const QStringList &args, const QString &flag)
{
    const int i = args.indexOf(flag);
    return (i >= 0 && i + 1 < args.size()) ? args.at(i + 1) : QString();
}

bool launch(QProcess &process)
{
    const Engine engine = engineFor(process.program());
    if (engine == Engine::None)
        return false;   // other programs keep failing with FailedToStart

    if (engine == Engine::Mpi) {
        process.qucswebFailToStart(QStringLiteral(
            "Parallel Xyce (MPI) is not available in the browser; the serial Xyce runs instead "
            "when XyceExecutable is the default /usr/local/bin/Xyce."));
        return true;
    }

    QStringList args = process.arguments();
    QJsonObject req;
    QString engineName;
    if (engine == Engine::Qucsconv) {
        // Tools > Data files converter (dialogs/importdialog.cpp):
        // "qucsconv_rf -if <fmt> -of <fmt> -i <input> -o <output>". The input
        // comes from a file dialog, the output is in the work directory.
        // Relative paths are made absolute against the working directory.
        // Without -o the result is on stdout.
        engineName = QStringLiteral("qucsconv (qucsator-wasm)");
        const QString base = process.workingDirectory().isEmpty() ? QDir::currentPath()
                                                                  : process.workingDirectory();
        QJsonArray inputs, outputs;
        for (const QString flag : {QStringLiteral("-i"), QStringLiteral("-o")}) {
            const int i = args.indexOf(flag);
            if (i < 0 || i + 1 >= args.size())
                continue;
            args[i + 1] = QDir(base).absoluteFilePath(args.at(i + 1));
            (flag == QLatin1String("-i") ? inputs : outputs).append(args.at(i + 1));
        }
        if (inputs.isEmpty()) {
            process.qucswebFailToStart(QStringLiteral("qucsconv: expected -i <input file>."));
            return true;
        }
        req[QStringLiteral("engine")] = QStringLiteral("qucsconv");
        // The engine returns the files created under cwd: use the output's
        // (or input's) folder, never "/" (Qt's current directory here).
        const QString anchor = (outputs.isEmpty() ? inputs : outputs).first().toString();
        req[QStringLiteral("cwd")] = QFileInfo(anchor).absolutePath();
        req[QStringLiteral("inputs")] = inputs;
        req[QStringLiteral("outputs")] = outputs;
    } else if (engine == Engine::Ngspice || engine == Engine::Xyce) {
        // Qucs-S runs ngspice in its work directory with a relative netlist,
        // and Xyce there with an absolute one ("Xyce -a <workdir>/
        // spice4qucs.<analysis>.cir", extsimkernels/xyce.cpp). Xyce writes its
        // .prn files into that directory, which the run sends back.
        const bool xyce = engine == Engine::Xyce;
        engineName = xyce ? QStringLiteral("xyce-wasm") : QStringLiteral("ngspice-wasm");
        req[QStringLiteral("engine")] = xyce ? QStringLiteral("xyce") : QStringLiteral("ngspice");
        req[QStringLiteral("cwd")] = process.workingDirectory();
        req[QStringLiteral("scanCwd")] = true;
        req[QStringLiteral("follow")] = QStringLiteral("spice");
    } else {
        // Qucs-S runs "qucsator_rf -b -g -i <netlist> -o <dataset>" with
        // absolute paths and no working directory (dialogs/simmessage.cpp).
        engineName = QStringLiteral("qucsator-wasm");
        const QString netlist = argValue(args, QStringLiteral("-i"));
        const QString dataset = argValue(args, QStringLiteral("-o"));
        if (netlist.isEmpty() || dataset.isEmpty() || !QFileInfo(netlist).isAbsolute()
            || !QFileInfo(dataset).isAbsolute()) {
            process.qucswebFailToStart(QStringLiteral("Qucsator: expected -i <netlist> -o <dataset> with absolute paths."));
            return true;
        }
        req[QStringLiteral("engine")] = QStringLiteral("qucsator");
        req[QStringLiteral("cwd")] = QFileInfo(netlist).absolutePath();
        req[QStringLiteral("inputs")] = QJsonArray{netlist};
        req[QStringLiteral("outputs")] = QJsonArray{dataset};
        req[QStringLiteral("follow")] = QStringLiteral("quoted");
    }
    req[QStringLiteral("args")] = QJsonArray::fromStringList(args);
    const QByteArray json = QJsonDocument(req).toJson(QJsonDocument::Compact);
    const int id = qucsweb_sim_start(json.constData());
    if (id == 0) {
        process.qucswebFailToStart(
            QStringLiteral("The in-browser simulation engine (%1) is not loaded.").arg(engineName));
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
