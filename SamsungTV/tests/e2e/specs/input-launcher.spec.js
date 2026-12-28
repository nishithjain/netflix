const { test, expect } = require('@playwright/test');

test('launcher opens Settings and Input diagnostics, and demo Back returns', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#splash-version')).toHaveText('NetMirror TV 1.3.1 | Mouse Enabled');
  await expect(page.locator('#btn-settings')).toBeVisible();
  await expect(page.locator('#btn-input-diag')).toBeVisible();
  await page.locator('#btn-settings').click();
  await expect(page.locator('#screen-settings')).toBeVisible();
  await expect(page.locator('[data-setting=liveHandoffMode]')).toContainText('Full page');
  await page.locator('[data-setting=liveHandoffMode]').click();
  await page.locator('[data-setting=liveHandoffMode]').click();
  await expect(page.locator('[data-setting=liveHandoffMode]')).toContainText('Samsung Internet');
  await expect(page.locator('#settings-live-host')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-settings')).toBeFocused();
  await page.locator('#live-host').fill('example.com');
  await page.locator('#btn-save-host').click();
  await expect.poll(() => page.evaluate(() => NetMirrorTV.Storage.getPrefs().liveWebsiteOrigin)).toBe('https://example.com');
  await page.locator('#btn-input-diag').click();
  await expect(page.locator('#screen-input-diag')).toBeVisible();
  await expect(page.locator('#diag-status')).toContainText('NOT TESTED');
  await page.locator('#diag-email').evaluate(function (el) {
    el.focus();
    el.value = 'viewer@example.com';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#diag-email')).toHaveValue('viewer@example.com');
  await expect(page.locator('#diag-status')).not.toContainText('viewer@example.com');
  await page.locator('#diag-button').click();
  await expect(page.locator('#diag-button')).toContainText('1');
  await expect(page.locator('#diag-status')).toContainText('PASS');
  await page.locator('[data-action=diag-home]').click();
  await expect(page.locator('#btn-demo')).toBeVisible();
  await page.locator('#btn-demo').click();
  await expect(page.locator('.hero [data-action=play]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#btn-demo')).toBeFocused();
});

test('selected live handoff mode persists', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => NetMirrorTV.Storage.updatePrefs({ liveHandoffMode: 'browser' }));
  await page.reload();
  const mode = await page.evaluate(() => NetMirrorTV.Storage.getPrefs().liveHandoffMode);
  expect(mode).toBe('browser');
});
