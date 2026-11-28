// SPDX-License-Identifier: GPL-3.0-or-later
//
// Force-included (after the QProcess facade) into every translation unit of
// the Qucs-S tool programs that Qucs-S Web builds into the main binary
// (adapters/tools/CMakeLists.txt). Each tool includes this through its own
// prefix/<tool>.h, which then renames the tool's identifiers that clash with
// Qucs-S or another tool.
//
// Order matters: all Qt and standard headers are included HERE, before any
// rename macro is defined, so that their include guards keep the macros from
// ever touching Qt or library declarations. Only the tool's own code is
// renamed.
#pragma once

#if defined(__cplusplus)

#include <QtWidgets/QtWidgets>
#include <QtPrintSupport/QtPrintSupport>
#include <QtSvg/QtSvg>
#include <QtSvgWidgets/QtSvgWidgets>

#include <algorithm>
#include <array>
#include <cfloat>
#include <chrono>
#include <climits>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <fstream>
#include <functional>
#include <iomanip>
#include <iostream>
#include <limits>
#include <list>
#include <map>
#include <memory>
#include <numeric>
#include <optional>
#include <random>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <tuple>
#include <unordered_map>
#include <utility>
#include <vector>
#include <float.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "qucsweb_tools.h"

// The tools are separate programs on the desktop: quitting one, closing "all
// windows" or restyling "the application" must only affect that tool here.
// qApp is redirected to a per-tool proxy (QUCSWEB_TOOL_ID, set by the tool's
// prefix) that forwards everything else to the real application.
#undef qApp
#define qApp (::qucsweb::tools::appProxy(QUCSWEB_TOOL_ID))

// A tool's internal-error exit(-1) would end the whole web application.
#define exit(code) ::qucsweb::tools::toolExit(QUCSWEB_TOOL_ID, (code))

#endif // __cplusplus
