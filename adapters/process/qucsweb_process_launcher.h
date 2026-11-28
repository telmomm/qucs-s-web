// SPDX-License-Identifier: GPL-3.0-or-later
//
// Hook that lets Qucs-S Web run selected "programs" without real processes
// (ADR-0014). A launcher receives every QProcess::start() call. It returns
// true if it takes ownership of the run: it must then call
// qucswebSetRunning(), later qucswebAppendOutput() / qucswebFinish(), and
// may install a cancel handler. If it returns false, start() fails with
// FailedToStart.
//
// Several launchers can be registered (e.g. adapters/simulation/ for
// "ngspice"); start() offers the process to each, in registration order,
// until one takes it.
#pragma once

#include <QtCore/qglobal.h>

#if defined(__EMSCRIPTEN__)
#include <functional>

QT_BEGIN_NAMESPACE
class QProcess;
QT_END_NAMESPACE

namespace qucsweb {

using ProcessLauncher = std::function<bool(QProcess &process)>;

// Adds a launcher. Each launcher must only take the programs it handles.
void addProcessLauncher(ProcessLauncher launcher);
// Offers the process to the registered launchers; true if one took it.
bool launchProcess(QProcess &process);

} // namespace qucsweb
#endif
