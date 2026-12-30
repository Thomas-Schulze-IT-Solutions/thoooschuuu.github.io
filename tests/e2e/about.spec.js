// @ts-check
/**
 * About page tests.
 *
 * Verifies the grouped skills and that the skills named to visitors and to
 * search engines (JSON-LD) stay in line.
 */
const { test, expect } = require('@playwright/test');

const GROUPS = {
  de: ['Backend und Architektur', 'Frontend und Desktop', 'Cloud und DevOps', 'KI-gestützte Entwicklung', 'Zusammenarbeit'],
  en: ['Backend & Architecture', 'Frontend & Desktop', 'Cloud & DevOps', 'AI-Assisted Development', 'Collaboration'],
};

test.describe('About page – skills', () => {
  for (const lang of /** @type {const} */ (['de', 'en'])) {
    test(`skills are grouped under translated headings (${lang})`, async ({ page }) => {
      await page.addInitScript(l => localStorage.setItem('ts_lang', l), lang);
      await page.goto('/about.html');
      await expect(page.locator('.skills-group-title')).toHaveText(GROUPS[lang]);
    });
  }

  test('every group has at least one skill and no skill is listed twice', async ({ page }) => {
    await page.goto('/about.html');
    const grids = page.locator('.skills-group-title + .skills-grid');
    await expect(grids).toHaveCount(GROUPS.de.length);
    for (const grid of await grids.all()) {
      expect(await grid.locator('.skill-chip').count()).toBeGreaterThan(0);
    }
    const skills = (await page.locator('.skill-chip').allInnerTexts()).map(s => s.trim());
    expect(new Set(skills).size).toBe(skills.length);
  });

  test('DevOps and AI skills are listed and translated', async ({ page }) => {
    await page.goto('/about.html');
    const skill = name => page.locator('.skill-chip').getByText(name, { exact: true });
    for (const name of ['Azure DevOps', 'YAML- und Classic-Pipelines', 'Docker', 'Agentic Coding', 'GitHub Copilot', 'Claude Code', 'MCP-Server']) {
      await expect(skill(name)).toBeVisible();
    }
    await page.evaluate(() => window.i18n.setLanguage('en'));
    await expect(skill('YAML & Classic Pipelines')).toBeVisible();
    await expect(skill('MCP Servers')).toBeVisible();
  });

  test('JSON-LD names the same skills on the start page and the about page', async ({ page }) => {
    const knowsAbout = async path => {
      await page.goto(path);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      return blocks.map(b => JSON.parse(b)).map(b => b.knowsAbout ?? b.mainEntity?.knowsAbout).find(Boolean);
    };
    const start = await knowsAbout('/index.html');
    expect(start).toEqual(expect.arrayContaining(['Azure DevOps', 'Agentic Coding']));
    expect(await knowsAbout('/about.html')).toEqual(start);
  });
});
