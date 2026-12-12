// SPDX-License-Identifier: GPL-3.0-or-later
// Links that open a circuit (web/runtime/qucs-web-files.js): how the page's
// query string is read. Plain Node, no build needed: node --test tests/runtime
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLinkQuery, rawGitHubUrl } from '../../web/runtime/qucs-web-files.js';

test('no query, or unrelated parameters, open nothing', () => {
  assert.equal(parseLinkQuery(''), null);
  assert.equal(parseLinkQuery('?ref=hn&utm_source=x'), null);
});

test('?example= opens a bundled example and picks the simulator from its folder', () => {
  assert.deepEqual(parseLinkQuery('?example=templates_ngspice/AC_Passive_analysis.sch'),
    { kind: 'example', example: 'templates_ngspice/AC_Passive_analysis.sch', sim: '' });
  assert.equal(parseLinkQuery('?example=qucsator/filter.sch').sim, 'qucsator');
  assert.equal(parseLinkQuery('?example=xyce/rc.sch').sim, 'xyce');
  assert.equal(parseLinkQuery('?example=xyce/rc.sch&sim=ngspice').sim, 'ngspice');
  assert.equal(parseLinkQuery('?example=/ngspice/a.sch').example, 'ngspice/a.sch');
});

test('?example= refuses paths outside the examples and non-schematics', () => {
  for (const bad of ['../../etc/passwd.sch', 'ngspice/../../x.sch', 'ngspice//a.sch', './a.sch', 'ngspice/a.lib', '']) {
    assert.ok(parseLinkQuery(`?example=${encodeURIComponent(bad)}`).error, bad);
  }
});

test('?open= accepts https .sch, .dpl and .zip files', () => {
  assert.deepEqual(parseLinkQuery('?open=https://example.org/labs/RC%20filter.sch'), {
    kind: 'remote', url: 'https://example.org/labs/RC%20filter.sch', name: 'RC filter.sch', host: 'example.org', sim: '',
  });
  assert.equal(parseLinkQuery('?open=https://example.org/p.zip&sim=qucsator').sim, 'qucsator');
  assert.equal(parseLinkQuery('?open=https://example.org/p.dpl').name, 'p.dpl');
});

test('?open= refuses plain http, other file types and bad addresses', () => {
  assert.match(parseLinkQuery('?open=http://example.org/a.sch').error, /https/);
  assert.match(parseLinkQuery('?open=https://example.org/a.exe').error, /\.sch/);
  assert.match(parseLinkQuery('?open=https://example.org/').error, /\.sch/);
  assert.ok(parseLinkQuery('?open=javascript:alert(1)//a.sch').error);
  assert.ok(parseLinkQuery('?open=not%20a%20url').error);
});

test('github.com blob links become raw file links', () => {
  assert.equal(rawGitHubUrl('https://github.com/u/r/blob/main/labs/rc.sch'),
    'https://raw.githubusercontent.com/u/r/main/labs/rc.sch');
  assert.equal(parseLinkQuery('?open=https://github.com/u/r/blob/v1/a.sch').url,
    'https://raw.githubusercontent.com/u/r/v1/a.sch');
  assert.equal(rawGitHubUrl('https://example.org/a.sch'), 'https://example.org/a.sch');
});

test('an unknown simulator is an error; sim= alone only selects the simulator', () => {
  assert.match(parseLinkQuery('?example=ngspice/a.sch&sim=spectre').error, /unknown simulator/);
  assert.deepEqual(parseLinkQuery('?sim=xyce'), { kind: 'none', sim: 'xyce' });
});
