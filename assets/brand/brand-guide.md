# Qucs-S Web — Brand & marketing guide

## 1. Brand foundation

**Name:** Qucs-S Web  
**Descriptor:** Circuit simulation in the browser  
**Short description:** An open-source effort to bring the Qucs-S desktop interface to the web through WebAssembly, browser adapters and a simulation service architecture.

**Positioning:** Qucs-S Web is a web-oriented adaptation of the original Qucs-S application—not a new circuit simulator designed from scratch. Its goal is to preserve the familiarity of Qucs-S while making browser-based access possible.

**Brand promise:** The familiar Qucs-S workflow, moving towards the browser.

**Current-stage wording:** The repository is at the feasibility stage. The first milestone is a reproducible proof that the upstream Qucs-S GUI starts in WebAssembly. Do not describe the application as usable, production-ready, fully browser-compatible or available to end users yet.

## 2. Audience

- Electronics students and educators interested in browser-accessible circuit simulation.
- Researchers and engineers who use or evaluate Qucs-S.
- Open-source contributors working on Qt for WebAssembly, Emscripten, ngspice and browser-based engineering tools.
- Institutions exploring scalable, centrally managed access to engineering software.

## 3. Messaging hierarchy

**Primary headline:** Circuit simulation in the browser.  
**Supporting line:** Bringing the Qucs-S experience to the web with WebAssembly.  
**Technical explanation:** A web adaptation built around the upstream Qucs-S GUI, browser-specific filesystem and simulation adapters, remote simulation APIs, and an optional in-browser ngspice/WASM path.

### Approved message pillars
1. **Continuity:** Built around the original Qucs-S application and workflow.
2. **Web delivery:** Exploring browser execution through Qt for WebAssembly and Emscripten.
3. **Open development:** Reproducible builds, documented decisions and transparent progress.
4. **Flexible architecture:** Designed to investigate both remote simulation and optional local WASM simulation.

### Avoid
- “The official web version of Qucs-S.”
- “Endorsed by the Qucs-S developers.”
- Claims of complete feature parity, multi-user production readiness, zero-latency simulation, cloud availability or current browser support.
- Screenshots or mockups presented as real running software unless they are actual captures.

## 4. Visual identity

### Core palette
| Token | Hex | Use |
|---|---|---|
| QSW Orange | `#FF7900` | Primary accent, icon background, calls to action |
| Charcoal | `#252B31` | Wordmark, headings, primary text |
| Warm White | `#F7F4EF` | Main light background |
| Mid Grey | `#62686D` | Secondary text |
| Light Grey | `#D8D6D2` | Dividers, circuit traces |

### Typography
- **Primary:** Montserrat (Bold/ExtraBold for headings; Regular/Medium for body).
- **Fallback:** Arial, sans-serif.
- Keep the wordmark bold and compact. Use sentence case for product copy.

### Graphic language
- Rounded-square orange symbol.
- White browser-window and simplified circuit motif.
- Fine circuit traces as secondary decoration, never as visual clutter.
- Flat fills, high contrast, no glow, bevels or heavy gradients.

### Logo use
- Prefer the horizontal lockup on light backgrounds.
- Use the square icon for favicon, app icon and compact avatars.
- Keep clear space around the logo equal to the height of the icon's top browser bar.
- Do not stretch, rotate, recolour or add effects to the logo.
- On dark backgrounds, use a reversed wordmark variant; do not place the charcoal wordmark on dark charcoal.

## 5. Product description

### One-liner
Qucs-S Web is an open-source project exploring how to run the Qucs-S circuit simulator in a web browser using WebAssembly.

### Short description
Qucs-S Web adapts the original Qucs-S application for browser delivery. The project combines a reproducible WebAssembly build with browser-specific project and filesystem adapters, a decoupled simulation interface, remote simulation through an HTTP API, and an optional ngspice WebAssembly path.

### Long description
Qucs-S Web investigates a practical route to browser-based circuit simulation without rebuilding the Qucs-S application from scratch. It keeps upstream Qucs-S as the foundation and adds the components required by the browser: a reproducible Qt for WebAssembly/Emscripten build, browser-side project persistence, a simulation adapter, and an architecture that can support remote simulation as well as optional in-browser ngspice execution. The project is currently in its feasibility phase; progress and limitations are tracked publicly in the repository.

## 6. Website / landing-page copy

