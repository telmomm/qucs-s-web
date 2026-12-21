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

include(QucsWebExamples)   # sets QUCS_WEB_EXAMPLES_DIR

function(qucs_web_configure_wasm_target target)
  if(NOT TARGET ${target})
    message(FATAL_ERROR "qucs_web_configure_wasm_target: target '${target}' not found")
  endif()

  # Put the .html/.js/.wasm/.data/qtloader.js together in the build root.
  # NO_WASM_DEFAULT_FILES: we ship our own branded HTML shell (below)
  # instead of Qt's generic wasm_shell.html.
  set_target_properties(${target} PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}"
    QT_WASM_INITIAL_MEMORY "256MB"
    NO_WASM_DEFAULT_FILES TRUE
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
    # IndexedDB-backed persistence of the home directory (adapters/browser/qucsweb_startup.cpp).
    "SHELL:-lidbfs.js"
    # Component library in the virtual FS (TECHNICAL_DESIGN.md §3).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/library@/share/qucs-s/library"
    # Simulator path expected by the browser defaults seeded at start-up (adapters/simulation/ngspice-placeholder).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/adapters/simulation/ngspice-placeholder@/usr/local/bin/ngspice"
    # Included by every ngspice netlist Qucs-S writes (Ngspice::findMathFuncInc).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/qucs/extsimkernels/xspice/include/ngspice_mathfunc.inc@/share/qucs-s/xspice_cmlib/include/ngspice_mathfunc.inc"
    # SPICE subcircuits of spicecomponents (relay, winding, core...): upstream's QucsSettings.SpiceLibDir.
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/library/spicelibrary@/share/qucs-s/spicelibrary"
    # Demo examples for File > Examples (QucsWebExamples.cmake, seeded into QucsWorkspace at start-up).
    "SHELL:--preload-file ${QUCS_WEB_EXAMPLES_DIR}@/share/qucs-s/examples-dist"
    # Qucs-S's Octave scripts (loadQucsDataSet.m...): QucsSettings.OctaveDir,
    # passed to Octave with -p (adapters/octave/).
    "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/upstream/qucs_s/qucs/octave@/share/qucs-s/octave"
  )
  set_property(TARGET ${target} APPEND PROPERTY LINK_DEPENDS ${QUCS_WEB_EXAMPLES_FILES})
  # Qucsator-RF (qucsator-wasm/dist, built by qucsator-wasm/emscripten/build.sh):
  # the simulator selector offers it only when its path exists.
  if(EXISTS "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/qucsator.wasm")
    target_link_options(${target} PRIVATE
      "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/adapters/simulation/qucsator-placeholder@/usr/local/bin/qucsator_rf")
  endif()
  # Xyce (xyce-wasm/dist, built by xyce-wasm/emscripten/build.sh): same rule.
  if(EXISTS "${CMAKE_SOURCE_DIR}/xyce-wasm/dist/xyce.wasm")
    target_link_options(${target} PRIVATE
      "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/adapters/simulation/xyce-placeholder@/usr/local/bin/Xyce")
  endif()
  # Its data file converter (Tools > Data files converter): upstream looks
  # for qucsconv_rf next to qucsator_rf.
  if(EXISTS "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/qucsconv.wasm")
    target_link_options(${target} PRIVATE
      "SHELL:--preload-file ${CMAKE_SOURCE_DIR}/adapters/simulation/qucsconv-placeholder@/usr/local/bin/qucsconv_rf")
  endif()

  if(TARGET qucs_web_adapters)
    target_link_libraries(${target} qucs_web_adapters)  # plain signature: upstream uses it
  endif()
  # Tools menu programs built in (adapters/tools/CMakeLists.txt).
  get_property(_qucs_web_tools GLOBAL PROPERTY QUCS_WEB_TOOL_TARGETS)
  foreach(_tool IN LISTS _qucs_web_tools)
    target_link_libraries(${target} ${_tool})
  endforeach()

  qucs_web_install_web_files(${target})
endfunction()

