# Dissemination plan

How Qucs-S Web gets to the people who can use it and improve it, and how we
tell whether that is working.

- **Owner:** telmomm
- **Started:** 2026-12-12
- **Review:** first Monday of each month (see [Review](#review))

## Goals

1. **Use:** people simulate circuits with it, in particular in teaching
   (students with no admin rights, Chromebooks, lab PCs) and in RF and
   amateur radio, where Qucs-S is already known.
2. **Contribution:** outside people report problems, send fixes, and help
   keep up with upstream Qucs-S releases.
3. **Recognition:** the work can be cited (DOI, paper) and the Qucs-S
   project knows about it and, ideally, links to it.

## Audiences and message

| Audience | Why they care | One-line message |
|---|---|---|
| Electronics teachers and students | Nothing to install, works on any computer, free | "The full Qucs-S simulator in the browser: open a link and simulate." |
| Radio amateurs and RF hobbyists | Qucs-S/Qucsator S-parameters and filter tools without installing | "Qucsator-RF, filter synthesis and the S-parameter viewer, in a browser tab." |
| Qucs-S users and maintainers | Reach, a demo link for their docs | "The unmodified Qucs-S GUI compiled to WebAssembly; patches offered upstream." |
| Open-source EDA community | A full desktop EDA tool and three simulators running locally in WASM | "ngspice, Qucsator-RF and Xyce compiled to WebAssembly, no server." |
| WebAssembly and Qt developers | A large real Qt Widgets app on the web | "A 26-year-old Qt desktop app on GitHub Pages, with Asyncify and a QProcess facade." |

Always say clearly that it is **independent and not affiliated** with the
Qucs-S developers, and that all computation stays on the user's machine.

## Phase 0: ready to be visited (before any announcement)

The first visit from a channel is the only one: fix these first.

- [ ] README and landing page: replace "not yet available for general use"
      with an honest status ("beta: works in Chrome, Edge and Firefox; known
      limits in COMPATIBILITY.md").
- [ ] **Tell the Qucs-S maintainers first** (DECISIONS Q13): an issue or
      discussion in `ra3xdh/qucs_s` with the link, what works, and the two
      patches in `patches/` offered upstream. Wait for their reply before the
      public launch; a mention from them is the most valuable channel.
- [ ] Repository settings: description, website, topics (`circuit-simulator`,
      `spice`, `ngspice`, `xyce`, `qucs`, `qucs-s`, `webassembly`, `qt`,
      `eda`, `electronics`, `rf`, `education`), a social preview image
      (Settings > General), Discussions enabled.
- [ ] Issue templates (bug report asking for browser, OS, and the example or
      file) and 5–10 issues labelled `good first issue` / `help wanted`
      (ROADMAP items that do not need the WASM toolchain: docs, examples,
      tests, translations).
- [ ] A 30–60 s screen recording: open the site, open an example, simulate,
      show the diagram. A GIF for the README and a video for social media.
- [ ] `CITATION.cff`: real author name and ORCID instead of "contributors".
- [ ] Zenodo–GitHub integration on, so the next release gets a DOI; add the
      DOI badge to the README. Archive in Software Heritage.
- [ ] Measurement switched on (see [Measuring](#measuring)) so the baseline
      exists before the first post.

## Phase 1: launch in the communities (weeks 1–4)

One channel every few days rather than everything on one day: each spike
can then be attributed to its channel, and there is time to answer comments
and fix what people report. Post links with a source tag, for example
`https://telmomm.github.io/qucs-s-web/?ref=hn`; GoatCounter shows `ref` as
the referrer, so channels that hide the referrer are still counted.

| # | Channel | Format | Tag |
|---|---|---|---|
| 1 | Qucs-S GitHub (issue or discussion) | Courtesy note + patches (Phase 0) | `qucs-s` |
| 2 | EEVblog forum | Project post with screenshots | `eevblog` |
| 3 | Reddit: r/rfelectronics, r/amateurradio, r/ElectricalEngineering, r/ECE, r/webassembly | One post per subreddit, adapted, after reading each sub's self-promotion rules | `reddit-<sub>` |
| 4 | Hacker News: "Show HN: Qucs-S circuit simulator running in the browser (WASM)" | Weekday morning US time; stay to answer for some hours | `hn` |
| 5 | Hackaday tips line | Short email with link and video | `hackaday` |
| 6 | Mastodon (fosstodon / hachyderm), Bluesky, LinkedIn | Video + link; tag `#OpenSource #EDA #WebAssembly #HamRadio` | `mastodon`, `linkedin`... |
| 7 | ngspice and Xyce communities | ngspice's list of applications that use it; Xyce users group | `ngspice`, `xyce` |
| 8 | Qt and Emscripten showcases | Qt forum "Showcase", Emscripten "Porting examples" list, madewithwebassembly.com | `qt`, `emscripten` |
| 9 | Curated lists | Pull requests to awesome-electronics, awesome-wasm, awesome-opensource-hardware | `awesome` |
| 10 | Directories | AlternativeTo (as an alternative to LTspice, Falstad, CircuitLab) | `alternativeto` |
| 11 | Ham radio news | Southgate ARC news, Amateur Radio Newsline, URE (Spain) | `ham` |
| 12 | Spanish-speaking channels | Electronics departments, colleagues, Spanish forums and newsletters | `es` |

## Phase 2: education and academia (months 1–12)

- **Use it in our own teaching** and in the examples of *Electrónica en
  Ingeniería Biomédica*: every circuit in the book can link to the app.
  An "open this example from a URL" feature (for example
  `qucs-s.html?example=...`) would make that one click; add it to the
  ROADMAP.
- **Teaching material:** 3–5 short lab sheets (RC filter, diode rectifier,
  op-amp, matching network) with direct links, under CC BY, in
  `docs/` or a separate repository.
- **Conferences** (check the calls now; dates move every year):
  - TAEE (Tecnologías Aplicadas a la Enseñanza de la Electrónica): teaching
    electronics, Spain.
  - IEEE EDUCON and Frontiers in Education (FIE): engineering education.
  - FOSDEM, "Open Hardware and CAD/CAM" devroom (Brussels, early February;
    the call usually closes in December).
  - WOSET (Workshop on Open-Source EDA Technology, with ICCAD).
- **Journal paper:** describe the approach (unmodified desktop GUI, three
  simulators in WASM, local only) and its use in a course: *Computer
  Applications in Engineering Education*, *IEEE Transactions on Education*,
  or a software paper in JOSS or SoftwareX if they accept it as research
  software.
- Send the link to colleagues who teach circuits at other universities and
  ask them for feedback after a semester.

## Phase 3: contributors (ongoing)

- Answer issues and discussions within a few days; thank first-time
  contributors in the release notes.
- Keep `good first issue` stocked and the ROADMAP current.
- Upstream the WASM patches to Qucs-S so the port stays maintainable and is
  visible from upstream.
- Release with notes and a short post for every new Qucs-S version: each
  release is a new reason to talk about the project.
- October: add the `hacktoberfest` topic and suitable issues.

## Measuring

Two sources, both set up in this repository
([ADR-0017](adr/0017-privacy-friendly-usage-analytics.md),
[PRIVACY.md](PRIVACY.md)):

1. **Site visitors: GoatCounter.** Page views of the landing page and the
   app, unique visitors, referrers and `?ref=` tags, **countries and
   regions**, browsers and screens, and one event per simulation engine
   used (`sim-ngspice`, `sim-qucsator`, `sim-xyce`). No cookies; respects Do
   Not Track and Global Privacy Control. Setup:
   1. Create a free account at <https://www.goatcounter.com/> with a code
      (this project uses `qucs-s-web`: dashboard at
      `https://qucs-s-web.goatcounter.com`). Optionally make the dashboard
      public, which is a nice transparency signal.
   2. GitHub: Settings > Secrets and variables > Actions > **Variables** >
      `GOATCOUNTER_CODE` = that code.
   3. Re-run the `pages` workflow. Both pages then load `analytics.js`.
2. **Repository: GitHub traffic archive.** `.github/workflows/traffic.yml`
   runs daily and commits CSV files to the `traffic-data` branch (views,
   clones, referrers, popular pages, stars, forks, release downloads), which
   GitHub otherwise keeps for only 14 days. Setup:
   1. Create a fine-grained personal access token: only this repository,
      permission **Administration: Read-only**.
   2. Save it as the Actions **secret** `TRAFFIC_TOKEN`.
   3. Run the `traffic` workflow once by hand (Actions > traffic > Run
      workflow).

Ad blockers hide part of the visits, so treat the numbers as a lower bound
and look at trends.

### Indicators

Baseline on 2026-12-12: 0 stars, 0 forks, 1 unique repository visitor in
14 days, no site data yet. The targets are a first guess to be adjusted at
the first review.

| Indicator | Source | 3 months | 12 months |
|---|---|---|---|
| Unique site visitors per month | GoatCounter | 500 | 2,000 |
| Visitors who open the app (`/qucs-s.html`) | GoatCounter | 40 % of visitors | 40 % |
| Visits that simulate (`sim-*` events / app views) | GoatCounter | 25 % | 30 % |
| Countries with at least 10 visitors | GoatCounter | 10 | 25 |
| Returning use (weekly visitors outside launch spikes) | GoatCounter | stable > 0 | growing |
| GitHub stars | traffic-data `repo.csv` | 50 | 200 |
| Issues or discussions opened by others | GitHub | 5 | 20 |
| External contributors with a merged PR | GitHub | 1 | 5 |
| Courses known to use it | Direct contact | 1 (own) | 3 |
| Citations / mentions (upstream link, articles, lists) | Manual | upstream mention | 5 |

A channel **works** if it brings visitors who open the app and simulate, not
only page views. Compare channels by `sim-*` events per visitor from that
referrer, not by raw visits.

## Review

Monthly, 30 minutes:

1. GoatCounter: visitors, top referrers and `ref` tags, countries, `sim-*`
   events, for the month and since the last action.
2. `traffic-data` branch: stars, forks, repository referrers.
3. Fill in the log below and decide: repeat what brought people who
   simulate, drop what did not, fix what people reported.

### Action log

| Date | Channel | Link to the post | Visitors in 7 days | Sim events in 7 days | Notes |
|---|---|---|---|---|---|
| | | | | | |
