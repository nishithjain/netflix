const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const shots = path.join(__dirname, '..', 'screenshots');

test.beforeAll(() => {
  fs.mkdirSync(shots, { recursive: true });
});

async function dismissResumeIfNeeded(page) {
  const dialog = page.locator('#dialog-overlay:not(.hidden)');
  if (await dialog.isVisible().catch(() => false)) {
    await page.locator('#dialog-cancel').click();
  }
}

test('splash → home and content banner', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto('/');
  await page.locator('#btn-demo').click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(shots, '01-home.png'), fullPage: false });
  await expect(page.locator('#app-shell')).toBeVisible();
  await expect(page.locator('#content-source-banner')).toContainText(/demo/i);
  await expect(page.locator('.hero-title')).toHaveText(/Midnight Signal/);
  expect(errors.filter((e) => !/favicon/i.test(e))).toEqual([]);
});

test('navigation screens', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-demo').click();
  await page.waitForTimeout(1600);
  for (const nav of ['movies', 'series', 'search', 'mylist', 'settings']) {
    await page.locator(`.tv-nav-btn[data-nav="${nav}"]`).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(shots, `02-${nav}.png`) });
  }
});

test('demo video playback', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-demo').click();
  await page.waitForTimeout(1600);
  await page.locator('[data-action="play"][data-id="demo-hero-1"]').click();
  await page.waitForTimeout(400);
  await dismissResumeIfNeeded(page);
  await page.waitForTimeout(400);
  await expect(page.locator('#screen-player')).toBeVisible({ timeout: 15000 });
  const video = page.locator('#html5-video');
  await expect.poll(async () => video.evaluate((v) => !v.paused && v.currentTime > 0.2), {
    timeout: 20000
  }).toBeTruthy();
  await page.screenshot({ path: path.join(shots, '03-player-playing.png') });
  await expect(page.locator('#player-source-badge')).toHaveText('DEMO');
});

test('search and my list', async ({ page }) => {
  await page.goto('/');
  await page.locator('#btn-demo').click();
  await page.waitForTimeout(1600);
  await page.locator('.tv-nav-btn[data-nav="search"]').click();
  await page.fill('#search-input', 'Bunny');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shots, '04-search.png') });
  await page.locator('.tv-nav-btn[data-nav="home"]').click();
  await page.locator('[data-action="detail"][data-id="demo-hero-1"]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-action="mylist"]').click();
  await page.locator('.tv-nav-btn[data-nav="mylist"]').click();
  await page.screenshot({ path: path.join(shots, '05-mylist.png') });
});