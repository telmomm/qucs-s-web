# Octave window

*View > Octave Window* opens the Octave dock at the bottom of the window and
starts GNU Octave 10.3.0 inside the page. The first time, the browser
downloads about 24 MB and starting takes 10 to 40 seconds; later starts use
the browser cache.

Type a command in the line at the bottom of the dock and press Enter.
Page Up and Page Down recall previous commands.

## Working with simulation results

Octave starts in your work directory and sees the files in browser storage,
so after a simulation you can read its dataset:

```octave
d = loadQucsDataSet('myschematic.dat');
v = getQucsVariable(d, 'out.v');
```

The Qucs-S dataset scripts (`loadQucsDataSet`, `getQucsVariable`,
`showQucsDataSet`, ...) are on Octave's path. Files Octave writes in
`QucsWorkspace` appear in Qucs-S's file views.

## Not available

- **Plots:** `plot` reports that no graphics toolkit is available. Use Qucs-S
  diagrams instead.
- `fft` (Octave is built without FFTW).
- Octave Forge packages (`pkg`).
- Running other programs (`system`).

`exit` ends the Octave session; open the window again to start a new one.
