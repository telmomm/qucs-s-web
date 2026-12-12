// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Numeric comparison of Xyce output files (.prn "std" tables, ASCII raw
// files written with -a, Touchstone files from .LIN, .SENS tables).
//
// Every format is reduced to the sequence of its numbers, in order, after
// dropping the lines that carry run-specific text (dates, titles, comments).
// Two files match when they have the same non-numeric skeleton (same column
// names, same number of values) and every pair of numbers agrees within
// |a - b| <= atol + rtol * max(|a|, |b|).

const SKIP = /^\s*(?:Title:|Date:|Plotname:|!|End of Xyce)/i;
const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;

/** Split an output file into {numbers, words}. */
export function parseOutput(text) {
  const numbers = [];
  const words = [];
  for (const line of text.split(/\r?\n/)) {
    if (SKIP.test(line)) continue;
    for (const tok of line.split(/[\s,()]+/)) {
      if (!tok) continue;
      if (NUMBER.test(tok)) numbers.push(Number(tok));
      else words.push(tok);
    }
  }
  return { numbers, words };
}

/** Differences between two parsed outputs (empty when they match). */
export function compareOutputs(web, ref, { rtol = 1e-9, atol = 1e-12 } = {}, limit = 10) {
  const problems = [];
  if (web.words.join(' ') !== ref.words.join(' ')) {
    problems.push(`text differs: ${web.words.slice(0, 20).join(' ')} | ${ref.words.slice(0, 20).join(' ')}`);
  }
  if (web.numbers.length !== ref.numbers.length) {
    problems.push(`${web.numbers.length} numbers, reference has ${ref.numbers.length}`);
    return problems;
  }
  for (let i = 0; i < ref.numbers.length && problems.length < limit; i++) {
    const a = web.numbers[i];
    const b = ref.numbers[i];
    if (Math.abs(a - b) > atol + rtol * Math.max(Math.abs(a), Math.abs(b))) {
      problems.push(`value #${i}: ${a} vs ${b}`);
    }
  }
  return problems;
}
