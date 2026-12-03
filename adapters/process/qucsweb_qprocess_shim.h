// SPDX-License-Identifier: GPL-3.0-or-later
//
// QProcess facade for Qt for WebAssembly (ADR-0014).
//
// Qt for WebAssembly is built with QT_FEATURE_process = -1: <QProcess> only
// declares an empty, non-constructible stub, so upstream Qucs-S does not
// compile. This header is force-included (-include) into every C++
// translation unit of the WASM build, BEFORE any other header. It:
//
//   1. includes Qt's real qprocess.h with the stub class renamed, so that
//      QProcessEnvironment (which IS available on WASM) keeps working and the
//      QPROCESS_H include guard blocks every later inclusion;
//   2. declares a source-compatible QProcess with the API subset Qucs-S uses.
//
// Without a launcher, every start() fails asynchronously with FailedToStart,
// as a desktop QProcess does for a missing executable. A launcher (see
// qucsweb_process_launcher.h) can take over specific programs, e.g. route
// "ngspice" to the remote simulation API or to ngspice-wasm (WP5/WP4).
//
// No-op on non-WASM builds.
#pragma once

#if defined(__EMSCRIPTEN__) && defined(__cplusplus)

#include <QtCore/qglobal.h>

#if QT_CONFIG(process)
#error "This Qt for WebAssembly has QProcess; the facade is not needed (ADR-0014)"
#endif

#include <QtCore/qcompare.h>
#include <QtCore/qiodevice.h>
#include <QtCore/qshareddata.h>
#include <QtCore/qstringlist.h>
#include <functional>

#define QProcess QucsWebQtProcessStub
#include <QtCore/qprocess.h>
#undef QProcess

#define QUCSWEB_QPROCESS_FACADE 1

QT_BEGIN_NAMESPACE

class QProcess : public QIODevice
{
    Q_OBJECT
public:
    enum ProcessError { FailedToStart, Crashed, Timedout, ReadError, WriteError, UnknownError };
    Q_ENUM(ProcessError)
    enum ProcessState { NotRunning, Starting, Running };
    Q_ENUM(ProcessState)
    enum ProcessChannel { StandardOutput, StandardError };
    Q_ENUM(ProcessChannel)
    enum ProcessChannelMode {
        SeparateChannels, MergedChannels, ForwardedChannels,
        ForwardedOutputChannel, ForwardedErrorChannel
    };
    Q_ENUM(ProcessChannelMode)
    enum InputChannelMode { ManagedInputChannel, ForwardedInputChannel };
    Q_ENUM(InputChannelMode)
    enum ExitStatus { NormalExit, CrashExit };
    Q_ENUM(ExitStatus)

    explicit QProcess(QObject *parent = nullptr);
    ~QProcess() override;

    void start(const QString &program, const QStringList &arguments = {}, OpenMode mode = ReadWrite);
    void start(OpenMode mode = ReadWrite);
    void startCommand(const QString &command, OpenMode mode = ReadWrite);
    bool startDetached(qint64 *pid = nullptr);
    bool open(OpenMode mode = ReadWrite) override;

    QString program() const { return m_program; }
    void setProgram(const QString &program) { m_program = program; }
    QStringList arguments() const { return m_arguments; }
    void setArguments(const QStringList &arguments) { m_arguments = arguments; }

    ProcessChannelMode processChannelMode() const { return m_channelMode; }
    void setProcessChannelMode(ProcessChannelMode mode) { m_channelMode = mode; }
    InputChannelMode inputChannelMode() const { return ManagedInputChannel; }
    void setInputChannelMode(InputChannelMode) {}
    ProcessChannel readChannel() const { return m_readChannel; }
    void setReadChannel(ProcessChannel channel) { m_readChannel = channel; }
    void closeReadChannel(ProcessChannel) {}
    void closeWriteChannel();

    void setStandardInputFile(const QString &fileName) { m_stdinFile = fileName; }
    QString standardInputFile() const { return m_stdinFile; }
    void setStandardOutputFile(const QString &, OpenMode = Truncate) {}
    void setStandardErrorFile(const QString &, OpenMode = Truncate) {}
    void setStandardOutputProcess(QProcess *) {}

