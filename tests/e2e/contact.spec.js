// @ts-check
/**
 * Contact page tests.
 *
 * Verifies the contact form elements are present, labels translate correctly,
 * and the mailto: handler is wired: required fields, subject and body of the
 * message, and the way back to the form.
 */
const { test, expect } = require('@playwright/test');

test.describe('Contact page – structure', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('ts_lang'));
    await page.goto('/contact.html');
    await page.waitForLoadState('domcontentloaded');
  });

  test('contact form is present', async ({ page }) => {
    await expect(page.locator('#contactForm')).toBeAttached();
  });

  test('name input is present', async ({ page }) => {
    await expect(page.locator('[name="name"]')).toBeAttached();
  });

  test('email input is present', async ({ page }) => {
    await expect(page.locator('[name="_replyto"]')).toBeAttached();
  });

  test('subject select is present', async ({ page }) => {
    await expect(page.locator('[name="subject"]')).toBeAttached();
  });

  test('message textarea is present', async ({ page }) => {
    await expect(page.locator('[name="message"]')).toBeAttached();
  });

  test('submit button is present', async ({ page }) => {
    await expect(page.locator('#contactForm button[type="submit"]')).toBeAttached();
  });

  test('#formSuccess is hidden initially', async ({ page }) => {
    const display = await page.locator('#formSuccess').evaluate(
      el => getComputedStyle(el).display
    );
    expect(display).toBe('none');
  });

  test('subject dropdown has translated options in German', async ({ page }) => {
    const options = await page.locator('[name="subject"] option').all();
    const texts = await Promise.all(options.map(o => o.textContent()));
    const hasGerman = texts.some(t => t?.includes('Projektanfrage') || t?.includes('Thema auswählen'));
    expect(hasGerman).toBe(true);
  });

  test('subject dropdown options switch to English', async ({ page }) => {
    await page.evaluate(() => window.i18n.setLanguage('en'));
    const options = await page.locator('[name="subject"] option').all();
    const texts = await Promise.all(options.map(o => o.textContent()));
    const hasEnglish = texts.some(t => t?.includes('Project Inquiry') || t?.includes('Select a topic'));
    expect(hasEnglish).toBe(true);
  });
});

test.describe('Contact form – label accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('ts_lang'));
    await page.goto('/contact.html');
    await page.waitForLoadState('domcontentloaded');
  });

  test('name label is present and associated with input', async ({ page }) => {
    await expect(page.getByLabel('Name').first()).toBeAttached();
  });

  test('email label is present and associated with input', async ({ page }) => {
    await expect(page.getByLabel('E-Mail')).toBeAttached();
  });

  test('subject label is present and associated with select', async ({ page }) => {
    await expect(page.getByLabel('Betreff')).toBeAttached();
  });

  test('message label is present and associated with textarea', async ({ page }) => {
    await expect(page.getByLabel('Nachricht')).toBeAttached();
  });

  test('labels translate to English', async ({ page }) => {
    await page.evaluate(() => window.i18n.setLanguage('en'));
    await expect(page.getByLabel('Email')).toBeAttached();
    await expect(page.getByLabel('Subject')).toBeAttached();
    await expect(page.getByLabel('Message')).toBeAttached();
  });
});

