# SPDX-License-Identifier: GPL-3.0-or-later
# Demo examples for File > Examples (docs/EXAMPLES.md).
#
# Copies the upstream ngspice examples that run in the browser into
# <build>/web-examples at configure time. The build preloads that folder at
# /share/qucs-s/examples-dist, and the start-up hook copies it into the user's
# QucsWorkspace/examples (adapters/browser/qucsweb_startup.cpp).
#
# Left out (each was netlisted with Qucs-S 26.1.1 and run with ngspice-wasm;
# see docs/EXAMPLES.md for the screening and how to repeat it):
#  - examples/qucsator and examples/xyce are included when the build ships
#    qucsator-wasm and xyce-wasm, minus the few that cannot run;
#  - examples/Postprocessing, examples/external_interface, examples/symbols:
#    need external tools or are not simulations;
#  - ngspice/XSPICE_CM: a user C code model (Qucs-S 26.1.1 no longer builds
#    them; the test schematic gives an empty netlist on the desktop too);
#  - ngspice/OpenVAF: Verilog-A (OSDI) models cannot be loaded in a browser;
#  - examples that also fail with desktop ngspice (empty or invalid netlist),
#    and one that ngspice 47 rejects (Distortion.sch).

set(_qucs_web_examples_src "${CMAKE_SOURCE_DIR}/upstream/qucs_s/examples")
set(QUCS_WEB_EXAMPLES_DIR "${CMAKE_BINARY_DIR}/web-examples")

set(_qucs_web_examples_exclude
  # User C code model (XSPICE CMbuilder; not built by Qucs-S 26.1.1).
  "^ngspice/XSPICE_CM/"
  # Verilog-A through OpenVAF/OSDI.
  "^ngspice/OpenVAF/"
  # Fail with desktop ngspice as well.
  "^ngspice/Devices/MESFETs/test[A-Z]+MESFETCL1\\.sch$"
  "^ngspice/Devices/MESFETs/testDCIdsVgs\\.sch$"
  "^ngspice/Devices/XTAL/XTAL\\.sch$"
  "^ngspice/Devices/single_phase_transformer\\.sch$"
  "^ngspice/Miscellaneous/time_resistor\\.sch$"
  # ngspice 47 reads the vector name "h2.out" in its .control block as
  # plot "h2" (ngspice 44 accepted it).
  "^ngspice/RF/Amplifiers/Distortion simulations/Distortion\\.sch$"
  # Qucsator examples (screened with qucsator-wasm, `--qucsator`).
  # Old diode property layout: Qucsator's checker rejects the netlist.
  "^qucsator/General Electronics/Waveform generation/sawtooth-discreet\\.sch$"
  # Needs ASCO optimisation (an external program), which the browser lacks.
  "^qucsator/RF/Filters/filter_optimization\\.sch$"
  # Native Qucsator-RF also fails after about 6 minutes ("Jacobian singular").
  "^qucsator/RF/Amplifiers/Distortion Simulation/Amp_Two_Tone\\.sch$"
  # Xyce examples (screened with xyce-wasm, `--xyce`).
  # Include XyceDigital.lib from a Windows path ("C:/QUCS-S 24.3.0/...").
  "^xyce/XyceDigital/"
  # Includes libraries from another user's home (/users/russo/.qucs/user_lib).
  "^xyce/Xyce_Examples/09-Lorenz/"
)
if(NOT EXISTS "${CMAKE_SOURCE_DIR}/qucsator-wasm/dist/qucsator.wasm")
  list(APPEND _qucs_web_examples_exclude "^qucsator/")
endif()
if(NOT EXISTS "${CMAKE_SOURCE_DIR}/xyce-wasm/dist/xyce.wasm")
  list(APPEND _qucs_web_examples_exclude "^xyce/")
endif()

# Relative paths of the curated files (list(FILTER) on relative paths: the
# REGEX option of file(COPY) does not match directory parts reliably).
file(GLOB_RECURSE _qucs_web_examples RELATIVE "${_qucs_web_examples_src}"
     "${_qucs_web_examples_src}/ngspice/*" "${_qucs_web_examples_src}/templates_ngspice/*"
     "${_qucs_web_examples_src}/qucsator/*" "${_qucs_web_examples_src}/xyce/*")
foreach(re IN LISTS _qucs_web_examples_exclude)
  list(FILTER _qucs_web_examples EXCLUDE REGEX "${re}")
endforeach()
file(REMOVE_RECURSE "${QUCS_WEB_EXAMPLES_DIR}")
# QUCS_WEB_EXAMPLES_FILES: the copies, as link dependencies of the target (the
# preloaded .data is only repackaged when the link step runs).
set(QUCS_WEB_EXAMPLES_FILES)
foreach(f IN LISTS _qucs_web_examples)
  configure_file("${_qucs_web_examples_src}/${f}" "${QUCS_WEB_EXAMPLES_DIR}/${f}" COPYONLY)
  list(APPEND QUCS_WEB_EXAMPLES_FILES "${QUCS_WEB_EXAMPLES_DIR}/${f}")
endforeach()
# A changed list (an example left out or added back) also needs a new link.
list(JOIN _qucs_web_examples "\n" _qucs_web_examples_list)
file(WRITE "${CMAKE_BINARY_DIR}/web-examples.list.new" "${_qucs_web_examples_list}\n")
configure_file("${CMAKE_BINARY_DIR}/web-examples.list.new" "${CMAKE_BINARY_DIR}/web-examples.list" COPYONLY)
list(APPEND QUCS_WEB_EXAMPLES_FILES "${CMAKE_BINARY_DIR}/web-examples.list")
# Re-run the copy when the curated list changes.
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_CURRENT_LIST_FILE}")
