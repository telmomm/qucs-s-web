# SPDX-License-Identifier: GPL-3.0-or-later
# WebAssembly finalisation of the upstream Qucs-S GUI target.
#
# Upstream creates the GUI with a plain ADD_EXECUTABLE (not qt_add_executable)
# and uses the plain target_link_libraries() signature. So:
#  * Qt's WASM finaliser (HTML shell, qtloader.js, MODULARIZE, exported
#    runtime methods, embind) is never applied automatically, and
#  * qt_finalize_target() cannot be used, because it calls
#    target_link_libraries(<t> PRIVATE embind), which CMake rejects when mixed
#    with the plain signature.
# We therefore replicate _qt_internal_finalize_wasm_app() (Qt 6.10,
# Qt6WasmMacros.cmake), linking embind with the plain signature.
# Re-check this on every Qt bump.

function(qucs_web_configure_wasm_target target)
  if(NOT TARGET ${target})
    message(FATAL_ERROR "qucs_web_configure_wasm_target: target '${target}' not found")
  endif()

  # Put the .html/.js/.wasm/.data/qtloader.js together in the build root.
  set_target_properties(${target} PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}"
    QT_WASM_INITIAL_MEMORY "256MB"
  )

  # --- Equivalent of _qt_internal_finalize_wasm_app() ---
  _qt_internal_set_wasm_export_name("${target}")
  _qt_internal_add_wasm_extra_exported_methods("${target}")
  _qt_internal_wasm_add_target_helpers("${target}")
  target_link_libraries(${target} embind)   # plain signature (see above)

  # --- Qucs-S Web specifics ---
  target_link_options(${target} PRIVATE
    # Modal QDialog::exec() needs a re-entrant event loop (ADR-0013).
    "SHELL:-s ASYNCIFY"
    "SHELL:-Os"
    # Component library in the virtual FS (TECHNICAL_DESIGN.md §3).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/library@/share/qucs-s/library"
  )

  if(TARGET qucs_web_adapters)
    target_link_libraries(${target} qucs_web_adapters)  # plain signature: upstream uses it
  endif()
endfunction()