    QString workingDirectory() const { return m_workingDirectory; }
    void setWorkingDirectory(const QString &dir) { m_workingDirectory = dir; }

    void setEnvironment(const QStringList &environment);
    QStringList environment() const { return m_environment.toStringList(); }
    void setProcessEnvironment(const QProcessEnvironment &environment) { m_environment = environment; }
    QProcessEnvironment processEnvironment() const { return m_environment; }

    QProcess::ProcessError error() const { return m_error; }
    QProcess::ProcessState state() const { return m_state; }
    qint64 processId() const { return 0; }

    bool waitForStarted(int msecs = 30000);
    bool waitForReadyRead(int msecs = 30000) override;
    bool waitForBytesWritten(int msecs = 30000) override;
    bool waitForFinished(int msecs = 30000);

    QByteArray readAllStandardOutput();
    QByteArray readAllStandardError();

    int exitCode() const { return m_exitCode; }
    QProcess::ExitStatus exitStatus() const { return m_exitStatus; }

    qint64 bytesToWrite() const override { return 0; }
    bool isSequential() const override { return true; }
    qint64 bytesAvailable() const override;
    void close() override;

    static int execute(const QString &program, const QStringList &arguments = {});
    static bool startDetached(const QString &program, const QStringList &arguments = {},
                              const QString &workingDirectory = QString(), qint64 *pid = nullptr);
    static QStringList systemEnvironment();
    static QString nullDevice() { return QStringLiteral("/dev/null"); }
    static QStringList splitCommand(QStringView command);

    // ---- Qucs-S Web extensions, used only by launchers ----------------------
    // Mark the process as running (call from inside a launcher).
    void qucswebSetRunning();
    // Append output; emits readyRead / readyReadStandard{Output,Error}.
    void qucswebAppendOutput(const QByteArray &data, ProcessChannel channel = StandardOutput);
    // Report completion.
    void qucswebFinish(int exitCode, ExitStatus status = NormalExit);
    // Report failure to start with a user-visible reason.
    void qucswebFailToStart(const QString &reason);
    // Called by kill()/terminate(); set by launchers that can cancel.
    void qucswebSetCancelHandler(std::function<void()> handler) { m_cancel = std::move(handler); }
    // Receives what the caller write()s to the process's stdin while it is
    // running (interactive programs, e.g. Octave). Without a handler, stdin
    // data is discarded. Called synchronously from write().
    void qucswebSetInputHandler(std::function<void(const QByteArray &)> handler) { m_input = std::move(handler); }
    // Called by closeWriteChannel() (end of stdin), if set.
    void qucswebSetInputClosedHandler(std::function<void()> handler) { m_inputClosed = std::move(handler); }

public Q_SLOTS:
    void terminate();
    void kill();

Q_SIGNALS:
    void started(QPrivateSignal);
    void finished(int exitCode, QProcess::ExitStatus exitStatus = NormalExit);
    void errorOccurred(QProcess::ProcessError error);
    void stateChanged(QProcess::ProcessState state, QPrivateSignal);
    void readyReadStandardOutput(QPrivateSignal);
    void readyReadStandardError(QPrivateSignal);

protected:
    void setProcessState(ProcessState state);
    qint64 readData(char *data, qint64 maxlen) override;
    qint64 writeData(const char *data, qint64 len) override;

private:
    void deliverPendingFailure();

    QString m_program;
    QStringList m_arguments;
    QString m_workingDirectory;
    QString m_stdinFile;
    QProcessEnvironment m_environment;
    ProcessChannelMode m_channelMode = SeparateChannels;
    ProcessChannel m_readChannel = StandardOutput;
    ProcessState m_state = NotRunning;
    ProcessError m_error = UnknownError;
    ExitStatus m_exitStatus = NormalExit;
    int m_exitCode = 0;
    QByteArray m_stdout;
    QByteArray m_stderr;
    QString m_pendingFailure;
    bool m_failurePending = false;
    std::function<void()> m_cancel;
    std::function<void(const QByteArray &)> m_input;
    std::function<void()> m_inputClosed;

    Q_DISABLE_COPY(QProcess)
};

QT_END_NAMESPACE

#endif // __EMSCRIPTEN__ && __cplusplus