# Web page around the WASM module: branded shell, Qt's loader, brand assets and
# the licence files the GPL requires next to the distributed binary.
function(qucs_web_install_web_files target)
  set(out "${CMAKE_BINARY_DIR}")
  _qt_internal_wasm_export_name_for_target(APPEXPORTNAME ${target})
  set(APPNAME ${target})
  set(PRELOAD "")
  set(QUCS_WEB_VERSION "${qucs-s-web_VERSION}")
  configure_file("${CMAKE_SOURCE_DIR}/web/shell/qucs-s.html.in" "${out}/${target}.html" @ONLY)
  # Landing page (site root): links to the app, the docs and the repository.
  configure_file("${CMAKE_SOURCE_DIR}/web/landing/index.html.in" "${out}/index.html" @ONLY)
  foreach(img editor.png simulation.png file-menu.png)
    configure_file("${CMAKE_SOURCE_DIR}/docs/images/${img}" "${out}/images/${img}" COPYONLY)
  endforeach()

  set(qt_platforms "${QT6_INSTALL_PREFIX}/plugins/platforms")
  configure_file("${qt_platforms}/qtloader.js" "${out}/qtloader.js" COPYONLY)

  foreach(asset logos/favicon.svg logos/qucs-s-web-horizontal.svg logos/qucs-s-web-icon.svg)
    get_filename_component(name "${asset}" NAME)
    configure_file("${CMAKE_SOURCE_DIR}/assets/${asset}" "${out}/${name}" COPYONLY)
  endforeach()

  # Simulation engine bridge (docs/SIMULATION_API.md) and the engine itself
  # (ngspice-wasm/dist, built by ngspice-wasm/emscripten/build.sh).
  configure_file("${CMAKE_SOURCE_DIR}/web/runtime/qucs-web-sim.js" "${out}/qucs-web-sim.js" COPYONLY)
  # Local files bridge (File > Open/Save to the computer).
  configure_file("${CMAKE_SOURCE_DIR}/web/runtime/qucs-web-files.js" "${out}/qucs-web-files.js" COPYONLY)
  # Unsaved-changes warning and persistent storage request.
  configure_file("${CMAKE_SOURCE_DIR}/web/runtime/qucs-web-session.js" "${out}/qucs-web-session.js" COPYONLY)
  # Cmd+Option shortcuts on a Mac (adapters/browser/qucsweb_shortcuts.cpp).
  configure_file("${CMAKE_SOURCE_DIR}/web/runtime/qucs-web-keys.js" "${out}/qucs-web-keys.js" COPYONLY)
  # View > Octave Window bridge; octave-wasm itself is loaded on first use.
  configure_file("${CMAKE_SOURCE_DIR}/web/runtime/qucs-web-octave.js" "${out}/qucs-web-octave.js" COPYONLY)
  if(EXISTS "${CMAKE_SOURCE_DIR}/ngspice-wasm/dist/ngspice.wasm")
    file(COPY "${CMAKE_SOURCE_DIR}/ngspice-wasm/dist/" DESTINATION "${out}/ngspice-wasm")
  else()
    message(WARNING "ngspice-wasm/dist not built: simulation will report that the engine is not loaded")
  endif()
  if(EXISTS "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/qucsator.wasm")
    file(COPY "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/" DESTINATION "${out}/qucsator-wasm")
  else()
    message(STATUS "qucsator-wasm/dist not built: Qucsator is not offered as a simulator")
  endif()
  if(EXISTS "${CMAKE_SOURCE_DIR}/xyce-wasm/dist/xyce.wasm")
    file(COPY "${CMAKE_SOURCE_DIR}/xyce-wasm/dist/" DESTINATION "${out}/xyce-wasm")
  else()
    message(STATUS "xyce-wasm/dist not built: Xyce is not offered as a simulator")
  endif()
  # GNU Octave (octave-wasm/dist, built by octave-wasm/emscripten/build.sh).
  if(EXISTS "${CMAKE_SOURCE_DIR}/octave-wasm/dist/octave-cli.wasm")
    file(COPY "${CMAKE_SOURCE_DIR}/octave-wasm/dist/" DESTINATION "${out}/octave-wasm")
  else()
    message(STATUS "octave-wasm/dist not built: View > Octave Window is disabled")
  endif()

  configure_file("${CMAKE_SOURCE_DIR}/LICENSE" "${out}/LICENSE.txt" COPYONLY)
  configure_file("${CMAKE_SOURCE_DIR}/THIRD_PARTY_NOTICES.md" "${out}/THIRD_PARTY_NOTICES.md" COPYONLY)

  # Full component list with copyrights and licence texts, generated from the
  # Qt kit's SPDX SBOMs plus LICENSES/ (scripts/gen-third-party-licenses.py).
  find_package(Python3 REQUIRED COMPONENTS Interpreter)
  set(_qucs_web_lic_extra "")
  if(EXISTS "${CMAKE_SOURCE_DIR}/ngspice-wasm/dist/ngspice.wasm")
    list(APPEND _qucs_web_lic_extra --extra-json "${CMAKE_SOURCE_DIR}/ngspice-wasm/third-party.json")
  endif()
  if(EXISTS "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/qucsator.wasm")
    list(APPEND _qucs_web_lic_extra --extra-json "${CMAKE_SOURCE_DIR}/qucsator-wasm/third-party.json")
  endif()
  if(EXISTS "${CMAKE_SOURCE_DIR}/xyce-wasm/dist/xyce.wasm")
    list(APPEND _qucs_web_lic_extra --extra-json "${CMAKE_SOURCE_DIR}/xyce-wasm/third-party.json")
  endif()
  if(EXISTS "${CMAKE_SOURCE_DIR}/octave-wasm/dist/octave-cli.wasm")
    list(APPEND _qucs_web_lic_extra --extra-json "${CMAKE_SOURCE_DIR}/octave-wasm/third-party.json")
  endif()
  execute_process(
    COMMAND "${Python3_EXECUTABLE}" "${CMAKE_SOURCE_DIR}/scripts/gen-third-party-licenses.py"
            --qt-sbom-dir "${QT6_INSTALL_PREFIX}/sbom" --licenses "${CMAKE_SOURCE_DIR}/LICENSES"
            --out "${out}/THIRD_PARTY_LICENSES.txt" --check ${_qucs_web_lic_extra}
    RESULT_VARIABLE _qucs_web_lic_rc)
  if(NOT _qucs_web_lic_rc EQUAL 0)
    message(FATAL_ERROR "THIRD_PARTY_LICENSES.txt: missing licence texts (see LICENSES/)")
  endif()
endfunction()
