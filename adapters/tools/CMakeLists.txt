# SPDX-License-Identifier: GPL-3.0-or-later
# Qucs-S's Tools menu programs, built into the Qucs-S Web binary
# (qucsweb_tools.h). Each tool is an OBJECT library made from its upstream
# sources, main.cpp included (its main() is renamed and never called: the
# settings functions and globals it defines are used by start/<tool>.cpp).
# A force-included prefix (prefix/<tool>.h, from gen-prefixes.py) renames the
# tool's identifiers that clash with Qucs-S or another tool.
#
# The targets are listed in the global property QUCS_WEB_TOOL_TARGETS, which
# cmake/modules/QucsWebWasm.cmake links into qucs-s.

set(_up "${UPSTREAM_DIR}")
set(_here "${CMAKE_CURRENT_SOURCE_DIR}")
find_package(Qt6 REQUIRED COMPONENTS Core Gui Widgets Svg SvgWidgets PrintSupport)

# qucs_web_add_tool(<id> DIR <src dir> SOURCES ... [QRC ...] [INCLUDES ...])
function(qucs_web_add_tool id)
  cmake_parse_arguments(T "" "DIR" "SOURCES;QRC;INCLUDES" ${ARGN})
  set(target qucs_web_tool_${id})
  file(GLOB _hdrs CONFIGURE_DEPENDS "${T_DIR}/*.h")
  add_library(${target} OBJECT ${T_SOURCES} ${_hdrs} ${T_QRC} "${_here}/start/${id}.cpp")
  set_target_properties(${target} PROPERTIES AUTOMOC ON AUTORCC ON CXX_STANDARD 20
                                             CXX_STANDARD_REQUIRED ON CXX_EXTENSIONS OFF
                                             # The WASM Qt kit has no zstd: a host rcc built
                                             # with it (Linux) would emit zstd resources that
                                             # reference qResourceFeatureZstd(). Upstream's
                                             # qt6_add_resources() passes this flag itself.
                                             AUTORCC_OPTIONS "--no-zstd")
  target_include_directories(${target} PRIVATE
    ${T_INCLUDES} "${T_DIR}" "${_here}" "${_here}/prefix"
    "${CMAKE_BINARY_DIR}/upstream-qucs")   # config.h (QUCS_NAME, PACKAGE_VERSION)
  target_compile_definitions(${target} PRIVATE HAVE_CONFIG_H)
  # -w: upstream code, built as upstream builds it in Release.
  target_compile_options(${target} PRIVATE -w "SHELL:-include ${_here}/prefix/${id}.h")
  # Desktop main() is never called (start/<id>.cpp replaces it).
  foreach(src IN LISTS T_SOURCES)
    get_filename_component(_name "${src}" NAME)
    if(_name STREQUAL "main.cpp")
      set_source_files_properties("${src}" TARGET_DIRECTORY ${target}
        PROPERTIES COMPILE_DEFINITIONS "main=qucsweb_${id}_unused_main")
    endif()
  endforeach()
  target_link_libraries(${target} PUBLIC Qt6::Core Qt6::Gui Qt6::Widgets Qt6::Svg Qt6::SvgWidgets
                                         Qt6::PrintSupport)
  set_property(GLOBAL APPEND PROPERTY QUCS_WEB_TOOL_TARGETS ${target})
endfunction()

foreach(_t filter activefilter transcalc attenuator powercombining)
  set(_dir_filter qucs-filter)
  set(_dir_activefilter qucs-activefilter)
  set(_dir_transcalc qucs-transcalc)
  set(_dir_attenuator qucs-attenuator)
  set(_dir_powercombining qucs-powercombining)
  set(_dir "${_up}/${_dir_${_t}}")
  file(GLOB _srcs CONFIGURE_DEPENDS "${_dir}/*.cpp")
  file(GLOB _qrc CONFIGURE_DEPENDS "${_dir}/*.qrc")
  qucs_web_add_tool(${_t} DIR "${_dir}" SOURCES ${_srcs} QRC ${_qrc} INCLUDES "${_up}/qucs")
endforeach()

# RxCalc and the S-parameter viewer are upstream submodules of Qucs-S
# (upstream/qucs_s/rxcalc, upstream/qucs_s/qucs-s-spar-viewer).
if(EXISTS "${_up}/rxcalc/sources/rxcalc.cpp")
  file(GLOB _srcs CONFIGURE_DEPENDS "${_up}/rxcalc/sources/*.cpp")
  qucs_web_add_tool(rxcalc DIR "${_up}/rxcalc/sources" SOURCES ${_srcs}
                    QRC "${_up}/rxcalc/resources/images.qrc")
  target_compile_definitions(qucs_web_tool_rxcalc PRIVATE APP_VERSION="0.7.0" APP_NAME="RxCalc")
else()
  message(FATAL_ERROR "upstream/qucs_s/rxcalc is missing: git submodule update --init --recursive")
endif()

set(_spar "${_up}/qucs-s-spar-viewer")
if(EXISTS "${_spar}/src/main.cpp")
  # Same source set as the viewer's own CMakeLists.txt.
  file(GLOB_RECURSE _srcs CONFIGURE_DEPENDS
    "${_spar}/src/Schematic/*.cpp" "${_spar}/src/Misc/*.cpp" "${_spar}/src/SPAR/*.cpp"
    "${_spar}/src/UI/*.cpp" "${_spar}/src/Tools/*.cpp")
  list(APPEND _srcs "${_spar}/src/main.cpp")
  file(GLOB_RECURSE _hdrs CONFIGURE_DEPENDS "${_spar}/src/*.h")
  file(STRINGS "${_up}/VERSION" QUCS_S_VERSION)
  file(STRINGS "${_spar}/VERSION" PROJECT_VERSION)
  set(QUCS_NAME "qucs-s")
  configure_file("${_spar}/config.h.cmake" "${CMAKE_CURRENT_BINARY_DIR}/sparviewer/config.h")
  qucs_web_add_tool(sparviewer DIR "${_spar}/src" SOURCES ${_srcs} ${_hdrs}
                    QRC "${_spar}/src/qucs-s-spar-viewer.qrc"
                    INCLUDES "${CMAKE_CURRENT_BINARY_DIR}/sparviewer")
else()
  message(FATAL_ERROR "upstream/qucs_s/qucs-s-spar-viewer is missing: git submodule update --init --recursive")
endif()

# The launcher (not a tool: no prefix). It reads QucsSettings from upstream.
add_library(qucs_web_tools_launcher OBJECT
  qucsweb_tools.h qucsweb_tools_launcher.h qucsweb_tools_launcher.cpp)
set_target_properties(qucs_web_tools_launcher PROPERTIES AUTOMOC ON)
target_include_directories(qucs_web_tools_launcher PRIVATE
  "${_here}" "${_here}/.." "${_up}/qucs" "${CMAKE_BINARY_DIR}/upstream-qucs")
target_link_libraries(qucs_web_tools_launcher PUBLIC Qt6::Core Qt6::Gui Qt6::Widgets Qt6::Svg
                                                     Qt6::SvgWidgets Qt6::Xml Qt6::PrintSupport)
set_property(GLOBAL APPEND PROPERTY QUCS_WEB_TOOL_TARGETS qucs_web_tools_launcher)
