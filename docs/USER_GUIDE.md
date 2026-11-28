# Qucs-S Web user guide

Qucs-S Web is the original Qucs-S circuit simulator running in your browser.
Nothing is installed and nothing is sent to a server: the program, your files
and the simulations all stay in your browser on your computer.

> **Experimental.** This is an early development build. Keep copies of
> important projects on your computer (see *Back up and move your work*).

## Supported browsers
- Current Chromium-based browsers (Chrome, Edge, Brave…) and Firefox, on a desktop or laptop.
- Safari has not been validated yet. Small phone screens are not supported.
- The first visit downloads about 7 MB (compressed). Later visits use the browser cache.

## Where your files live
- Qucs-S works in a virtual home folder, `/home/web_user`. Projects go in
  `QucsWorkspace`, as on the desktop.
- That folder is saved automatically in your browser's storage (IndexedDB) and
  survives closing the tab or restarting the browser.
- It belongs to **this browser on this computer and this site address**. A
  private window, another browser, or clearing site data starts empty.
- Use **File > Open / Save / Save as** as usual. The dialogs show the virtual folder.

## Back up and move your work: the *Browser* menu
| Action | What it does |
|---|---|
| **Upload from computer...** | Copies a file from your computer into `QucsWorkspace`. A `.zip` is unpacked, so you can upload a whole project folder zipped. Unsafe entries in a zip are skipped |
| **Download file to computer...** | Pick any file of the virtual folder; your browser downloads it |
| **Download folder as .zip...** | Downloads a whole folder (for example a project `*_prj`) as a `.zip` |

Files are exactly the same as desktop Qucs-S files. You can move projects
between Qucs-S Web and desktop Qucs-S 26.1.x in both directions.

## Simulation
Simulation runs inside your browser with ngspice compiled to WebAssembly, using
your computer's CPU. Long runs can be stopped from the simulation window.
See [COMPATIBILITY.md](COMPATIBILITY.md) for the analyses and components
verified so far.

## Examples
**File > Examples** opens about a hundred ready-to-simulate schematics from
Qucs-S. Some are basic, like diodes, BJTs, filters and op-amps. Others show
oscillators, mixers, power supplies or ngspice features. To try one, open it
and choose *Simulation > Simulate*.
- The examples are copied into `QucsWorkspace/examples` in your browser
  storage. Your edits and simulation results are kept there.
- To get an original example back, delete the file and reload the page.
- Examples that need parts not yet available in the browser (digital logic
  and other XSPICE models, Verilog-A) are not included. See
  [EXAMPLES.md](EXAMPLES.md).

## Not available in the browser
- Printing (use *File > Export as image* and print the file).
- External programs: Octave, Xyce, SpiceOpus, Qucsator-RF, and the companion
  tools (filter synthesis, transmission-line calculator, attenuator…).
- OSDI / Verilog-A compiled models.

## Known issues
See [COMPATIBILITY.md](COMPATIBILITY.md) and the issue tracker. In
particular, under automated Firefox testing typed characters could appear
twice in Qt text fields (FEASIBILITY_REPORT E15). Please report it if you see this.

Qucs-S Web is an independent project, not affiliated with or endorsed by the
Qucs-S developers. Licences: the links in the app footer.
