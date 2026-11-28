// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once

namespace qucsweb::tools {

// Registers the process launcher that opens Qucs-S's Tools menu programs
// in-process (qucsweb_tools.h). Call from the start-up hook.
void installToolsLauncher();

} // namespace qucsweb::tools
