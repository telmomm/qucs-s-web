// SPDX-License-Identifier: GPL-3.0-or-later
// The branded shell shows the header, the footer and the required notices,
// and serves the files it links to.
import { test, expect } from '@playwright/test';

test('branded shell: header, footer, notices and linked files', async ({ page, request }) => {
  await page.goto('/qucs-s.html');
  await expect(page).toHaveTitle(/Qucs-S Web/);

  const header = page.locator('#qsw-header');
  await expect(header.locator('img.brand-logo')).toHaveAttribute('alt', 'Qucs-S Web');
  // The header logo goes back to the landing page (index.html).
  await expect(header.locator('a.brand')).toHaveAttribute('href', './');

  const footer = page.locator('#qsw-footer');
  await expect(footer.locator('a', { hasText: 'telmomm' })).toHaveAttribute('href', 'https://github.com/telmomm');
  await expect(footer.locator('a', { hasText: 'Source code on GitHub' })).toHaveAttribute('href', 'https://github.com/telmomm/qucs-s-web');
  await expect(footer.locator('a', { hasText: 'Documentation' })).toHaveAttribute('href', 'https://qucs-s-web.readthedocs.io/en/latest/');
  await expect(footer).toContainText('not affiliated');

  await expect(page.locator('.notice')).toContainText('not affiliated with or endorsed by the Qucs-S developers');

  for (const file of ['favicon.svg', 'qucs-s-web-horizontal.svg', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_LICENSES.txt', 'qtloader.js']) {
    const res = await request.get(`/${file}`);
    expect(res.status(), file).toBe(200);
  }
});

test('landing page: links to the app, the docs and the repository', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Qucs-S Web/);
  const launch = page.locator('a.btn.primary', { hasText: 'Launch Qucs-S Web' });
  await expect(launch).toHaveCount(2);
  await expect(launch.first()).toHaveAttribute('href', 'qucs-s.html');
  await expect(page.getByRole('link', { name: 'User manual', exact: true })).toHaveAttribute('href', 'https://qucs-s-web.readthedocs.io/en/latest/user/index.html');
  await expect(page.locator('footer')).toContainText('not affiliated');

  // Every same-site file the landing page uses is served (BUILD-INFO.txt is
  // written by the Pages workflow, not by the build).
  const local = await page.locator('img[src], a[href]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('src') ?? e.getAttribute('href'))
      .filter((u) => !/^(https?:|#|\.\/$)/.test(u) && u !== 'BUILD-INFO.txt'));
  expect(local.length).toBeGreaterThan(4);
  for (const file of new Set(local)) {
    const res = await request.get(`/${file}`);
    expect(res.status(), file).toBe(200);
  }
});
