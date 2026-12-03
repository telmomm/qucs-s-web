// SPDX-License-Identifier: GPL-3.0-or-later
// View > Octave Window runs GNU Octave in the browser (octave-wasm): the
// upstream dock (qucs/octave_window.cpp) starts "octave" through the QProcess
// facade, its input line is Octave's stdin, and Octave's output comes back
// to the dock. Needs a build with octave-wasm/dist (skipped otherwise).
import { test, expect } from '@playwright/test';
import { UI, clickUntilChanged, openApp, pointerTypeShim, stepper, waitForQtIdle } from './helpers.mjs';

test('Octave window evaluates commands in GNU Octave', async ({ page, request }, testInfo) => {
  test.setTimeout(900_000);
  const probe = await request.head('/octave-wasm/BUILDINFO.json');
  test.skip(!probe.ok(), 'this build has no octave-wasm');

  await page.addInitScript(pointerTypeShim);
  const step = stepper(page, testInfo);
  // octave-wasm is downloaded only when the dock starts Octave.
  const octaveRequests = [];
  page.on('request', (r) => { if (r.url().includes('/octave-wasm/')) octaveRequests.push(r.url()); });
  await openApp(page);
  expect(octaveRequests, 'nothing of octave-wasm is loaded at start-up').toEqual([]);

  // Record what the launcher reads from the bridge (stdin and output).
  await page.evaluate(() => {
    const b = globalThis.qucsWebOctave;
    globalThis.__octave = { out: '', in: '' };
    const poll = b.poll.bind(b), write = b.write.bind(b);
    b.poll = (id) => {
      const r = poll(id);
      for (const c of r.out) globalThis.__octave.out += c.t;
      return r;
    };
    b.write = (id, text) => { globalThis.__octave.in += text; write(id, text); };
  });
  const output = () => page.evaluate(() => globalThis.__octave.out);
  const input = () => page.evaluate(() => globalThis.__octave.in);

  await step('01-view-menu', () => clickUntilChanged(page, UI.menu.view, 51, { x: 400, y: 60, width: 500, height: 400 }));
  await step('02-octave-window', () => page.mouse.click(UI.menu.view + 60, UI.viewItem.octaveWindow));

  // The dock sends 'cd "<work dir>"' as soon as Octave is running.
  await expect.poll(input, { timeout: 30_000 }).toMatch(/^cd "/);
  await expect.poll(output, { timeout: 600_000, intervals: [2_000] }).toMatch(/GNU Octave, version 10\.3\.0/);
  expect(octaveRequests.some((u) => u.endsWith('/octave-wasm/octave-cli.wasm'))).toBe(true);
  await waitForQtIdle(page);

  // Type into the dock's input line (bottom of the dock).
  await page.mouse.click(UI.octave.inputX, UI.octave.inputY);
  await page.keyboard.type('x = 6*7');
  await page.keyboard.press('Enter');
  await expect.poll(output, { timeout: 60_000 }).toMatch(/x = 42/);

  // "-p <OctaveDir>": Qucs-S's dataset scripts are on Octave's path.
  await page.keyboard.type("which loadQucsDataSet");
  await page.keyboard.press('Enter');
  await expect.poll(output, { timeout: 60_000 }).toMatch(/loadQucsDataSet.*\/share\/qucs-s\/octave\/loadQucsDataSet\.m/);

  // Octave sees the app's files (the examples copied into QucsWorkspace)...
  await page.keyboard.type("seen = numel(glob([getenv('HOME') '/QucsWorkspace/examples/*'])) > 0");
  await page.keyboard.press('Enter');
  await expect.poll(output, { timeout: 60_000 }).toMatch(/seen = 1/);

  // ...and reads a Qucs dataset with the Qucs-S scripts.
  await page.keyboard.type("f = fopen('octave_smoke.dat', 'w'); fprintf(f, '<Qucs Dataset 26.1.1>\\n<indep time 2>\\n  +0\\n  +1\\n</indep>\\n<dep out.v time>\\n  +2.5\\n  +4.5\\n</dep>\\n'); fclose(f);");
  await page.keyboard.press('Enter');
  await page.keyboard.type("d = loadQucsDataSet('octave_smoke.dat'); vsum = sum(getQucsVariable(d, 'out.v'))");
  await page.keyboard.press('Enter');
  await expect.poll(output, { timeout: 60_000 }).toMatch(/vsum = 7/);

  // Errors go to stderr and the session continues.
  await page.keyboard.type('no_such_function_xyz');
  await page.keyboard.press('Enter');
  await expect.poll(output, { timeout: 60_000 }).toMatch(/'no_such_function_xyz' undefined/);
  await step('03-octave-output', () => page.waitForTimeout(500));
  expect(await input()).toContain('x = 6*7\n');
});
