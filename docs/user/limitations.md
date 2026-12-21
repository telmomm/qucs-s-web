# Limits

What desktop Qucs-S does that Qucs-S Web cannot, or not yet.

## Not available in the browser

| Feature | Why | Instead |
|---|---|---|
| Printing | Qt for WebAssembly cannot print | *File > Export as image*, then print the image |
| Real folders on your disk (`$HOME/QucsWorkspace`) | A web page cannot mount a folder | *File > Open*, *File > Save to computer* and the *Browser* menu ([Your files](files.md)) |
| Verilog-A models compiled with OpenVAF (OSDI), Verilog-A modules and plugins loaded at run time | They are native libraries loaded while running | Behavioural models and subcircuits |
| Parallel Xyce (MPI) | A single processor core per simulation | The serial Xyce runs instead |
| SpiceOpus, ASCO optimisation | External desktop programs | |
| *Tools > RF Layout* | A separate desktop program (Qucs-RFLayout) | Desktop Qucs-S |
| Plots, `fft` and packages in the Octave window | Not built for the browser | Qucs-S diagrams ([Octave window](octave.md)) |
| Some browser shortcuts (Ctrl+W, Ctrl+N, ...) | The browser keeps them | The Alt versions, or full screen in Chrome and Edge ([Keyboard shortcuts](shortcuts.md)) |

## Differences to keep in mind

- **One simulation at a time per simulator, on one processor core.** Large
  circuits run slower than a native desktop simulator. See
  [How big a simulation can be](simulation.md#how-big-a-simulation-can-be).
- **Firefox and Safari** cannot write back to files on your computer: *Save*
  updates browser storage only, and *Save to computer* downloads a copy.
- **Safari** has not been validated yet, and phones are not supported.

The detailed status of every feature, with the test that checks it, is in
the [compatibility matrix](../COMPATIBILITY.md).
