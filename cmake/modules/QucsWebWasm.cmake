# SPDX-License-Identifier: GPL-3.0-or-later
# WebAssembly link options for the Qucs-S GUI target. Values mirror toolchain.lock.

function(qucs_web_configure_wasm_target target)
  if(NOT TARGET ${target})
    message(WARNING "qucs_web_configure_wasm_target: target '${target}' not found; check upstream target name")
    return()
  endif()
  # Modal QDialog::exec() needs a re-entrant event loop (ADR-0013).
  target_link_options(${target} PRIVATE
    "SHELL:-sASYNCIFY"
    "SHELL:-Os"
    "SHELL:-sINITIAL_MEMORY=256MB"
    "SHELL:-sALLOW_MEMORY_GROWTH=1"
    # Component library into the virtual FS (TECHNICAL_DESIGN.md §3).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/library@/share/qucs-s/library"
  )
  if(TARGET qucs_web_adapters)
    target_link_libraries(${target} PRIVATE qucs_web_adapters)
  endif()
endfunction()
