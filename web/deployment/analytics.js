// SPDX-License-Identifier: GPL-3.0-or-later
//
// Optional, privacy-friendly usage counter for the published site
// (ADR-0017, docs/PRIVACY.md). It is NOT part of the app build: the Pages
// workflow copies this file and adds
//   <script src="analytics.js" data-goatcounter-code="CODE" defer></script>
// to the landing page and the app page only when the repository variable
// GOATCOUNTER_CODE is set. Local builds, smoke tests and forks without that
// variable never load it.
//
// What it records, through GoatCounter (cookieless, open source):
//   - page views of the landing page and the app (path, referrer, browser,
//     screen size, and the country/region GoatCounter derives from the IP
//     address, which it does not store);
//   - one event per simulation run, named after the engine only
//     (sim-ngspice, sim-qucsator, sim-xyce...). Never the circuit, file
//     names, netlists or results.
// It does nothing when the browser sends Do Not Track or Global Privacy
// Control.
(() => {
  const self = document.currentScript;
  const code = self?.dataset.goatcounterCode;
  if (!code || !/^[a-z0-9-]+$/.test(code)) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;

  const endpoint = `https://${code}.goatcounter.com/count`;
  const counter = document.createElement('script');
  counter.async = true;
  counter.src = 'https://gc.zgo.at/count.js';
  counter.dataset.goatcounter = endpoint;
  document.head.appendChild(counter);

  // Count each engine at most once per page load: enough to tell which
  // engines people use without one event per parameter sweep step.
  const seen = new Set();
  window.addEventListener('qsw:simulation', (e) => {
    const engine = String(e.detail?.engine ?? 'ngspice').replace(/[^a-z0-9-]/gi, '');
    if (!engine || seen.has(engine)) return;
    seen.add(engine);
    const send = () => window.goatcounter?.count?.({
      path: `sim-${engine}`,
      title: `Simulation run (${engine})`,
      event: true,
    });
    if (window.goatcounter?.count) send();
    else counter.addEventListener('load', send, { once: true });
  });
})();
