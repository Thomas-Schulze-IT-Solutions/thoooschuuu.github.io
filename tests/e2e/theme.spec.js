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

test.describe('All text – contrast (AD-9)', () => {
  /**
   * Lists visible text below 4.5:1, or below 3:1 for large text as WCAG
   * defines it (24px, or 18.66px bold). The surface is put together from all
   * backgrounds behind the text; for a gradient every colour stop counts.
   * With background-clip: text the gradient is the text, not the surface.
   */
  const textBelowLimit = () => {
    const parse = css => {
      const [r, g, b, a = 1] = css.match(/[\d.]+/g).map(Number);
      return [r, g, b, a];
    };
    const blend = ([r, g, b, a], under) => [r, g, b].map((v, i) => v * a + under[i] * (1 - a));
    const luminance = rgb => {
      const [r, g, b] = rgb.map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (light + 0.05) / (dark + 0.05);
    };
    const gradientStops = style => (style.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).map(parse);
    const surfacesBehind = el => {
      if (!el) { return [[255, 255, 255]]; }
      const style = getComputedStyle(el);
      const colour = parse(style.backgroundColor);
      const under = colour[3] === 1 ? [colour.slice(0, 3)] : surfacesBehind(el.parentElement).map(s => blend(colour, s));
      const stops = gradientStops(style);
      if (stops.length === 0) { return under; }
      return under.flatMap(s => stops.map(stop => blend(stop, s)));
    };

    const opacityOf = el => (el ? Number(getComputedStyle(el).opacity) * opacityOf(el.parentElement) : 1);

    return [...document.querySelectorAll('body *')]
      .filter(el => el.checkVisibility({ opacityProperty: true }) && !['SCRIPT', 'OPTION'].includes(el.tagName)
        && [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && /[\p{L}\d]/u.test(n.data)))
      .map(el => {
        const style = getComputedStyle(el);
        const isGradientText = style.backgroundClip === 'text';
        const opacity = opacityOf(el);
        const colours = (isGradientText ? gradientStops(style) : [parse(style.color)])
          .map(([r, g, b, a]) => [r, g, b, a * opacity]);
        const surfaces = surfacesBehind(isGradientText ? el.parentElement : el);
        const lowest = Math.min(...surfaces.flatMap(s => colours.map(c => contrast(blend(c, s), s))));
        const size = parseFloat(style.fontSize);
        const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        return { lowest, limit: isLarge ? 3 : 4.5, text: `${lowest.toFixed(2)}:1 ${el.className || el.tagName}: ${el.textContent.trim().slice(0, 40)}` };
      })
      .filter(({ lowest, limit }) => lowest < limit)
      .map(({ text }) => text);
  };

  const pages = ['/index.html', '/about.html', '/projects.html', '/contact.html',
    '/impressum.html', '/datenschutz.html', '/404.html'];

  for (const theme of ['dark', 'light']) {
    for (const path of pages) {
      test(`${path} – readable in the ${theme} theme`, async ({ page }) => {
        await page.addInitScript(t => localStorage.setItem('ts_theme', t), theme);
        await page.goto(path);
        await page.waitForLoadState('domcontentloaded');
        expect(await page.evaluate(textBelowLimit)).toEqual([]);
      });
    }
  }
});
