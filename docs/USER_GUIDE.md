# Qucs-S Web user guide

Qucs-S Web is the original Qucs-S circuit simulator running in your browser.
Nothing is installed and nothing is sent to a server: the program, your files
and the simulations all stay in your browser on your computer.

> **Beta.** Keep copies of important projects on your computer (see *Back up and move your work*).

## Supported browsers
- Current Chromium-based browsers (Chrome, Edge, Brave…) and Firefox, on a desktop or laptop.
- Safari has not been validated yet. Small phone screens are not supported.
- The first visit downloads about 12 MB (compressed). The simulators download
  on first use (ngspice about 1.8 MB, Qucsator about 0.5 MB, Xyce about
  6.7 MB) and GNU Octave only when you open its window (about 24 MB). Later visits use the browser cache.

## Where your files live
- Qucs-S works in a virtual home folder, `/home/web_user`. Projects go in
  `QucsWorkspace`, as on the desktop.
- That folder is saved automatically in your browser's storage (IndexedDB) and
  survives closing the tab or restarting the browser.
- It belongs to **this browser on this computer and this site address**. A
  private window, another browser, or clearing site data starts empty.
- At start-up Qucs-S Web asks the browser for **persistent storage**, so that
  your projects are not deleted when the disk runs low. The *Browser* menu
  shows the answer ("Browser storage: persistent", or "may be cleared when
  disk space is low"). Firefox may ask you to allow it; Chrome and Edge
  decide on their own (for example, they grant it to bookmarked or installed
  sites). Either way, keep copies of important work with *File > Save to
  computer*.
- If you close or reload the tab while a document has **unsaved changes**,
  the browser asks for confirmation first. Edits only reach browser storage
  when you save.

## Open and save your own files: the *File* menu
Qucs-S and the simulator work on the copy in browser storage (`QucsWorkspace`).
The *File* menu connects that copy with the files on your computer:

| Action | What it does |
|---|---|
| **Open...** (Ctrl+O) | Opens files from your computer. They are copied into `QucsWorkspace` and opened. You can pick several files at once (a schematic with its subcircuits, symbols or `.lib` files), or a project `.zip`, which is unpacked |
| **Open from browser storage...** | The usual Qucs-S Open dialog, on the virtual folder (it starts in `QucsWorkspace`) |
| **Save** (Ctrl+S) / **Save All** | Saves into browser storage. In Chrome and Edge, a file opened from your computer is **also written back to that file** (the browser asks for permission the first time) |
| **Save as...** | Saves under a new name in browser storage |

Saving a document that has no name yet (*Save*, *Save as*, closing it,
simulating it) only asks for its **name**: there is no folder to choose. It
is saved in the open project, or in `QucsWorkspace`.
| **Save to computer...** | Saves the current document and puts a copy on your computer: a save dialog in Chrome and Edge (that file is then kept up to date by Save), a download in Firefox and Safari |

Firefox and Safari cannot write to files on your computer: there, **Save**
only updates browser storage, so use **Save to computer...** to take your work
out of the tool. If browser storage already holds a different version of a
file you open, Qucs-S Web asks whether to replace it.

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

### Qucsator-RF
Qucsator-RF, Qucs-S's RF and microwave simulator, also runs in the browser
(compiled to WebAssembly, about 0.5 MB more to download on first use). Choose
**Qucsator** in the simulator selector of the toolbar **before opening** a
Qucsator schematic (as on the desktop, components that only Qucsator has,
such as harmonic balance, are not loaded while Ngspice is selected): S-parameters, AC, DC, transient,
harmonic balance and noise work as on the desktop. Verilog-A modules loaded at
run time, digital simulation and ASCO optimisation are not available.

### Xyce
Xyce, Sandia's SPICE-compatible simulator, runs in the browser as well
(serial version, about 6.7 MB more to download the first time a Xyce
simulation starts). Choose **Xyce** in the simulator selector **before
opening** a Xyce schematic. DC and parameter sweeps, AC, transient, noise,
S-parameters, harmonic balance, DC and transient sensitivity and Xyce
scripts work as on the desktop. Not available: parallel Xyce (MPI; the
serial engine runs instead) and Verilog-A plugins. Large circuits run slower than a native Xyce (one thread).

## Examples
**File > Examples** opens about 220 ready-to-simulate schematics from
Qucs-S. Some are basic, like diodes, BJTs, filters and op-amps. Others show
oscillators, mixers, power supplies or ngspice features. To try one, open it
and choose *Simulation > Simulate*. The examples in the `qucsator` folder
(RF filters, amplifiers, oscillators, mixers...) need **Qucsator**, and those
in the `xyce` folder need **Xyce**: select it in the simulator selector before
opening them.
- The examples are copied into `QucsWorkspace/examples` in your browser
  storage. Your edits and simulation results are kept there.
- To get an original example back, delete the file and reload the page.
- Examples that need parts not available in the browser (Verilog-A models,
  external programs) are not included. See
  [EXAMPLES.md](EXAMPLES.md).

## Open a circuit from a link
A link can open a circuit as soon as the page loads, which is handy in course
material, books, forums and issue reports:

| Link | Opens |
|---|---|
| `https://telmomm.github.io/qucs-s-web/qucs-s.html?example=templates_ngspice/AC_Passive_analysis.sch` | A bundled example (its path inside *File > Examples*) |
| `https://telmomm.github.io/qucs-s-web/qucs-s.html?open=https://github.com/<user>/<repo>/blob/main/lab1/filter.sch` | A `.sch`, `.dpl` or project `.zip` published on the web |
| add `&sim=ngspice`, `&sim=qucsator` or `&sim=xyce` | Selects that simulator first |

- Examples in the `qucsator/` and `xyce/` folders select their simulator on
  their own. Write spaces in paths as `%20`.
- `open=` needs an `https://` address on a server that lets other sites read
  the file (CORS). Files on GitHub work: a normal `github.com/.../blob/...`
  link is turned into the raw file, and `raw.githubusercontent.com` and gist
  raw links work as they are. A `.zip` is extracted as with *File > Open*.
  Files up to 10 MB.
- Publish a schematic under the name it was saved with: its diagrams refer
  to a dataset of the same name, and Qucs-S offers to fix the names when they
  do not match. A project `.zip` keeps everything together.
- The file is copied into browser storage (`QucsWorkspace`) and opened; if a
  different file with the same name is already there, you are asked whether to
  replace it. Nothing is sent anywhere: the browser only downloads the file.
- After opening, the address bar goes back to plain `qucs-s.html`, so a
  reload does not open the circuit again.

## Tools menu
The Qucs-S companion programs run inside the page, each in its own window:
filter synthesis, active filter synthesis, line calculation, matching
circuit, attenuator synthesis, power combining, the S-parameter viewer and
RxCalc, plus the text editor and *Compact modelling > Build Verilog-A
module*. Tool windows stay above the schematic, so
clicking the schematic does not hide them; choosing a tool that is already
open brings its window to the front. Close a tool's window to end it.
Results that a tool puts on the clipboard (for example a synthesized filter)
paste into a schematic with *Edit > Paste* or Ctrl+V, as on the desktop.

The *Data files converter* (Qucsator-RF's `qucsconv_rf`, compiled to
WebAssembly) converts files in browser storage, for example a Touchstone or
CSV file into a Qucs dataset: copy the file in first (*File > Open* or
*Browser > Upload*). *RF Layout* (a separate desktop program) is shown
disabled.

## Octave window
*View > Octave Window* opens the Octave dock at the bottom of the window and
starts GNU Octave 10.3.0 inside the page. The first time, the browser
downloads about 24 MB, and starting takes 10 to 40 seconds; later starts use
the browser cache. Type a command in the line at the bottom of the dock and
press Enter (Page Up/Page Down recall previous commands).

- Octave starts in your work directory and sees the files in browser
  storage (`QucsWorkspace`), so after a simulation you can, for example, run
  `d = loadQucsDataSet('myschematic.dat'); v = getQucsVariable(d, 'out.v')`.
  The Qucs-S dataset scripts (`loadQucsDataSet`, `getQucsVariable`,
  `showQucsDataSet`, ...) are on Octave's path.
- Files Octave writes in `QucsWorkspace` appear in Qucs-S's file views.
- Not available: plots (`plot` reports that no graphics toolkit is
  available), `fft` (built without FFTW), Octave Forge packages (`pkg`) and
  running other programs (`system`).
- `exit` ends the session; open the window again to start a new one.

## Keyboard shortcuts
Qucs-S's shortcuts work as on the desktop, including Ctrl+C, Ctrl+X and
Ctrl+V (Cmd on macOS), except those the browser keeps for itself: a web page
never receives Ctrl+W (close tab), Ctrl+N (new window), Ctrl+PgUp/PgDn
(switch tabs) and a few others. Those Qucs-S commands also answer to the same
shortcut **with Alt added**, shown in the menus:

| Command | Desktop | In the browser |
|---|---|---|
| Insert > Wire | Ctrl+W | **Ctrl+Alt+W** |
| File > New | Ctrl+N | Ctrl+Alt+N |
| Previous / next document | Ctrl+PgUp / Ctrl+PgDn | Ctrl+Alt+PgUp / Ctrl+Alt+PgDn |
| Close all documents | Ctrl+Shift+Q | Ctrl+Alt+Shift+Q |
| Project > New / Close | Ctrl+Shift+N / Ctrl+Shift+W | Ctrl+Alt+Shift+N / Ctrl+Alt+Shift+W |

On macOS, Ctrl is Cmd and Alt is Option (Cmd+Option+W for a wire).

To use the desktop shortcuts themselves, choose *View > Full Screen with
Desktop Shortcuts* (F11) in Chrome or Edge: in full screen the browser lets
Qucs-S have Ctrl+W, Ctrl+N and the others. Hold Esc to leave full screen.
Firefox and Safari keep those shortcuts even in full screen.

## Not available in the browser
- Printing (use *File > Export as image* and print the file).
- External programs: SpiceOpus, parallel Xyce (MPI) and Qucs-RFLayout
  (*Tools > RF Layout*).
- OSDI / Verilog-A compiled models.

## Known issues
See [COMPATIBILITY.md](COMPATIBILITY.md) and the issue tracker.

Qucs-S Web is an independent project, not affiliated with or endorsed by the
Qucs-S developers. Licences: the links in the app footer.
