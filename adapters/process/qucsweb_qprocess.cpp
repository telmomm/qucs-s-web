// SPDX-License-Identifier: GPL-3.0-or-later
// Implementation of the WASM QProcess facade. See qucsweb_qprocess_shim.h.
#include "qucsweb_qprocess_shim.h"

#ifdef QUCSWEB_QPROCESS_FACADE

#include "qucsweb_process_launcher.h"

#include <QtCore/QFileInfo>
#include <QtCore/QMetaObject>
#include <QtCore/QStringList>

#include <vector>

namespace qucsweb {
namespace {
std::vector<ProcessLauncher> &launchers()
{
    static std::vector<ProcessLauncher> list;
    return list;
}
} // namespace

void addProcessLauncher(ProcessLauncher launcher)
{
    if (launcher)
        launchers().push_back(std::move(launcher));
}

bool launchProcess(QProcess &process)
{
    for (const ProcessLauncher &launcher : launchers())
        if (launcher(process))
            return true;
    return false;
}
} // namespace qucsweb

QT_BEGIN_NAMESPACE

QProcess::QProcess(QObject *parent) : QIODevice(parent) {}

QProcess::~QProcess()
{
    if (m_state != NotRunning && m_cancel)
        m_cancel();
}

void QProcess::start(const QString &program, const QStringList &arguments, OpenMode mode)
{
    m_program = program;
    m_arguments = arguments;
    start(mode);
}

void QProcess::startCommand(const QString &command, OpenMode mode)
{
    QStringList args = splitCommand(command);
    if (args.isEmpty()) {
        qucswebFailToStart(QStringLiteral("empty command"));
        return;
    }
    const QString program = args.takeFirst();
    start(program, args, mode);
}

void QProcess::start(OpenMode mode)
{
    if (m_state != NotRunning) {
        qWarning("QProcess::start: Process is already running");
        return;
    }
    m_stdout.clear();
    m_stderr.clear();
    m_exitCode = 0;
    m_exitStatus = NormalExit;
    m_cancel = nullptr;
    m_input = nullptr;
    m_inputClosed = nullptr;
    QIODevice::open(mode | QIODevice::Unbuffered);
    setProcessState(Starting);

    if (qucsweb::launchProcess(*this))
        return; // a launcher drives the rest of the lifecycle

    // Same observable behaviour as a missing executable on the desktop:
    // asynchronous FailedToStart, unless someone waits synchronously first.
    m_pendingFailure = QStringLiteral("Running external programs (%1) is not available in the "
                                      "browser build of Qucs-S.")
                           .arg(QFileInfo(m_program).fileName());
    m_failurePending = true;
    QMetaObject::invokeMethod(this, [this] { deliverPendingFailure(); }, Qt::QueuedConnection);
}

bool QProcess::open(OpenMode mode)
{
    start(mode);
    return m_state != NotRunning || !m_failurePending;
}

bool QProcess::startDetached(qint64 *pid)
{
    if (pid)
        *pid = 0;
    return false;
}

void QProcess::setEnvironment(const QStringList &environment)
{
    QProcessEnvironment env;
    for (const QString &entry : environment) {
        const qsizetype eq = entry.indexOf(u'=');
        if (eq > 0)
            env.insert(entry.left(eq), entry.mid(eq + 1));
    }
    m_environment = env;
}

bool QProcess::waitForStarted(int)
{
    deliverPendingFailure();
    return m_state == Running;
}

bool QProcess::waitForReadyRead(int)
{
    deliverPendingFailure();
    return bytesAvailable() > 0;
}

bool QProcess::waitForBytesWritten(int) { return false; }

bool QProcess::waitForFinished(int)
{
    // Launcher-driven runs are asynchronous and cannot be awaited without
    // re-entering the event loop. Callers fall back to their signal path.
    deliverPendingFailure();
    return false;
}

