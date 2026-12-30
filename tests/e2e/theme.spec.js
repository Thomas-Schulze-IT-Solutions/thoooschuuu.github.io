// @ts-check
/**
 * Theme toggle UI tests.
 *
 * Verifies the dark/light theme toggle behaviour on all pages:
 * - The inline head script sets data-theme before the page is interactive.
 * - The toggle button flips the theme.
 * - The preference persists across navigation.
 */
const { test, expect } = require('@playwright/test');

test.describe('Theme toggle', () => {
  test.beforeEach(async ({ page }) => {
    // Start each test with no stored preference so the behaviour is predictable
    await page.addInitScript(() => localStorage.removeItem('ts_theme'));
    await page.goto('/index.html');
    await page.waitForLoadState('domcontentloaded');
  });

  test('data-theme attribute is set on <html> before DOMContentLoaded', async ({ page }) => {
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(['dark', 'light']).toContain(theme);
  });

  test('clicking the theme toggle changes data-theme', async ({ page }) => {
    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.click('#themeToggle');
    const after = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(after).not.toBe(before);
  });

  test('clicking twice returns to original theme', async ({ page }) => {
    const original = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.click('#themeToggle');
    await page.click('#themeToggle');
    const restored = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(restored).toBe(original);
  });

  test('theme choice persists after navigating to another page', async ({ page }) => {
    // Switch to a known theme
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('ts_theme', 'light');
    });
    await page.goto('/about.html');
    await page.waitForLoadState('domcontentloaded');
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(theme).toBe('light');
  });

  test('stored "light" theme is applied on page load', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts_theme', 'light'));
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(theme).toBe('light');
  });

  test('stored "dark" theme is applied on page load', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts_theme', 'dark'));
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(theme).toBe('dark');
  });
});

test.describe('Primary button – contrast (AD-9)', () => {
  /** Lowest WCAG contrast between the text of the element and any colour stop of its gradient. */
  const lowestContrast = el => {
    const style = getComputedStyle(el);
    const rgb = css => css.match(/[\d.]+/g).slice(0, 3).map(Number);
    const luminance = css => {
      const [r, g, b] = rgb(css).map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const text = luminance(style.color);
    const stops = style.backgroundImage.match(/rgba?\([^)]+\)/g) ?? [];
    if (stops.length === 0) { return 0; }
    return Math.min(...stops.map(stop => {
      const surface = luminance(stop);
      return (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
    }));
  };

  for (const theme of ['dark', 'light']) {
    for (const path of ['/index.html', '/about.html', '/projects.html', '/contact.html', '/404.html']) {
      test(`${path} – at least 4.5:1 in the ${theme} theme, also on hover`, async ({ page }) => {
        await page.addInitScript(t => localStorage.setItem('ts_theme', t), theme);
        await page.goto(path);
        const button = page.locator('main .btn-primary').first();
        expect(await button.evaluate(lowestContrast)).toBeGreaterThanOrEqual(4.5);

        await button.hover();
        await button.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
        expect(await button.evaluate(lowestContrast)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
