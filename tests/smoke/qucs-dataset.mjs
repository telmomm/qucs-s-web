// SPDX-License-Identifier: GPL-3.0-or-later
// Minimal reader for Qucs datasets (<Qucs Dataset ...>), and a numeric
// comparison with explicit tolerances, used to compare in-browser results
// with desktop Qucs-S.

// Parses "1.5e+03", "+1.2e+00+j3.4e-01", "-j5" into [re, im].
function parseValue(tok) {
  const t = tok.trim();
  const j = t.search(/[+-]j/);
  if (j > 0) return [Number(t.slice(0, j)), Number(t[j] + t.slice(j + 2))];
  if (/^[+-]?j/.test(t)) return [0, Number(t.replace('j', ''))];
  return [Number(t), 0];
}

// Returns { variables: { name: { kind: 'indep'|'dep', deps: [...], values: [[re, im], ...] } } }
export function parseQucsDataset(text) {
  const variables = {};
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('<Qucs Dataset')) continue;
    let m = line.match(/^<(indep|dep)\s+(\S+)\s*(.*)>$/);
    if (m) {
      current = { kind: m[1], deps: m[3] ? m[3].split(/\s+/) : [], values: [] };
      variables[m[2]] = current;
      continue;
    }
    if (/^<\/(indep|dep)>$/.test(line)) { current = null; continue; }
    if (current) current.values.push(parseValue(line));
  }
  return { variables };
}

// Compares every variable present in both datasets. A value passes when
// |a - b| <= atol + rtol * |b| for the real and the imaginary parts.
// Returns a list of human-readable mismatches (empty = equal within tolerance).
export function compareDatasets(a, b, { rtol = 1e-6, atol = 1e-12, ignore = [] } = {}) {
  const problems = [];
  const names = Object.keys(b.variables).filter((n) => !ignore.some((re) => re.test(n)));
  for (const name of names) {
    const va = a.variables[name];
    const vb = b.variables[name];
    if (!va) { problems.push(`${name}: missing in the first dataset`); continue; }
    if (va.values.length !== vb.values.length) {
      problems.push(`${name}: ${va.values.length} vs ${vb.values.length} points`);
      continue;
    }
    let worst = 0, at = -1;
    vb.values.forEach(([br, bi], i) => {
      const [ar, ai] = va.values[i];
      for (const [x, y] of [[ar, br], [ai, bi]]) {
        const excess = Math.abs(x - y) - (atol + rtol * Math.abs(y));
        if (excess > worst) { worst = excess; at = i; }
      }
    });
    if (at >= 0) problems.push(`${name}: point ${at} differs (${va.values[at]} vs ${vb.values[at]})`);
  }
  return problems;
}
