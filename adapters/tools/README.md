# Tools menu programs in the browser

On the desktop, Qucs-S starts its companion programs (filter synthesis, line
calculator, ...) as separate processes from the *Tools* menu
(`QucsApp::launchTool()`). A browser has no processes, so Qucs-S Web builds
them into the main WebAssembly binary and opens their main window in-process.

| Tools menu entry | Program (`QucsSettings.BinDir`) | Sources | Start function |
|---|---|---|---|
| Filter synthesis | `qucs-sfilter` | `upstream/qucs_s/qucs-filter` | `start/filter.cpp` |
| Active filter synthesis | `qucs-sactivefilter` | `qucs-activefilter` | `start/activefilter.cpp` |
| Line calculation | `qucs-strans` | `qucs-transcalc` | `start/transcalc.cpp` |
| Attenuator synthesis | `qucs-sattenuator` | `qucs-attenuator` | `start/attenuator.cpp` |
| Power combining | `qucs-spowercombining` | `qucs-powercombining` | `start/powercombining.cpp` |
| S-parameter Viewer & RF Circuit Synthesis | `qucs-sspar-viewer` | `qucs-s-spar-viewer` (submodule) | `start/sparviewer.cpp` |
| Receiver calculator | `rxcalc` | `rxcalc` (submodule) | `start/rxcalc.cpp` |

Text Editor, Matching Circuit and *Compact modelling > Build Verilog-A module*
are already in-process in upstream. *Data files converter* runs
`qucsconv_rf` from qucsator-wasm through the simulation launcher
(`adapters/simulation/`). *RF Layout* (separate Qucs-RFLayout program) is
disabled with an explanation (`adapters/browser/qucsweb_unavailable.cpp`).

How it works, without patching upstream:

- Each tool is an OBJECT library of its upstream sources (`CMakeLists.txt`),
  main.cpp included with `main` renamed: its settings functions and globals are
  reused, its `main()` is never called. `start/<tool>.cpp` does what `main()`
  did, minus `QApplication`, translators and the event loop, and shows the
  window with `showNormal()` (on WebAssembly `show()` maximizes top-level
  windows, which would cover Qucs-S with no way to close the tool).
- `prefix/<tool>.h` is force-included into the tool's sources. It includes
  every Qt and standard header first (`prefix/common.h`), then renames the
  tool's identifiers that clash with Qucs-S or another tool (`Filter`,
  `HelpDialog`, `QucsSettings`, ...). Because Qt is already included, the
  macros never touch Qt declarations. It also redirects `qApp` to a per-tool
  proxy (quitting a tool closes the tool, not Qucs-S; a tool's style sheet
  styles only its windows) and `exit()` (internal-error paths would otherwise
  end the whole page).
- `qucsweb_tools_launcher.cpp` registers a process launcher: `start()` of one
  of the programs above opens the tool, and the "process" finishes when its
  window is closed. Empty stand-ins are created in `QucsSettings.BinDir`
  because `launchTool()` checks that the executable exists.

After a Qucs-S bump or a change in the tool list:

```bash
python3 adapters/tools/gen-prefixes.py          # after editing RENAMES
python3 adapters/tools/check-clashes.py build/wasm
```

`check-clashes.py` lists symbols defined by more than one of Qucs-S, the
adapters and the tools (strong duplicates break the link; weak ones, such as
inline functions of same-named classes, would silently call the wrong code).
Add each reported identifier to `RENAMES` in `gen-prefixes.py`.
