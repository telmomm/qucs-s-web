#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Archive the repository's GitHub statistics, which GitHub keeps for only 14
// days (Insights > Traffic), into CSV files that grow over time. Run daily by
// .github/workflows/traffic.yml, which commits the files to the
// `traffic-data` branch. See docs/DISSEMINATION.md (Measuring).
//
//   node scripts/traffic/collect.mjs <data-dir>
//
// Environment: GITHUB_REPOSITORY (owner/name), GH_TOKEN (needs read access to
// the repository's traffic: a fine-grained token with "Administration: read",
// because the workflow's own GITHUB_TOKEN cannot read traffic), and
// optionally TODAY (YYYY-MM-DD, for tests).
//
// Files (all CSV with a header row):
//   views.csv      date,views,unique_visitors        one row per day, kept forever
//   clones.csv     date,clones,unique_cloners        one row per day, kept forever
//   referrers.csv  date,referrer,views,unique        snapshot of the last 14 days, per collection day
//   paths.csv      date,path,views,unique            snapshot of the last 14 days, per collection day
//   repo.csv       date,stars,forks,watchers,open_issues
//   downloads.csv  date,release,asset,downloads      cumulative release asset downloads
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.argv[2];
const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GH_TOKEN;
if (!dir || !repo || !token) {
  console.error('usage: GITHUB_REPOSITORY=owner/name GH_TOKEN=... collect.mjs <data-dir>');
  process.exit(2);
}
const today = process.env.TODAY ?? new Date().toISOString().slice(0, 10);

async function api(path) {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'qucs-s-web-traffic-archive',
    },
  });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

function parseCsv(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { cells.push(cur); cur = ''; }
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

async function load(file, header) {
  try {
    const rows = parseCsv(await readFile(join(dir, file), 'utf8'));
    if (rows[0]?.join(',') !== header.join(',')) throw new Error(`${file}: unexpected header`);
    return rows.slice(1);
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
}

async function save(file, header, rows) {
  rows.sort((a, b) => a.join(',').localeCompare(b.join(',')));
  const text = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
  await writeFile(join(dir, file), text);
}

// Daily series: the API returns the last 14 days; newer values win, because
// the most recent day is partial when it was last collected.
async function mergeDaily(file, header, series, countKey, uniqueKey) {
  const byDate = new Map((await load(file, header)).map((r) => [r[0], r]));
  for (const d of series) {
    const date = d.timestamp.slice(0, 10);
    byDate.set(date, [date, String(d[countKey]), String(d[uniqueKey])]);
  }
  await save(file, header, [...byDate.values()]);
}

// Snapshots: replace today's rows, keep every other day's.
async function replaceToday(file, header, rows) {
  const kept = (await load(file, header)).filter((r) => r[0] !== today);
  await save(file, header, [...kept, ...rows.map((r) => [today, ...r.map(String)])]);
}

await mkdir(dir, { recursive: true });

const views = await api('/traffic/views?per=day');
await mergeDaily('views.csv', ['date', 'views', 'unique_visitors'], views.views, 'count', 'uniques');

const clones = await api('/traffic/clones?per=day');
await mergeDaily('clones.csv', ['date', 'clones', 'unique_cloners'], clones.clones, 'count', 'uniques');

const referrers = await api('/traffic/popular/referrers');
await replaceToday('referrers.csv', ['date', 'referrer', 'views', 'unique'],
  referrers.map((r) => [r.referrer, r.count, r.uniques]));

const paths = await api('/traffic/popular/paths');
await replaceToday('paths.csv', ['date', 'path', 'views', 'unique'],
  paths.map((p) => [p.path, p.count, p.uniques]));

const info = await api('');
await replaceToday('repo.csv', ['date', 'stars', 'forks', 'watchers', 'open_issues'],
  [[info.stargazers_count, info.forks_count, info.subscribers_count, info.open_issues_count]]);

const releases = await api('/releases?per_page=100');
await replaceToday('downloads.csv', ['date', 'release', 'asset', 'downloads'],
  releases.flatMap((r) => r.assets.map((a) => [r.tag_name, a.name, a.download_count])));

console.log(`${repo} ${today}: ${views.count} views (${views.uniques} unique) and ` +
  `${clones.count} clones in the last 14 days; ${info.stargazers_count} stars, ${info.forks_count} forks`);
