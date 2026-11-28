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

// Linear interpolation of `values` (on the ascending axis `xs`) at x.
function lerpAt(xs, values, x) {
  let lo = 0, hi = xs.length - 1;
  if (x <= xs[lo]) return values[lo];
  if (x >= xs[hi]) return values[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid; else hi = mid;
  }
  const t = (x - xs[lo]) / (xs[hi] - xs[lo]);
  return [0, 1].map((k) => values[lo][k] + t * (values[hi][k] - values[lo][k]));
}

// Compares every variable present in both datasets. A value passes when
// |a - b| <= atol + atolRange * max|b| + rtol * |b| for the real and the
// imaginary parts (atolRange scales the absolute tolerance by the signal's
// peak, useful for waveforms that cross zero).
//
// interpolate: names of independent variables (e.g. ['time']) whose points
// may differ between the two runs, as transient time steps do between
// simulator versions. Variables over such an axis are compared at the second
// dataset's points, the first dataset being linearly interpolated; the axis
// itself must cover the same range.
//
// overrides: [{ match: RegExp, rtol?, atol?, atolRange? }], per variable.
// Returns a list of human-readable mismatches (empty = equal within tolerance).
export function compareDatasets(a, b, {
  rtol = 1e-6, atol = 1e-12, atolRange = 0, ignore = [], interpolate = [], overrides = [],
} = {}) {
  const problems = [];
  const names = Object.keys(b.variables).filter((n) => !ignore.some((re) => re.test(n)));
  for (const name of names) {
    const va = a.variables[name];
    const vb = b.variables[name];
    if (!va) { problems.push(`${name}: missing in the first dataset`); continue; }
    const o = overrides.find((ov) => ov.match.test(name)) ?? {};
    const tol = { rtol: o.rtol ?? rtol, atol: o.atol ?? atol, atolRange: o.atolRange ?? atolRange };
    let aValues = va.values;
    if (vb.kind === 'indep' && interpolate.includes(name)) {
      const span = (v) => [v.values[0][0], v.values[v.values.length - 1][0]];
      const [a0, a1] = span(va), [b0, b1] = span(vb);
      const eps = 1e-9 * Math.max(Math.abs(b1), 1e-30);
      if (Math.abs(a0 - b0) > eps || Math.abs(a1 - b1) > eps) {
        problems.push(`${name}: range ${a0}..${a1} vs ${b0}..${b1}`);
      }
      continue;
    }
    const axis = vb.deps.length === 1 && interpolate.includes(vb.deps[0]) ? vb.deps[0] : null;
    if (axis && a.variables[axis] && b.variables[axis]) {
      const xa = a.variables[axis].values.map((v) => v[0]);
      const xb = b.variables[axis].values.map((v) => v[0]);
      aValues = xb.map((x) => lerpAt(xa, va.values, x));
    } else if (va.values.length !== vb.values.length) {
      problems.push(`${name}: ${va.values.length} vs ${vb.values.length} points`);
      continue;
    }
    const peak = Math.max(...vb.values.map(([r, i]) => Math.hypot(r, i)));
    const abs = tol.atol + tol.atolRange * peak;
    let worst = 0, at = -1;
    vb.values.forEach(([br, bi], i) => {
      const [ar, ai] = aValues[i];
      for (const [x, y] of [[ar, br], [ai, bi]]) {
        const excess = Math.abs(x - y) - (abs + tol.rtol * Math.abs(y));
        if (excess > worst) { worst = excess; at = i; }
      }
    });
    if (at >= 0) problems.push(`${name}: point ${at} differs (${aValues[at]} vs ${vb.values[at]})`);
  }
  return problems;
}
