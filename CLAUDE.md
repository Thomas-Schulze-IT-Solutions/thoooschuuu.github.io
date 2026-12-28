# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

A **zero-dependency static GitHub Pages site** for Thomas Schulze IT Solutions. No framework, no build system, no bundler — every file is served directly to the browser as-is.

**Live URL:** `https://thomas-schulze-it-solutions.de`

This file is the short version. `.github/copilot-instructions.md` holds the full reasoning behind each architecture decision (AD-1 to AD-12), the design tokens, the project card markup and a "What to change and where" table. It is not loaded automatically — read the relevant section before changing colours, the contact form or the project renderer.

---

## Commands

### Serve locally

```bash
# From the repository root
python3 -m http.server 3000
# → open http://localhost:3000
```

### Run tests

```bash
cd tests
npm install                                  # first time only
npx playwright install --with-deps chromium  # first time only

npx playwright test                          # run all tests
npx playwright test e2e/projects.spec.js     # run a single spec
npx playwright test --headed                 # with visible browser
```

Tests run against the locally served site (`python3 -m http.server`). The Playwright config starts this server automatically, on a port derived from the checkout path so that parallel git worktrees never test each other's files (override: `TEST_PORT`). A new worktree has no `tests/node_modules` — run `npm install` there first. After a Playwright update, run `npm install` and `npx playwright install chromium` again, both inside `tests/`: from any other directory `npx` picks a different Playwright version and downloads the wrong browser.

### CI

`.github/workflows/tests.yml` runs the nav/footer sync check and the full Playwright suite on every PR to `main` and every push to `main`.

---

## Architecture

### Zero dependencies (AD-1)

The site itself has **no npm packages** — `tests/package.json` and `tests/node_modules/` are test-only and never loaded by the browser. Never add a frontend framework, build tool, or bundler.

### Two JS files, strict load order (AD-3)

1. **`js/i18n.js`** — loads first; provides `window.i18n` with `t()`, `setLanguage()`, and `data-i18n*` rendering; also holds all project data (`projectsData.en` / `projectsData.de`).
2. **`js/main.js`** — loads second; consumes `window.i18n`; handles theme toggle, active nav link, hamburger menu, and contact form.

Both are plain `<script>` tags at the end of `<body>`. **Never add `defer`/`async`, swap order, or add a third JS file** — extend the existing files instead.

- Guard every DOM query with `if (element)` — both scripts run on every page.
- All `localStorage` keys use the `ts_` prefix: `ts_theme`, `ts_lang`. Any new persisted value must follow this.
- Use IIFEs for self-contained features; simple top-level `const` declarations are fine for module-level variables.

### Flash-free theme detection (AD-5)

Each page's `<head>` contains a tiny synchronous inline `<script>` that reads `localStorage` and sets `data-theme` on `<html>` *before* the stylesheet loads. Never move it to an external file. Valid values: `"dark"` (default), `"light"`.

### i18n (AD-6)

All translations live in `js/i18n.js`. Default language is `de`. Every user-visible string must have a `data-i18n`, `data-i18n-html`, or `data-i18n-placeholder` attribute and matching keys in **both** `en` and `de` objects.

**Exception:** `impressum.html` and `datenschutz.html` are intentionally German-only legal documents — do not add `data-i18n` attributes to their content.

### Projects rendered from JS data (AD-7)

`projects.html` contains only an empty `<div id="projectsGrid">`. Never add `<article class="project-card">` directly to the HTML. To add/edit a project, edit both `projectsData.en` and `projectsData.de` in `js/i18n.js`. Each project needs the same UUID `id` in both arrays. Projects are auto-sorted by `startDate` descending.

- `domains` is required and drives the area filter. Use only values from `domainFilterOrder`, in English in both arrays. It is not the same as `customerDomain`, the industry label on the card.
- New `customerDomain` → add it to `domainIcons`. New technology that belongs to a group → add it to `filterGroups`.

### Single shared stylesheet (AD-2)

All CSS lives in `css/style.css`. Never create page-specific stylesheets or use `style="..."` attributes in HTML (a test rejects them). Always use CSS custom properties from `:root`; never hard-code colour hex values. Add new component styles in a new labelled section **before** `/* ===== Responsive ===== */`. Breakpoints: `768px` and `480px`.

### Contrast and accessibility (AD-9)

Text needs a contrast of at least 4.5:1 in **both** themes. When changing `--accent` or `--primary` in `:root`, also check the overrides in `html[data-theme="light"]`. Every page starts with a skip link (`<a href="#main-content" class="skip-link">`) as its first focusable element, pointing to `<main id="main-content" tabindex="-1">`.

### SEO (AD-12)

