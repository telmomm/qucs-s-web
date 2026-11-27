# SPDX-License-Identifier: GPL-3.0-or-later
# Qucs-S Web adapters, compiled into a static library linked into qucs-s.
set(QUCS_WEB_ADAPTER_SOURCES
  browser/qucs_web_version.cpp
)
if(EMSCRIPTEN)
  # QProcess facade (ADR-0014). The header must be in the sources for AUTOMOC.
  list(APPEND QUCS_WEB_ADAPTER_SOURCES
    process/qucsweb_qprocess_shim.h
    process/qucsweb_process_launcher.h
    process/qucsweb_qprocess.cpp
  )
endif()

add_library(qucs_web_adapters STATIC ${QUCS_WEB_ADAPTER_SOURCES})
set_target_properties(qucs_web_adapters PROPERTIES AUTOMOC ON)
target_include_directories(qucs_web_adapters PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(qucs_web_adapters PUBLIC Qt6::Core)
target_compile_features(qucs_web_adapters PUBLIC cxx_std_17)
