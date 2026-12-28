import { expect, test } from '@playwright/test';
// Web CV and print CV (CV questions and briefs, Lea 23.12.2026).
const web = {
  de: {
    headings: [
      'Profil',
      'Skills und Tools',
      'Ausgewählte Projekte',
      'Berufserfahrung',
      'Ausbildung',
      'Vorträge und Community',
      'Sprachen',
      'Kund*innen (Auswahl)',
    ],
    print: 'Als PDF drucken',
  },
  en: {
    headings: [
      'Profile',
      'Skills and tools',
      'Selected projects',
      'Experience',
      'Education',
      'Talks and community',
      'Languages',
      'Clients (selection)',
    ],
    print: 'Print as PDF',
  },
};
// Order of Lea's print layout (Figma, direction D, 24.12.2026): page 1 up to the core skills,
// page 2 from the talks.
const print = {
  de: [
    'Profil',
    'Berufserfahrung',
    'Ausbildung',
    'Kern-Kenntnisse',
    'Vorträge',
    'Ausgewählte Projekte',
    'Weitere Kenntnisse',
  ],
  en: [
    'Profile',
    'Experience',
    'Education',
    'Core skills',
    'Talks',
    'Selected projects',
    'Further skills',
  ],
};
const phone = /(\+49|\b0\d{3,4})[\s/-]?\d{3,}/;
const slugs = ['db-design-system', 'working-with-ai', 'stihl-direct'];

for (const locale of ['de', 'en'] as const) {
  test(`web CV follows the web brief (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/cv/`);
    const cv = page.locator('.cv');
    await expect(cv.locator('h2')).toHaveText(web[locale].headings);
    // DB Design System: one project with a linked sub-point per chapter; STIHL direct
    // separate (Lea, 24.12.2026).
    await expect(cv.locator('#projects .cv__list > li')).toHaveCount(2);
    await expect(cv.locator('#projects .cv__list > li').first().locator('h3')).toHaveText(
      'DB Design System',
    );
    await expect(cv.locator('#projects .cv__chapters > li')).toHaveCount(2);
    const projects = cv.locator('#projects a');
    await expect(projects).toHaveCount(3);
    for (const [i, slug] of slugs.entries()) {
      await expect(projects.nth(i)).toHaveAttribute('href', `/${locale}/work/${slug}/`);
    }
    // Role with "Design System Specialist", contact line with decorative icons and text.
    await expect(cv.locator('.cv__role')).toHaveText(
      'Senior Design Engineer · Design System Specialist',
    );
    const contact = cv.locator('.cv__contact');
    await expect(contact.locator('svg')).toHaveCount(4);
    for (const svg of await contact.locator('svg').all()) {
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
    // Round 4 (Lea, 24.12.2026): region instead of Wiesbaden, no portfolio link, e-mail
    // assembled by the script.
    await expect(contact.locator('li').first()).toHaveText(
      locale === 'de' ? 'Frankfurt/Rhein-Main' : 'Frankfurt/Rhine-Main',
    );
    await expect(contact).not.toContainText('Wiesbaden');
    await expect(
      contact.getByRole('link', { name: 'lea-perchermeier.de', exact: true }),
    ).toHaveCount(0);
    await expect(contact.getByRole('link', { name: 'hallo@lea-perchermeier.de' })).toHaveAttribute(
      'href',
      'mailto:hallo@lea-perchermeier.de',
    );
    // Same terse style without the first person in the multi-line entries.
    const lines = (await cv.locator('#projects p, #experience .cv__summary').allInnerTexts()).join(
      ' ',
    );
    expect(lines).not.toMatch(locale === 'de' ? /\b(ich|mein|meine)\b/i : /\b(I|my)\b/);
    await expect(cv.locator('#clients')).toContainText('Panasonic');
    await expect(cv.getByRole('link', { name: web[locale].print })).toHaveAttribute(
      'href',
      `/${locale}/print-cv/`,
    );
    const text = (await cv.innerText()).replace(/\s+/g, ' ');
    expect(text).not.toMatch(/Weiterbildung|Further training/);
    expect(text).not.toMatch(phone);
    // Follow-up decisions (Lea, 24.12.2026).
    await expect(cv.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/lea-perchermeier/',
    );
    expect(text).toContain(locale === 'de' ? 'Fließend (B2/C1)' : 'Fluent (B2/C1)');
    expect(text).toContain('2006–2022');
    expect(text).not.toMatch(/Trainee|Praktikum|internship|Ting Camp/);
    // Launch in January 2027 (Lea, 24.12.2026): the DB role is closed, the positioning has no
    // home greeting.
    expect(text).toContain('2022–2026');
    // Job and role split (Lea, 26.12.2026): the job since 2022, the role 2022–2026.
    expect(text).toContain(locale === 'de' ? 'seit 2022' : 'since 2022');
    expect(text).toContain('Senior UX Design Manager');
    expect(text).not.toMatch(/2022–heute|2022–present|Ich bin Lea|I'm Lea/);
    // One internal entry: no "DB-intern" sub-list.
    await expect(cv.locator('#talks h3')).toHaveCount(0);
    await expect(cv.locator('#talks')).toContainText(
      locale === 'de'
        ? 'DB-interne Vorträge zum DB Design System'
        : 'DB-internal talks on the DB Design System',
    );
    // No divider lines between sections (Lea's design rules).
    const borders = await cv
      .locator('.cv__section')
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).borderTopWidth));
    expect(borders.every((width) => width === '0px')).toBe(true);
  });

  test(`print CV is one column, text only, two A4 pages (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/print-cv/`);
    const main = page.locator('.print-cv');
    await expect(main.locator('h2')).toHaveText(print[locale]);
    await expect(page.locator('main img, main table, main .skill-chip')).toHaveCount(0);
    // The only graphics: one decorative icon per contact link, next to its text (direction D).
    await expect(main.locator('svg')).toHaveCount(3);
    await expect(main.locator('.print-cv__links a > svg[aria-hidden="true"]')).toHaveCount(3);
    const text = (await main.innerText()).replace(/\s+/g, ' ');
    expect(text).not.toContain('Ting Camp');
    expect(text).not.toMatch(/Weiterbildung|Further training/);
    // No soft skills in the print CV (Q45 A).
    const skills = await page.locator('section[aria-labelledby="print-skills"]').innerText();
    expect(skills).not.toMatch(/Soft Skills|Zusammenarbeit|Collaboration|Ganzheitlich|Holistic/);
    expect(text).not.toMatch(phone);
    // Follow-up decisions (Lea, 24.12.2026): LinkedIn as visible text, B2/C1, no
    // internships or traineeship, chapter 2 figures with the estimate marked, no ~50 %.
    expect(text).toContain('linkedin.com/in/lea-perchermeier');
    expect(text).toContain(locale === 'de' ? 'Fließend (B2/C1)' : 'Fluent (B2/C1)');
    expect(text).toContain('2006–2022');
    expect(text).not.toMatch(/Trainee|Praktikum|internship|~50/);
    expect(text).toContain(
      locale === 'de'
        ? '100+ h weniger Routinearbeit am Design System pro Jahr, durch eigene KI-Workflows (geschätzt)'
        : '100+ h less routine work on the design system a year, through own AI workflows (estimated)',
    );
    // No figures on experience entries (Lea, 24.12.2026): the Figma component figure is gone.
    expect(text).not.toMatch(/1,4 Mio\.\+|1\.4M\+/);
    // Round 3 (Lea, 24.12.2026): role, DB Design System as one project with two sub-points,
    // skills merged, no theme import figure, contact line as plain text.
    await expect(main.locator('.print-cv__role')).toHaveText(
      'Senior Design Engineer · Design System Specialist',
    );
    await expect(main.locator('.print-cv__chapter h4')).toHaveCount(2);
    expect(text).not.toMatch(/Theme-Import|theme import/);
    // Round 4: the two fields are separate lines again.
    expect(skills).toMatch(locale === 'de' ? /^Design Systems — /m : /^Design systems — /m);
    expect(skills).toMatch(
      locale === 'de' ? /^Design Engineering mit KI — /m : /^Design engineering with AI — /m,
    );
    expect(skills).not.toMatch(/Design Systems und Design|systems and design engineering/);
    // Region with country, real e-mail address after the script, portfolio link kept.
    const header = main.locator('.print-cv__header');
    await expect(header).toContainText(
      locale === 'de' ? 'Frankfurt/Rhein-Main, Deutschland' : 'Frankfurt/Rhine-Main, Germany',
    );
    await expect(header.getByRole('link', { name: 'hallo@lea-perchermeier.de' })).toHaveAttribute(
      'href',
      'mailto:hallo@lea-perchermeier.de',
    );
    await expect(
      header.getByRole('link', { name: 'lea-perchermeier.de', exact: true }),
    ).toHaveCount(1);
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'A4', printBackground: false });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? [];
    expect(pages).toHaveLength(2);
  });
}