All six indexed pages (everything except `404.html`) carry canonical, OG tags, `og:locale=de_DE`, `twitter:*` tags matching the OG values, and `hreflang` links: `de` plus `x-default` on the bilingual pages, only `de` on the two legal pages. **`<title>`, `<meta name="description">`, `og:title`, and `og:description` must be in German only** — even with the DE/EN runtime toggle, search engines index static HTML. JSON-LD lives in `index.html` (Person and ProfessionalService), `about.html`, `projects.html` and `contact.html`; update all of them when contact details change. `sitemap.xml` lists all six pages with a required `<lastmod>`; update it when pages are added, removed or changed.

### No external fonts (AD-4)

Arimo is self-hosted in `fonts/*.woff2`. Never add a `<link>` to Google Fonts or any external font CDN (GDPR requirement). Every page preloads exactly the 400 and 700 normal weights, never the italics.

### Inline SVG icons (AD-10)

UI icons are inline `<svg>` with `currentColor`. Never introduce an icon font. Decorative SVGs get `aria-hidden="true"`; interactive ones get `aria-label`.

---

## Manual sync required (no templating)

`<nav>` and `<footer>` blocks are duplicated across all seven HTML files (`index.html`, `about.html`, `projects.html`, `contact.html`, `impressum.html`, `datenschutz.html`, `404.html`). When adding a nav link, page, or footer entry, update **all seven files** manually. `sitemap.xml` must also be updated when pages are added/removed, and a new page belongs in the `PAGES` array of `scripts/check-html-sync.sh`.

The favicon links, the theme script and the font preloads in `<head>` are duplicated in all seven files as well. The sync script does not compare those; `navigation.spec.js` and `fonts.spec.js` do.

---

## Testing rules

Always add or update tests when making changes:

| Change | Test to add/update |
|--------|--------------------|
| New JS behaviour / `window.i18n` feature | `tests/unit/i18n.spec.js` or `tests/unit/main.spec.js` |
| New `localStorage` key | Add to `tests/e2e/datenschutz.spec.js` permitted set **and** update `datenschutz.html` |
| New page | Page lists in `navigation`, `accessibility`, `fonts` and `datenschutz.spec.js` (`/add-page` names each one) |
| New UI component | Dedicated `tests/e2e/*.spec.js` |
| Project data, cards or filters | `tests/e2e/projects.spec.js` |
| New third-party resource | Update `tests/e2e/datenschutz.spec.js` compliance guards + `datenschutz.html` |
| SEO / page rename | Update `sitemap.xml`, canonical/OG tags, and assertions in `tests/e2e/navigation.spec.js` |

The `tests/e2e/datenschutz.spec.js` compliance guardrails enforce: no cookies, only `ts_theme`/`ts_lang` in `localStorage`, no external font CDN, no tracking scripts. Never skip or delete a failing test.

---

## Hooks (`.claude/settings.json`)

One hook fires automatically before Claude runs `git commit`:

1. **PreToolUse** — `.claude/hooks/pre-commit-html-sync.sh` runs `scripts/check-html-sync.sh` in the checkout being committed. **Blocks** the commit if nav or footer links are out of sync across the 7 HTML pages, and shows Claude which page differs.

When editing hooks: `if` belongs on the individual hook, not next to `matcher`; only exit code `2` blocks; and in a worktree the hook may start in another checkout, so take `cwd` from its JSON input. Commits made outside Claude Code skip the hook; CI runs the same script.

Tests are run manually (see "Run tests" above) or via CI on every PR.

---

## Custom slash commands (`.claude/commands/`)

| Command | What it does |
|---------|-------------|
| `/add-page` | Interactive wizard: creates a new HTML page, updates all 7 existing files with nav links, adds i18n keys, sitemap entry, and tests |
| `/add-project` | Interactive wizard: prompts for project details in groups, adds both EN and DE entries to `projectsData` in `js/i18n.js`, handles `domainIcons` and filters |
| `/start-feature` | Creates a feature branch from the latest `origin/main` |
| `/implement-issue` | Plans a GitHub issue, implements it in atomic commits, opens a PR |
| `/review-pr` | Works through Copilot review comments on a PR |

The last three push or change branches, so only the user can start them.

---

## Agent patterns for cross-cutting changes

When a change touches multiple independent files (new page, new nav link, SEO update), use **parallel agents** to avoid missing a file:

- **Agent 1:** Update all HTML files with nav/footer changes
- **Agent 2:** Update `sitemap.xml` and SEO tags
- **Agent 3:** Write/update the corresponding Playwright tests

This mitigates the biggest risk in this repo: forgetting to update one of the 7 manually-synced HTML files. The pre-commit HTML sync hook provides a safety net.
