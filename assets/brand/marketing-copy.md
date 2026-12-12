# Qucs-S Web — Marketing copy

Reference wording for posts, talks and listings. Channel-specific plans are in
[docs/DISSEMINATION.md](../../docs/DISSEMINATION.md).

## Tagline
Circuit simulation in the browser.

## Elevator pitch
Qucs-S Web is the open-source Qucs-S circuit simulator compiled to WebAssembly:
draw a circuit and simulate it with ngspice, Xyce or Qucsator-RF in a browser tab,
with nothing to install and nothing leaving your computer.

## 30-second pitch
Rather than building another circuit simulator, Qucs-S Web compiles the original
Qucs-S desktop application to WebAssembly, together with three simulators: ngspice,
Xyce and Qucsator-RF. The result is a set of static files: open a link and you
have the full Qucs-S editor, its examples, its tools and its diagrams, with every
simulation running on your own machine. Results are checked against desktop Qucs-S.

## Audience-specific messages

### Students and educators
The full Qucs-S simulator in any desktop browser: no installation, no admin
rights, no lab images to maintain, the same tool in class and at home. Over 170
example circuits ready to open and simulate.

### Radio amateurs and RF engineers
Qucsator-RF, filter and matching-circuit synthesis, S-parameter simulation and
Smith charts, in a browser tab.

### Engineers and researchers
The unmodified Qucs-S 26.1.1 GUI; ngspice, Xyce and Qucsator-RF results that
match desktop builds; designs that never leave the machine.

### Open-source developers
A large Qt Widgets application on the web: Qt for WebAssembly, Emscripten,
Asyncify for modal dialogs, a QProcess facade that routes simulator processes to
Web Workers, IndexedDB persistence, static hosting on GitHub Pages.

## Calls to action
- Try it: https://telmomm.github.io/qucs-s-web/
- Report a problem or share a circuit that does not work
- Use it in a course and tell us how it went (Discussions)
- Contribute: issues labelled `good first issue`

## Suggested hashtags
#QucsS #CircuitSimulation #Electronics #SPICE #WebAssembly #OpenSource #EDA #HamRadio #EngineeringEducation

## FAQ

**Is Qucs-S Web an official Qucs-S release?**
No. It is an independent project and is not affiliated with or endorsed by the
Qucs-S developers.

**Can I use it in my browser today?**
Yes, in Chrome, Edge and Firefox on a desktop or laptop. It is a beta: keep copies
of important work on your computer. Known limits are in
[docs/COMPATIBILITY.md](../../docs/COMPATIBILITY.md).

**Is it a new simulator?**
No. It is the original Qucs-S application, with the browser-specific layers it
needs.

**Does my circuit get uploaded anywhere?**
No. Simulation runs in your browser; projects are stored in your browser or in
files you choose. The public site counts visits anonymously, without cookies
([docs/PRIVACY.md](../../docs/PRIVACY.md)).

**How big is it?**
About 12 MB on the first visit. Each simulator downloads the first time you use
it (ngspice and Qucsator about 2 MB, Xyce about 7 MB, Octave about 24 MB), then
the browser caches it.

**Where can I follow progress?**
https://github.com/telmomm/qucs-s-web