QByteArray QProcess::readAllStandardOutput()
{
    QByteArray out;
    out.swap(m_stdout);
    return out;
}

QByteArray QProcess::readAllStandardError()
{
    QByteArray err;
    err.swap(m_stderr);
    return err;
}

qint64 QProcess::bytesAvailable() const
{
    const QByteArray &buf = (m_readChannel == StandardOutput) ? m_stdout : m_stderr;
    return buf.size() + QIODevice::bytesAvailable();
}

void QProcess::close()
{
    kill();
    QIODevice::close();
}

int QProcess::execute(const QString &, const QStringList &)
{
    return -2; // Qt: "-2 if the process cannot be started"
}

bool QProcess::startDetached(const QString &, const QStringList &, const QString &, qint64 *pid)
{
    if (pid)
        *pid = 0;
    return false;
}

QStringList QProcess::systemEnvironment() { return {}; }

// QProcess::splitCommand(QStringView) is NOT defined here: QtCore for WASM
// already exports it (it is the only member of Qt's stub class), with the
// same mangled name, so the facade reuses Qt's implementation.

void QProcess::qucswebSetRunning()
{
    setProcessState(Running);
    emit started(QPrivateSignal());
}

void QProcess::qucswebAppendOutput(const QByteArray &data, ProcessChannel channel)
{
    if (data.isEmpty())
        return;
    if (channel == StandardError && m_channelMode != MergedChannels) {
        m_stderr += data;
        emit readyReadStandardError(QPrivateSignal());
    } else {
        m_stdout += data;
        emit readyReadStandardOutput(QPrivateSignal());
    }
    emit readyRead();
}

void QProcess::qucswebFinish(int exitCode, ExitStatus status)
{
    if (m_state == NotRunning)
        return;
    m_exitCode = exitCode;
    m_exitStatus = status;
    m_cancel = nullptr;
    m_input = nullptr;
    m_inputClosed = nullptr;
    if (status == CrashExit) {
        m_error = Crashed;
        emit errorOccurred(Crashed);
    }
    setProcessState(NotRunning);
    emit finished(exitCode, status);
}

void QProcess::qucswebFailToStart(const QString &reason)
{
    m_pendingFailure = reason;
    m_failurePending = true;
    deliverPendingFailure();
}

void QProcess::deliverPendingFailure()
{
    if (!m_failurePending)
        return;
    m_failurePending = false;
    m_error = FailedToStart;
    setErrorString(m_pendingFailure);
    m_stderr += m_pendingFailure.toUtf8() + '\n';
    setProcessState(NotRunning);
    emit errorOccurred(FailedToStart);
}

void QProcess::terminate() { kill(); }

void QProcess::kill()
{
    if (m_state == NotRunning)
        return;
    if (m_cancel) {
        auto cancel = std::move(m_cancel);
        m_cancel = nullptr;
        cancel();
    }
    qucswebFinish(-1, CrashExit);
}

void QProcess::setProcessState(ProcessState state)
{
    if (m_state == state)
        return;
    m_state = state;
    emit stateChanged(state, QPrivateSignal());
}

qint64 QProcess::readData(char *data, qint64 maxlen)
{
    QByteArray &buf = (m_readChannel == StandardOutput) ? m_stdout : m_stderr;
    const qint64 n = qMin<qint64>(maxlen, buf.size());
    memcpy(data, buf.constData(), size_t(n));
    buf.remove(0, n);
    return n;
}

qint64 QProcess::writeData(const char *data, qint64 len)
{
    // Interactive launchers (e.g. Octave) take stdin; otherwise it is
    // discarded, as there is no process to feed.
    if (m_state == Running && m_input && len > 0)
        m_input(QByteArray(data, len));
    return len;
}

void QProcess::closeWriteChannel()
{
    if (m_state == Running && m_inputClosed)
        m_inputClosed();
}

QT_END_NAMESPACE

#endif // QUCSWEB_QPROCESS_FACADE