test.describe('Contact page – form submit handler', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('ts_lang'));
    await page.goto('/contact.html');
    await page.waitForLoadState('domcontentloaded');
  });

  test('form hides after submit (proves e.preventDefault() and handler run)', async ({ page }) => {
    await page.fill('[name="name"]', 'Test User');
    await page.fill('[name="_replyto"]', 'test@example.com');
    await page.selectOption('[name="subject"]', { index: 1 });
    await page.fill('[name="message"]', 'Hello, this is a regression test.');

    await page.evaluate(() => {
      document.getElementById('contactForm').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    const display = await page.locator('#contactForm').evaluate(el => el.style.display);
    expect(display).toBe('none');
  });

  /** Records the mailto: URL the page navigates to; no email client opens in the test browser. */
  async function recordMailto(page) {
    await page.evaluate(() => {
      window.navigation.addEventListener('navigate', e => { window.mailtoUrl = e.destination.url; });
    });
    return async () => {
      const url = await page.evaluate(() => window.mailtoUrl ?? null);
      return url && new URL(url);
    };
  }

  async function fillRequiredFields(page) {
    await page.fill('[name="name"]', 'Test User');
    await page.fill('[name="_replyto"]', 'test@example.com');
    await page.fill('[name="message"]', 'Erste Zeile\nZweite Zeile & mehr');
  }

  const submit = page => page.click('#contactForm button[type="submit"]');

  test('message carries the fields and the subject as shown in German', async ({ page }) => {
    const mailto = await recordMailto(page);
    await fillRequiredFields(page);
    await page.selectOption('[name="subject"]', 'Project Inquiry');
    await submit(page);

    const url = await mailto();
    expect(url.pathname).toBe('info@thomas-schulze-it-solutions.de');
    expect(url.searchParams.get('subject')).toBe('Projektanfrage');
    expect(url.searchParams.get('body')).toBe(
      'Name: Test User\nE-Mail: test@example.com\n\nErste Zeile\nZweite Zeile & mehr'
    );
  });

  test('subject follows the language of the page', async ({ page }) => {
    const mailto = await recordMailto(page);
    await page.evaluate(() => window.i18n.setLanguage('en'));
    await fillRequiredFields(page);
    await page.selectOption('[name="subject"]', 'Project Inquiry');
    await submit(page);
    expect((await mailto()).searchParams.get('subject')).toBe('Project Inquiry');
  });

  for (const [lang, subject] of [['de', 'Kontaktanfrage'], ['en', 'Contact Request']]) {
    test(`without a chosen topic the subject is neutral, not the prompt (${lang})`, async ({ page }) => {
      const mailto = await recordMailto(page);
      await page.evaluate(l => window.i18n.setLanguage(l), lang);
      await fillRequiredFields(page);
      await submit(page);
      expect((await mailto()).searchParams.get('subject')).toBe(subject);
    });
  }

  for (const [field, value] of [
    ['name', ''], ['name', '   '],
    ['_replyto', ''], ['_replyto', 'keine-adresse'],
    ['message', ''], ['message', ' \n '],
  ]) {
    test(`${field} = ${JSON.stringify(value)} is rejected and nothing is sent`, async ({ page }) => {
      const mailto = await recordMailto(page);
      await fillRequiredFields(page);
      await page.fill(`[name="${field}"]`, value);
      await submit(page);

      await expect(page.locator('#contactForm')).toBeVisible();
      await expect(page.locator('#formSuccess')).toBeHidden();
      await expect(page.locator(`[name="${field}"]`)).toBeFocused();
      expect(await mailto()).toBeNull();
    });
  }

  test('panel after submitting names the address and leads back to the filled form', async ({ page }) => {
    await fillRequiredFields(page);
    await submit(page);

    const panel = page.locator('#formSuccess');
    await expect(panel).toBeVisible();
    await expect(panel).toBeFocused();
    await expect(panel.locator('a[href="mailto:info@thomas-schulze-it-solutions.de"]')).toBeVisible();

    await panel.getByRole('button', { name: 'Zurück zum Formular' }).click();
    await expect(panel).toBeHidden();
    await expect(page.locator('#contactForm')).toBeVisible();
    await expect(page.locator('[name="name"]')).toHaveValue('Test User');
    await expect(page.locator('[name="message"]')).toHaveValue('Erste Zeile\nZweite Zeile & mehr');
  });

  test('contact page has a visible email link', async ({ page }) => {
    const mailLinks = page.locator('a[href^="mailto:"]');
    await expect(mailLinks.first()).toBeVisible();
  });
});
