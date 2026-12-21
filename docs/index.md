# Qucs-S Web

Qucs-S Web is the original [Qucs-S](https://ra3xdh.github.io/) circuit
simulator running in your browser. Nothing is installed and nothing is sent
to a server: the program, your files and the simulations stay in your
browser, on your computer.

**[Open Qucs-S Web](https://telmomm.github.io/qucs-s-web/qucs-s.html)** ·
[Project page](https://telmomm.github.io/qucs-s-web/) ·
[Source code](https://github.com/telmomm/qucs-s-web)

## Where to start

**Using the app.** The [user manual](user/index.md) covers what is different
in the browser: where your files are kept, the simulators, keyboard
shortcuts, opening circuits from a link and the current limits. How to draw
and simulate circuits is the same as in desktop Qucs-S: see the
[Qucs-S documentation](https://qucs-s-help.readthedocs.io/).

**Contributing or building it.** The [developer guide](developer/index.md)
explains how the original Qucs-S is compiled to WebAssembly, the adapters
that connect it to the browser, the simulation engines and the tests.

**How the project is run.** The [project records](project/index.md) hold the
roadmap, the change log, the decisions taken and the original project plan.

```{toctree}
:hidden:
:caption: User manual
:maxdepth: 2

user/index
```

```{toctree}
:hidden:
:caption: Developer guide
:maxdepth: 2

developer/index
```

```{toctree}
:hidden:
:caption: Project records
:maxdepth: 2

project/index
```
