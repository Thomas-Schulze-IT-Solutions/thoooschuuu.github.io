---
description: Add a new HTML page to the site, including nav links in all pages, DE/EN translations, sitemap entry, sync script and tests. Use when the user wants a new page or subpage.
argument-hint: "[filename.html]"
---

# Add a new page to the site

You are adding a new page to a zero-dependency static GitHub Pages site. There is no templating engine — nav, footer, and head must be manually synced across all HTML files.

## Gather input

Ask the user for whatever is not already clear from the request:
1. **Page filename** (e.g., `services.html`)
2. **German page title** for `<title>` (e.g., `Leistungen – Thomas Schulze IT Solutions`)
3. **German meta description** for `<meta name="description">`
4. **Nav link i18n key** (e.g., `nav.services`)
5. **Nav link labels** — German and English (e.g., `Leistungen` / `Services`)
6. **Brief description of the page's purpose and content**

## Steps (execute in order)

### 1. Create the new HTML file from `about.html`

Copy the existing page instead of writing the boilerplate from memory. That way the new page gets everything the current pages have (skip link, favicons, font preloads, theme script, Twitter tags):

```bash
cp about.html {{FILENAME}}
```

Then change these parts of the copy and leave the rest of the boilerplate untouched:

| Part | New value |
|------|-----------|
| `<title>`, `og:title`, `twitter:title` | German title, identical in all three |
| `<meta name="description">`, `og:description`, `twitter:description` | German description, identical in all three |
| `canonical`, both `hreflang` links (`de` and `x-default`), `og:url` | `https://thomas-schulze-it-solutions.de/{{FILENAME}}` |
| `<script type="application/ld+json">` | Replace the `ProfilePage` block with a schema.org type that fits the page (`WebPage` if unsure), with `url`, `name` and `description` of the new page |
| Content of `<main id="main-content" class="page" tabindex="-1">` | The new content; keep the `<main>` tag itself as it is |

Use the section pattern for the content:

```html
<div class="section">
  <div class="section-header">
    <span class="section-label" data-i18n="...">Label</span>
    <h1 class="section-title" data-i18n="...">Heading</h1>
    <p class="section-desc" data-i18n="...">Description</p>
  </div>
</div>
```

No `style="..."` attributes — a test rejects them. Add new styles to `css/style.css` (see AD-2 in `CLAUDE.md`).

Afterwards, search the new file for `about.html`: the only remaining match must be the nav link.

### 2. Add the nav link to ALL HTML files

Add `<li><a href="{{FILENAME}}" data-i18n="{{NAV_KEY}}">{{LABEL}}</a></li>` at the same position in the `<ul class="nav-links">` block of **every** HTML file, including the new one:
- `index.html`
- `about.html`
- `projects.html`
- `contact.html`
- `impressum.html`
- `datenschutz.html`
- `404.html`
- the new page

### 3. Register the page in the sync script

Add the filename to the `PAGES=(...)` array in `scripts/check-html-sync.sh`. Otherwise the new page is never checked.

### 4. Add i18n translation keys

In `js/i18n.js`, add keys to **both** the `en` and `de` objects:
- `{{NAV_KEY}}` — nav link text
- Every key used in a `data-i18n*` attribute on the new page

### 5. Update `sitemap.xml`

Add a `<url>` entry. `<lastmod>` is required and holds today's date:

```xml
<url>
  <loc>https://thomas-schulze-it-solutions.de/{{FILENAME}}</loc>
  <lastmod>{{TODAY as YYYY-MM-DD}}</lastmod>
  <changefreq>monthly</changefreq>
  <priority>0.7</priority>
</url>
```

### 6. Add the page to the tests

The page lists are separate per spec file. Add the new page to each of them:

| File | Where |
|------|-------|
| `tests/e2e/navigation.spec.js` | `pages` (path, title, canonical), `i18nPages` filter, `expectedUrls` (sitemap), `htmlPages` (no inline styles) |
| `tests/e2e/accessibility.spec.js` | `ALL_PAGES` |
| `tests/e2e/fonts.spec.js` | `PAGES` |
| `tests/e2e/datenschutz.spec.js` | both `pagePaths` arrays |
| `tests/unit/main.spec.js` | one more "active nav link" test |

If the page has interactive behaviour, also create a dedicated `tests/e2e/{{PAGE_NAME}}.spec.js`.

### 7. Update the docs

Add the page to the page table and repository tree in `README.md`, to the repository map in `.github/copilot-instructions.md`, and to the file list under "Manual sync required" in `CLAUDE.md`. Adjust the page counts there.

### 8. Run the HTML sync checker and tests

```bash
bash scripts/check-html-sync.sh
cd tests && npx playwright test
```

### 9. Verify in browser

Check the page in both themes (dark/light) and both languages (DE/EN), or remind the user to do so.
