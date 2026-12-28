const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const KEY = 'nmtv_test_replace_log';
    const read = () => {
      try { return JSON.parse(localStorage.getItem(KEY) || '[]'); }
      catch (_) { return []; }
    };
    const push = (url) => {
      const next = read().concat(String(url));
      localStorage.setItem(KEY, JSON.stringify(next));
    };
    window.__nmtvReadReplaceLog = () => read();
    window.__NMTV_TEST_LIVE_REPLACE__ = (url) => { push(url); };
  });
});

async function openLauncher(page) {
  await page.goto('/');
  await expect(page.locator('#btn-demo')).toBeVisible();
}

test('Live confirmation cancel does not navigate or accept launch', async ({ page }) => {
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await expect(page.locator('#dialog-title')).toContainText('external site');
  await page.locator('#dialog-cancel').click();
  const stored = await page.evaluate(() => localStorage.getItem('nmtv_live_diag'));
  const session = stored ? JSON.parse(stored) : null;
  expect(session).toBeTruthy();
  const names = session.events.map((e) => e.name);
  expect(names).toContain('LIVE_REQUESTED');
  expect(names).toContain('LIVE_URL_RESOLVED');
  expect(names).not.toContain('LIVE_CONFIRMATION_ACCEPTED');
  expect(await page.evaluate(() => window.__nmtvReadReplaceLog().length)).toBe(0);
});

test('Live acceptance records diagnostics and requests navigation', async ({ page }) => {
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
  const log = await page.evaluate(() => window.__nmtvReadReplaceLog());
  expect(log.length).toBeGreaterThanOrEqual(1);
  expect(log[0]).toBe('https://net77.cc/');
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('nmtv_live_diag')));
  const names = session.events.map((e) => e.name);
  expect(names).toContain('LIVE_CONFIRMATION_ACCEPTED');
  expect(names).toContain('LIVE_LAUNCH_STARTED');
  expect(names).toContain('LIVE_NAVIGATION_REQUESTED');
  expect(session.summary.resolvedUrl).toBe('https://net77.cc/');
});

test('Offline gate blocks launch and records error', async ({ page, context }) => {
  await openLauncher(page);
  await context.setOffline(true);
  await page.locator('#btn-live').click();
  await expect(page.locator('#global-toast')).toContainText('internet');
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('nmtv_live_diag')));
  const names = session.events.map((e) => e.name);
  expect(names).toContain('LIVE_NETWORK_CHECK');
  expect(names).toContain('LIVE_NAVIGATION_ERROR');
  expect(names).not.toContain('LIVE_CONFIRMATION_ACCEPTED');
});

test('Advertisement host is not opened from Live', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nmtv_prefs', JSON.stringify({ liveWebsiteOrigin: 'https://1xbet.com' }));
  });
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
  await expect(page.locator('#global-toast')).toContainText('blocked');
  expect(await page.evaluate(() => window.__nmtvReadReplaceLog().length)).toBe(0);
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('nmtv_live_diag')));
  expect(session.events.map((e) => e.name)).toContain('LIVE_NAVIGATION_ERROR');
});

test('Saved website address overrides packaged default for Live', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nmtv_prefs', JSON.stringify({ liveWebsiteOrigin: 'https://example.com' }));
  });
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
  const log = await page.evaluate(() => window.__nmtvReadReplaceLog());
  expect(log[0]).toBe('https://example.com/');
});

test('Restore default uses packaged start.json site when pref is empty', async ({ page }) => {
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
  const log = await page.evaluate(() => window.__nmtvReadReplaceLog());
  expect(log[0]).toBe('https://net77.cc/');
});

test('Diagnostics survive reload and open from splash', async ({ page }) => {
  await openLauncher(page);
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
  await page.reload();
  await expect(page.locator('#btn-live-diag')).toBeVisible();
  await page.locator('#btn-live-diag').click();
  await expect(page.locator('#dialog-message')).toContainText('LIVE_NAVIGATION_REQUESTED');
  await expect(page.locator('#dialog-message')).toContainText('https://net77.cc/');
});