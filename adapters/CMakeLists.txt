# SPDX-License-Identifier: GPL-3.0-or-later
# Qucs-S Web adapters, linked into qucs-s.
set(QUCS_WEB_ADAPTER_SOURCES
  browser/qucs_web_version.cpp
  filesystem/qucsweb_zip.h
  filesystem/qucsweb_zip.cpp
)
if(EMSCRIPTEN)
  # QProcess facade (ADR-0014). The header must be in the sources for AUTOMOC.
  list(APPEND QUCS_WEB_ADAPTER_SOURCES
    process/qucsweb_qprocess_shim.h
    process/qucsweb_process_launcher.h
    process/qucsweb_qprocess.cpp
    browser/qucsweb_startup.h
    browser/qucsweb_startup.cpp
    filesystem/qucsweb_filesmenu.h
    filesystem/qucsweb_filesmenu.cpp
    simulation/qucsweb_sim_launcher.h
    simulation/qucsweb_sim_launcher.cpp
  )
endif()

# OBJECT library: its objects are always linked into qucs-s. A static archive
# would let the linker drop qucsweb_startup.cpp, whose only entry point is a
# static registration (Q_COREAPP_STARTUP_FUNCTION) that nobody references.
add_library(qucs_web_adapters OBJECT ${QUCS_WEB_ADAPTER_SOURCES})
set_target_properties(qucs_web_adapters PROPERTIES AUTOMOC ON)
target_include_directories(qucs_web_adapters PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
# ZlibPrivate: Qt's bundled zlib, used to inflate uploaded .zip projects.
find_package(Qt6 REQUIRED COMPONENTS Widgets ZlibPrivate)
target_link_libraries(qucs_web_adapters PUBLIC Qt6::Core Qt6::Widgets Qt6::ZlibPrivate)
target_compile_features(qucs_web_adapters PUBLIC cxx_std_17)
