# Privacy

Qucs-S Web runs entirely in your browser. Your schematics, projects,
netlists and simulation results stay on your computer: they are stored in
your browser (IndexedDB) or in files you choose, and are never uploaded.
There are no accounts and no cookies.

## What the published site counts

The site at <https://telmomm.github.io/qucs-s-web/> uses
[GoatCounter](https://www.goatcounter.com/), an open-source, cookieless
counter, to measure how many people use the project
([ADR-0017](adr/0017-privacy-friendly-usage-analytics.md)). It records:

- **Page views** of the landing page and the app: the page, the referring
  site, browser and operating system, screen size, preferred languages, and
  the country or region derived from your IP address. GoatCounter does not
  store the IP address and does not track you across sites.
- **That a simulation ran, and with which engine** (ngspice, Qucsator, Xyce,
  ...), at most once per engine per visit. Nothing about the circuit is sent.

The counter does not load if your browser sends **Do Not Track** or
**Global Privacy Control**. Blocking `gc.zgo.at` with an ad or content
blocker also disables it, and the app works the same.

Self-hosted copies and local builds have no analytics: the counter is added
only when the official site is deployed.

## GitHub

The source code is hosted on GitHub, which shows the maintainer aggregate
repository traffic (views, clones, referring sites), as for any public
repository. See GitHub's privacy statement.

Questions: open an issue in the repository.
