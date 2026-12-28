const { test, expect } = require('@playwright/test');

const go = async (page, sequence) => {
  for (const key of sequence.split(' ')) {
    if (/^\d+$/.test(key)) {
      await page.evaluate(code => {
        document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: code, bubbles: true, cancelable: true }));
      }, Number(key));
    } else {
      await page.keyboard.press(({ R: 'ArrowRight', D: 'ArrowDown', U: 'ArrowUp', L: 'ArrowLeft', OK: 'Enter' })[key] || key);
    }
  }
};

const focused = (page, selector) => expect(page.locator(selector).first()).toBeFocused({ timeout: 3000 });

test.describe('Options menu', () => {
  test('Menu key opens items, guides and Settings work from splash', async ({ page }) => {
    await page.goto('/');
    await focused(page, '#btn-demo');
    await go(page, '18');
    await expect(page.locator('#options-menu')).toBeVisible();
    await focused(page, '#options-menu [data-option="user-guide"]');

    await go(page, 'OK');
    await expect(page.locator('#dialog-title')).toHaveText('User guide');
    await expect(page.locator('#dialog-message')).toContainText('directional pad');
    await go(page, '10009');

    await go(page, '18 D OK');
    await expect(page.locator('#dialog-title')).toHaveText('Connection Guide');
    await expect(page.locator('#dialog-message')).toContainText('internet connection');
    await go(page, '10009');

    await go(page, '18 D D OK');
    await expect(page.locator('#screen-settings')).toBeVisible();
    await expect(page.locator('#screen-settings h1')).toHaveText('Settings');
    await go(page, '10009');
    await expect(page.locator('#screen-splash')).toBeVisible();
    await focused(page, '#btn-demo');
  });

  test('Back closes the menu; Space activates an option', async ({ page }) => {
    await page.goto('/');
    await focused(page, '#btn-demo');
    await go(page, '18');
    await focused(page, '#options-menu [data-option="user-guide"]');
    await go(page, '10009');
    await expect(page.locator('#options-menu')).toBeHidden();
    await focused(page, '#btn-demo');

    await go(page, '18 D');
    await focused(page, '#options-menu [data-option="connection-guide"]');
    await page.keyboard.press(' ');
    await expect(page.locator('#dialog-title')).toHaveText('Connection Guide');
  });

  test('Settings from options inside demo returns to home on Back', async ({ page }) => {
    await page.goto('/');
    await focused(page, '#btn-demo');
    await go(page, 'OK');
    await focused(page, '.hero [data-action=play]');
    await go(page, '18 D D OK');
    await expect(page.locator('#screen-settings')).toBeVisible();
    await go(page, '10009');
    await focused(page, '.hero [data-action=play]');
  });
});