# Qucs-S Web — Marketing copy

## Tagline
Circuit simulation in the browser.

## Elevator pitch
Qucs-S Web is an open-source effort to adapt the original Qucs-S circuit simulator for browser delivery using WebAssembly.

## 30-second pitch
Rather than building another circuit simulator, Qucs-S Web starts from upstream Qucs-S and develops the browser-specific layers needed to bring its GUI to the web: a reproducible WebAssembly build, browser project persistence and a modular simulation architecture supporting remote execution and an optional ngspice/WASM path.

## Audience-specific messages

### Students and educators
Explore the direction of browser-accessible circuit simulation, with the aim of reducing installation barriers in teaching environments. (Future goal; not yet available for classroom use.)

### Engineers and researchers
A technically transparent effort to preserve the Qucs-S foundation while investigating browser execution and scalable simulation architectures.

### Open-source developers
A reproducible, documented engineering project involving Qt for WebAssembly, Emscripten, browser filesystem integration and simulation adapters.

## Calls to action
- Explore the source code
- Read the roadmap
- Review the architecture
- Follow development
- Contribute to the project

## Suggested hashtags
#QucsS #CircuitSimulation #Electronics #WebAssembly #OpenSource #Emscripten #Ngspice

## FAQ

**Is Qucs-S Web an official Qucs-S release?**  
No. It is an independent project and is not affiliated with or endorsed by the Qucs-S developers.

**Can I use it in my browser today?**  
Not yet. The repository is in the feasibility phase; the first milestone is a reproducible WebAssembly build that starts the original GUI.

**Is it a new simulator?**  
No. The project aims to adapt the original Qucs-S application and add the browser-specific components it needs.

**Will simulation run in the browser or on a server?**  
The architecture explores remote simulation through an HTTP API as the primary mode for multi-user deployments, with optional in-browser ngspice compiled to WebAssembly.

**Where can I follow progress?**  
https://github.com/telmomm/qucs-s-web
