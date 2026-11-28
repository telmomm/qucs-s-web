# SPDX-License-Identifier: GPL-3.0-or-later
# Included after Qucsator-RF's project() (CMAKE_PROJECT_INCLUDE, build.sh).
# Link options for the WebAssembly targets only: CMAKE_EXE_LINKER_FLAGS would
# also reach CMake's try_compile checks, which these options break.
add_link_options(${QW_LINK_OPTIONS})
