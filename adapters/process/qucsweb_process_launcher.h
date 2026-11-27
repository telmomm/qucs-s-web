// SPDX-License-Identifier: GPL-3.0-or-later
//
// Hook that lets Qucs-S Web run selected "programs" without real processes
// (ADR-0014). A launcher receives every QProcess::start() call. It returns
// true if it takes ownership of the run: it must then call
// qucswebSetRunning(), later qucswebAppendOutput() / qucswebFinish(), and
// may install a cancel handler. If it returns false, start() fails with
// FailedToStart.
//
// The planned launchers are in adapters/simulation/: RemoteApi and LocalWasm,
// for program basenames such as "ngspice".
#pragma once

#include <QtCore/qglobal.h>

#if defined(__EMSCRIPTEN__)
#include <functional>

QT_BEGIN_NAMESPACE
class QProcess;
QT_END_NAMESPACE

namespace qucsweb {

using ProcessLauncher = std::function<bool(QProcess &process)>;

// Install (or clear, with an empty function) the global launcher.
void setProcessLauncher(ProcessLauncher launcher);
const ProcessLauncher &processLauncher();

} // namespace qucsweb
#endif
