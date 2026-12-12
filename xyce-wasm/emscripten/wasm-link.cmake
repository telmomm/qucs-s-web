# SPDX-License-Identifier: GPL-3.0-or-later
# Included after Xyce's project() (CMAKE_PROJECT_INCLUDE, build.sh).
# Link options for the WebAssembly executable only: CMAKE_EXE_LINKER_FLAGS
# would also reach CMake's try_compile checks, which these options break.
add_link_options(${QW_LINK_OPTIONS})
