// Simulated browser tests for Phase 2 iframe shell and navigation POC pages.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const KEY = 'nmtv_test_replace_log';
    window.__nmtvReadReplaceLog = () => {
      try { return JSON.parse(localStorage.getItem(KEY) || '[]'); }
      catch (_) { return []; }
    };
    window.__NMTV_TEST_LIVE_REPLACE__ = (url) => {
      const next = window.__nmtvReadReplaceLog().concat(String(url));
      localStorage.setItem(KEY, JSON.stringify(next));
    };
  });
});

async function openLauncher(page) {
  await page.goto('/');
  await expect(page.locator('#btn-demo')).toBeVisible();
}

async function acceptLive(page) {
  await page.locator('#btn-live').click();
  await page.locator('#dialog-confirm').click();
}

test('Default Live handoff still uses location.replace seam', async ({ page }) => {
  await openLauncher(page);
  await acceptLive(page);
  const log = await page.evaluate(() => window.__nmtvReadReplaceLog && window.__nmtvReadReplaceLog());
  expect(log && log.length).toBeGreaterThan(0);
  expect(log[0]).toMatch(/net77\.cc/);
});

test('Iframe shell POC keeps widget document and loads harness', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nmtv_prefs', JSON.stringify({ liveHandoffMode: 'shell' }));
    window.__NMTV_TEST_SHELL_ENTRY__ = 'http://127.0.0.1:8765/assets/poc/harness.html';
  });
  await openLauncher(page);
  await acceptLive(page);
  await expect(page.locator('#screen-live-shell')).not.toHaveClass(/hidden/);
  const frame = page.frameLocator('#live-shell-frame');
  await expect(frame.locator('h1')).toContainText('Controlled navigation POC');
  const replaceLog = await page.evaluate(() => (window.__nmtvReadReplaceLog ? window.__nmtvReadReplaceLog().length : 0));
  expect(replaceLog).toBe(0);
});

test('Shell sandbox blocks top-level break-out (simulated)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nmtv_prefs', JSON.stringify({ liveHandoffMode: 'shell', liveShellSandbox: true }));
    window.__NMTV_TEST_SHELL_ENTRY__ = 'http://127.0.0.1:8765/assets/poc/harness.html';
  });
  await openLauncher(page);
  await acceptLive(page);
  const frame = page.frameLocator('#live-shell-frame');
  const events = [];
  page.on('console', (msg) => events.push(msg.text()));
  await frame.locator('#btn-top').click();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/127\.0\.0\.1:8765\//);
  const diag = await page.evaluate(() => JSON.parse(localStorage.getItem('nmtv_live_diag') || '{}'));
  const names = (diag.events || []).map((e) => e.name);
  expect(names).toContain('LIVE_SHELL_REQUESTED');
});

test('Navigation policy still blocks shell launch to advertisement host', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nmtv_prefs', JSON.stringify({
      liveHandoffMode: 'shell',
      liveWebsiteOrigin: 'https://1xbet.com/'
    }));
  });
  await openLauncher(page);
  await acceptLive(page);
  await expect(page.locator('#global-toast')).toContainText('blocked');
  await expect(page.locator('#screen-live-shell')).toHaveClass(/hidden/);
});