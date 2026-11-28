// SPDX-License-Identifier: GPL-3.0-or-later
// The branded shell shows the header, the footer and the required notices,
// and serves the files it links to.
import { test, expect } from '@playwright/test';

test('branded shell: header, footer, notices and linked files', async ({ page, request }) => {
  await page.goto('/qucs-s.html');
  await expect(page).toHaveTitle(/Qucs-S Web/);

  const header = page.locator('#qsw-header');
  await expect(header.locator('img.brand-logo')).toHaveAttribute('alt', 'Qucs-S Web');
  await expect(header.locator('a.brand')).toHaveAttribute('href', 'https://github.com/telmomm/qucs-s-web');

  const footer = page.locator('#qsw-footer');
  await expect(footer.locator('a', { hasText: 'telmomm' })).toHaveAttribute('href', 'https://github.com/telmomm');
  await expect(footer.locator('a', { hasText: 'Source code on GitHub' })).toHaveAttribute('href', 'https://github.com/telmomm/qucs-s-web');
  await expect(footer).toContainText('not affiliated');

  await expect(page.locator('.notice')).toContainText('not affiliated with or endorsed by the Qucs-S developers');

  for (const file of ['favicon.svg', 'qucs-s-web-horizontal.svg', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_LICENSES.txt', 'qtloader.js']) {
    const res = await request.get(`/${file}`);
    expect(res.status(), file).toBe(200);
  }
});
