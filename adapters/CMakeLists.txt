# SPDX-License-Identifier: GPL-3.0-or-later
# Placeholder: adapters are added as they are implemented (WP3, WP5).
# They are compiled into a static library linked into the qucs-s target.
add_library(qucs_web_adapters STATIC browser/qucs_web_version.cpp)
target_include_directories(qucs_web_adapters PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(qucs_web_adapters PUBLIC Qt6::Core)
target_compile_features(qucs_web_adapters PUBLIC cxx_std_17)
