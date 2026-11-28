# SPDX-License-Identifier: GPL-3.0-or-later
#
# Qucs-S Web superbuild.
# Builds ONLY the upstream Qucs-S GUI target (upstream/qucs_s/qucs) plus our
# web adapters, without patching the upstream top-level CMakeLists.txt
# (ADR-0011). Configure with Qt's wrapper so the WASM toolchain is used:
#
#   qt-cmake -S . -B build/wasm -G Ninja -DCMAKE_BUILD_TYPE=Release
#
cmake_minimum_required(VERSION 3.21)
project(qucs-s-web VERSION 0.2.0 LANGUAGES CXX)

set(UPSTREAM_DIR "${CMAKE_SOURCE_DIR}/upstream/qucs_s")
if(NOT EXISTS "${UPSTREAM_DIR}/qucs/CMakeLists.txt")
  message(FATAL_ERROR "Upstream Qucs-S missing. Run: git submodule update --init --depth 1")
endif()

list(APPEND CMAKE_MODULE_PATH "${CMAKE_SOURCE_DIR}/cmake/modules")

# --- Variables that upstream's top-level CMakeLists.txt normally provides ---
file(STRINGS "${UPSTREAM_DIR}/VERSION" QUCS_VERSION)
set(QUCS_NAME "qucs-s")
set(PROJECT_VERSION "${QUCS_VERSION}")
set(GIT "")   # upstream embeds the git hash; left empty for reproducibility
set(qucs-suite_SOURCE_DIR "${UPSTREAM_DIR}")

find_package(Qt6 REQUIRED COMPONENTS Core Gui Widgets LinguistTools)
set(QT_VERSION ${Qt6Core_VERSION})
message(STATUS "Qucs-S Web ${qucs-s-web_VERSION} / Qucs-S ${QUCS_VERSION} / Qt ${QT_VERSION}")

set(CMAKE_POSITION_INDEPENDENT_CODE ON)
if(NOT CMAKE_BUILD_TYPE STREQUAL "Debug")
  add_compile_definitions(QT_NO_DEBUG_OUTPUT)
endif()

option(QUCS_WEB_BUILD_ADAPTERS "Build qucs-s-web adapters" ON)

if(EMSCRIPTEN)
  # Qt for WASM has no QProcess. Force-include the facade into every C++ TU,
  # before any other header, so upstream compiles unmodified (ADR-0014).
  add_compile_options("SHELL:-include ${CMAKE_SOURCE_DIR}/adapters/process/qucsweb_qprocess_shim.h")
endif()

# --- Upstream GUI ---
add_subdirectory("${UPSTREAM_DIR}/qucs" upstream-qucs)

# --- Our code ---
if(EMSCRIPTEN AND NOT QUCS_WEB_BUILD_ADAPTERS)
  message(FATAL_ERROR "The WASM build needs the adapters (QProcess facade)")
endif()
if(QUCS_WEB_BUILD_ADAPTERS)
  add_subdirectory(adapters)
endif()

# --- WebAssembly specifics ---
if(EMSCRIPTEN)
  include(QucsWebWasm)
  qucs_web_configure_wasm_target(qucs-s)
endif()