**Hero title:** Circuit simulation in the browser.  
**Hero subtitle:** Bringing the Qucs-S desktop experience to the web with WebAssembly—through an open, reproducible development effort.  
**Primary CTA:** Explore the project  
**Secondary CTA:** Follow development

**Section: Not another simulator**  
Qucs-S Web builds on the original Qucs-S application. Rather than creating a new schematic editor and simulation environment, the project focuses on the browser-specific layers needed to bring the existing application to the web.

**Section: Built for the browser**  
The architecture explores Qt for WebAssembly and Emscripten, browser project persistence, a decoupled simulation interface, remote simulation services and an optional ngspice/WASM route.

**Section: Open development**  
The build process, technical decisions, compatibility work and milestones are documented in the public repository. Contributions and technical feedback are welcome.

**Status notice:** Early feasibility work — the browser build is not yet available for general use.

## 7. GitHub repository copy

**About (short):** WebAssembly-based adaptation of Qucs-S for browser-based circuit simulation.

**Topics:** `qucs-s`, `circuit-simulation`, `electronics`, `webassembly`, `emscripten`, `qt-for-webassembly`, `ngspice`, `open-source`

**Suggested repository social description:** Exploring browser-based Qucs-S through Qt for WebAssembly, Emscripten and a modular simulation architecture.

## 8. Launch and announcement copy

### Short social post
Qucs-S Web is an open-source effort to bring the Qucs-S circuit simulation experience to the browser.

Instead of building another simulator, the project starts from upstream Qucs-S and investigates the browser-specific layers needed for WebAssembly delivery, project persistence and flexible simulation execution.

The project is in its feasibility phase. Follow the work, review the architecture and contribute:
https://github.com/telmomm/qucs-s-web

### LinkedIn / longer announcement
What would it take to bring Qucs-S to the browser without rewriting the application?

That is the question behind **Qucs-S Web**, an open-source development project exploring a WebAssembly-based adaptation of the original Qucs-S GUI.

The approach is deliberately incremental: preserve upstream Qucs-S, establish a reproducible Qt for WebAssembly build, add browser-specific filesystem and project-persistence adapters, and decouple simulation from local process execution. The architecture also explores remote simulation through an HTTP API and an optional ngspice/WebAssembly path.

The project is currently at the feasibility stage; the first milestone is to demonstrate that the original GUI can start in WebAssembly. The work is public, including the roadmap, technical decisions and compatibility analysis.

Explore the repository: https://github.com/telmomm/qucs-s-web

### Release-note template
**Qucs-S Web — Development update [version/date]**

- **Milestone:** [what was achieved]
- **Build:** [toolchain and reproducibility status]
- **Browser:** [tested browsers and limitations]
- **Simulation:** [available path and limitations]
- **Known issues:** [list]
- **Next:** [next milestone]

## 9. Content plan

1. **Project introduction:** Why adapt Qucs-S rather than write a new simulator?
2. **Architecture note:** Qt for WebAssembly, Emscripten and the upstream-preservation strategy.
3. **Build reproducibility:** Toolchain pins, Docker build and CI.
4. **Browser filesystem:** Project persistence and compatibility constraints.
5. **Simulation architecture:** Remote API versus optional ngspice/WASM.
6. **Milestone demonstration:** Only publish real captures and clearly label experimental status.

## 10. Legal and attribution note

Qucs-S Web is an independent project and is not affiliated with or endorsed by the Qucs-S developers. The repository currently identifies GPL-3.0-or-later as its project licence and documents upstream and third-party notices. Preserve all upstream attribution, licence notices and third-party acknowledgements. The Qucs-S name is used to identify the upstream software on which this adaptation is based; do not imply official status.

Before public deployment, review the upstream project's trademark/name-use guidance and ensure that the visual identity cannot be mistaken for an official Qucs-S release.

## 11. Asset inventory

- `logos/qucs-s-web-horizontal.svg` — horizontal logo lockup.
- `logos/qucs-s-web-icon.svg` — square icon.
- `logos/favicon.svg` — SVG favicon.
- `social/github-social-preview.svg` — 1280×640 GitHub social preview.
- `brand/brand-guide.md` — this guide.
- `brand/marketing-copy.md` — copy blocks for web, GitHub and social channels.

## 12. Recommended next assets

Create raster exports (PNG, 1×/2×), dark-background logo lockup, monochrome logo, transparent icon PNG, README header PNG, and platform-specific social crops from the SVG masters. Replace all illustrative browser mockups with genuine screenshots once the first browser milestone is achieved.
