// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Minimal parser for ngspice raw files (binary and ASCII), for tests only.
// Qucs-S parses these files itself (AbstractSpiceKernel::parseNgSpiceSimOutput).

const latin1 = new TextDecoder('latin1');

/**
 * @param {Uint8Array} bytes
 * @returns {Array<{plotname:string, complex:boolean, variables:string[],
 *   data:Object<string, Float64Array | {re:Float64Array, im:Float64Array}>}>}
 */
export function parseRaw(bytes) {
  const plots = [];
  let pos = 0;
  const readLine = () => {
    let end = bytes.indexOf(0x0a, pos);
    if (end < 0) end = bytes.length;
    const line = latin1.decode(bytes.subarray(pos, end));
    pos = end + 1;
    return line;
  };
  while (pos < bytes.length) {
    const header = {};
    const variables = [];
    let mode = null;
    while (pos < bytes.length) {
      const line = readLine();
      if (line.trim() === '') continue;
      if (line.startsWith('Binary:')) { mode = 'binary'; break; }
      if (line.startsWith('Values:')) { mode = 'ascii'; break; }
      if (line.startsWith('Variables:')) {
        const n = Number(header['No. Variables']);
        for (let i = 0; i < n; i++) variables.push(readLine().trim().split(/\s+/)[1]);
        continue;
      }
      const colon = line.indexOf(':');
      if (colon > 0) header[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    if (!mode) break;
    const nVars = variables.length;
    const nPoints = Number(header['No. Points']);
    const complex = /complex/.test(header.Flags ?? '');
    const width = complex ? 2 : 1;
    const values = variables.map(() => ({ re: new Float64Array(nPoints), im: new Float64Array(nPoints) }));
    if (mode === 'binary') {
      const view = new DataView(bytes.buffer, bytes.byteOffset + pos, nPoints * nVars * width * 8);
      let k = 0;
      for (let p = 0; p < nPoints; p++) {
        for (let v = 0; v < nVars; v++) {
          values[v].re[p] = view.getFloat64(8 * k++, true);
          if (complex) values[v].im[p] = view.getFloat64(8 * k++, true);
        }
      }
      pos += nPoints * nVars * width * 8;
    } else {
      for (let p = 0; p < nPoints; p++) {
        for (let v = 0; v < nVars; v++) {
          let line = readLine().trim();
          if (v === 0) line = line.split(/\s+/).slice(1).join(' ');
          const [re, im] = line.split(',').map(Number);
          values[v].re[p] = re;
          if (complex) values[v].im[p] = im;
        }
      }
    }
    const data = {};
    variables.forEach((name, i) => { data[name] = complex ? values[i] : values[i].re; });
    plots.push({ plotname: header.Plotname, complex, variables, data });
  }
  return plots;
}

/** Linear interpolation of y(x) at x0 (x ascending). */
export function interpolate(x, y, x0) {
  for (let i = 1; i < x.length; i++) {
    if (x[i] >= x0) {
      const t = (x0 - x[i - 1]) / (x[i] - x[i - 1]);
      return y[i - 1] + t * (y[i] - y[i - 1]);
    }
  }
  return NaN;
}