// The screen view of the print CV must not scroll sideways on narrow phones (Lea's rules).
for (const width of [320, 375]) {
  test.describe(`print CV at ${width} px`, () => {
    test.use({ viewport: { width, height: 640 } });
    for (const locale of ['de', 'en'] as const) {
      test(`${locale}: no horizontal scrolling`, async ({ page }) => {
        await page.goto(`/${locale}/print-cv/`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBe(0);
      });
    }
  });
}

// E-mail spam protection (Lea, 24.12.2026, round 4): no plain address in the static HTML,
// a non-clickable fallback without JavaScript, a normal mailto link with JavaScript.
const address = 'hallo@lea-perchermeier.de';
const pages = ['/', '/ask/', '/cv/', '/print-cv/', '/work/db-design-system/'];
for (const locale of ['de', 'en'] as const) {
  test(`static HTML has no plain e-mail address (${locale})`, async ({ request }) => {
    for (const path of pages) {
      const html = await (await request.get(`/${locale}${path}`)).text();
      expect(html, path).not.toContain(address);
      expect(html, path).not.toContain('hallo&#64;');
    }
    const home = await (await request.get(`/${locale}/`)).text();
    expect(home).toContain('hallo [at] lea-perchermeier.de');
  });
  test(`e-mail fallback without JavaScript (${locale})`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const path of ['/', '/cv/', '/print-cv/']) {
      await page.goto(`/${locale}${path}`);
      const email = page.locator('main a[data-email-user]').first();
      await expect(email).toHaveText('hallo [at] lea-perchermeier.de');
      await expect(email).not.toHaveAttribute('href');
    }
    await context.close();
  });
  test(`e-mail link and print PDF with JavaScript (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    const contact = page.locator('#contact').getByRole('link', { name: address });
    await expect(contact).toHaveAttribute('href', `mailto:${address}`);
    await page.goto(`/${locale}/print-cv/`);
    await expect(page.locator('.print-cv__header')).toContainText(address);
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'A4', printBackground: false });
    // The PDF text is compressed; the link annotation carries the address in plain text.
    expect(pdf.toString('latin1')).toContain(`mailto:${address}`);
  });
}
