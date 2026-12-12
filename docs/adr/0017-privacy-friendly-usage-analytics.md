# ADR-0017: Privacy-friendly usage analytics for the published site

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

The project is being disseminated (see [DISSEMINATION.md](../DISSEMINATION.md)).
To know whether that is working, the owner needs to know how many people
visit the site and open the app, where they come from (referrers, and
countries or regions), and whether they actually simulate.

GitHub Pages provides no visitor statistics. The repository's *Insights >
Traffic* page covers only github.com (not the Pages site), has no geography,
and keeps only 14 days.

ADR-0015 keeps the app static and local-only: there is no backend that could
log requests, and none will be added for this.

## Decision

1. **Site analytics with GoatCounter**, an open-source, cookieless counter
   with a free plan for non-commercial use. It reports page views, referrers,
   browsers, screen sizes and country/region (derived from the IP address,
   which it does not store). No cookies and no cross-site identifiers.
2. **Opt-in at deploy time only.** `web/deployment/analytics.js` is not part
   of the CMake build. The Pages workflow adds it to `index.html` and
   `qucs-s.html` only when the repository variable `GOATCOUNTER_CODE` is set.
   Local builds, smoke tests and forks have no analytics.
3. **Respect Do Not Track and Global Privacy Control**: the counter does not
   load when either is set.
4. **Simulation events carry the engine name only.** `qucs-web-sim.js`
   dispatches a `qsw:simulation` DOM event (`{ engine }`). The counter turns
   it into at most one event per engine per page load (`sim-ngspice`,
   `sim-qucsator`, `sim-xyce`...). Circuits, netlists, file names and results
   never leave the browser.
5. **Repository statistics are archived by a GitHub Action**
   (`.github/workflows/traffic.yml`, `scripts/traffic/collect.mjs`): views,
   clones, referrers, popular pages, stars, forks and release downloads, as
   CSV files committed daily to the `traffic-data` branch, so they outlive
   GitHub's 14-day window.

## Consequences

- The published site makes requests to `gc.zgo.at` (the script) and
  `<code>.goatcounter.com` (the counts). "Everything runs on your machine"
  stays true for computation and files; the landing page links to
  [PRIVACY.md](../PRIVACY.md), which states exactly what is counted.
- Ad blockers will block part of the counting, so the figures are a lower
  bound. They are good for trends and comparisons, not for exact totals.
- Changing provider (Plausible, Umami, Cloudflare Web Analytics) only means
  changing `analytics.js` and the workflow step.
- The traffic archive needs a fine-grained token (`TRAFFIC_TOKEN`, read-only
  administration for this repository): the workflow's `GITHUB_TOKEN` cannot
  read traffic.
