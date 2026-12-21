# User manual

This manual is about **what is different when Qucs-S runs in a browser**.
Drawing schematics, the components and the simulations themselves work as
in desktop Qucs-S, which has its own documentation:
[Qucs-S help](https://qucs-s-help.readthedocs.io/).

In the app, *Help > Qucs-S Web Manual* opens this manual. If you already
know Qucs-S, the four things worth reading first are:

1. **[Your files](files.md).** They are kept in the browser's storage, not in
   a temporary folder, and you can bring them in from and out to your
   computer.
2. **[Keyboard shortcuts](shortcuts.md).** The browser keeps a few shortcuts
   for itself, Ctrl+W among them. Qucs-S also answers to them with Alt added.
3. **[Simulators](simulation.md).** ngspice, Qucsator-RF and Xyce run in the
   browser. Choose the simulator *before* opening a schematic made for it.
4. **[Limits](limitations.md).** What is not available in the browser.

:::{note}
Qucs-S Web is **beta** software and an independent project, not affiliated
with or endorsed by the Qucs-S developers. Keep copies of important work on
your computer (see [Back up your work](files.md#back-up-your-work)).
:::

```{toctree}
:maxdepth: 2

getting-started
files
simulation
examples
links
tools
octave
shortcuts
limitations
troubleshooting
../PRIVACY
whats-new
```
