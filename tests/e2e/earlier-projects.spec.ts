import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// STIHL split into two case studies, ALDI kept as a hidden draft (decisions.md, 22.12.2026).
// STIHL Career and Riese & Müller are hidden drafts too (Lea, 23.12.2026): STIHL direct is
// the only visible earlier project.
const earlier = ['stihl-direct'];
const hidden = ['aldi-sued-digital', 'stihl-career', 'riese-mueller'];
const stihl = [
  {
    slug: 'stihl-direct',
    // Microanimations in the design system gallery and five module clips in the UI gallery
    // (Lea, 28.12.2026); the hotspot clip stays left out (Lea, 23.12.2026).
    videos: 6,
    title: {
      de: 'Ein Design System, das Marke und Shop zusammenbringt',
      en: 'A design system that brings brand and shop together',
    },
  },
];

for (const lang of ['de', 'en'] as const) {
  test(`/${lang}/ shows the earlier projects without the hidden drafts`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    const hrefs = await page
      .locator('#projects .project-card__link')
      .evaluateAll((links) => links.map((l) => l.getAttribute('href')));
    expect(hrefs.sort()).toEqual(earlier.map((s) => `/${lang}/work/${s}/`).sort());
    await expect(page.locator('template[data-case="stihl-direct"]')).toHaveCount(1);
    for (const slug of hidden) {
      // No card, no subpage template, no link from skills or other case studies.
      await expect(page.locator(`a[href*="${slug}"]`)).toHaveCount(0);
      await expect(page.locator(`template[data-case="${slug}"]`)).toHaveCount(0);
    }
  });

  test(`/${lang}/ has no focus or before wording (Lea, 23.12.2026)`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    // The removed strings only, so future case titles with "before" or "earlier" still pass.
    const removed =
      /\b(Fokusprojekt|Fokus-Projekt|Davor|Frühere Projekte|Focus project|Before|Earlier work|Earlier projects)\b/i;
    // Block headers of the work block (eyebrow, title, subtitles, intros).
    const headers = await page
      .locator(
        '#work :is(.block__eyebrow, .block__title, .block__subtitle, .block__intro, .project-card__project)',
      )
      .allInnerTexts();
    expect(headers.length).toBeGreaterThan(0);
    for (const text of headers) expect(text).not.toMatch(removed);
    // Meta and aria texts of the home page.
    const labels = await page.evaluate(() => [
      document.title,
      ...[...document.querySelectorAll('meta[content]')].map((m) => m.getAttribute('content')!),
      ...[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')!),
      ...[...document.querySelectorAll('[title]')].map((e) => e.getAttribute('title')!),
    ]);
    for (const text of labels) expect(text).not.toMatch(removed);
  });
  for (const width of [1280, 900, 390]) {
    test(`/${lang}/ shows the other projects as full-width cards with an image (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${lang}/`);
      const list = page.locator('#projects .project-list');
      const card = list.locator('.project-card').first();
      const media = card.locator('.project-card__media');
      await card.scrollIntoViewIfNeeded();
      // STIHL direct has a wide and a portrait image; one of them shows (Lea, 28.12.2026).
      await expect(media.locator('img:visible')).toHaveCount(1);
      const [listBox, cardBox, mediaBox, chapterBox] = await Promise.all([
        list.boundingBox(),
        card.boundingBox(),
        media.boundingBox(),
        page.locator('#work .project-card--chapter').first().boundingBox(),
      ]);
      // Full width, lower than the chapter card.
      expect(Math.round(cardBox!.width)).toBe(Math.round(listBox!.width));
      // From 768 px side by side, also while the chapter cards still stack (site.css).
      if (width >= 768) {
        expect(cardBox!.height).toBeLessThan(chapterBox!.height);
        // Image on the right of the text.
        const title = await card.locator('.project-card__title').boundingBox();
        expect(mediaBox!.x).toBeGreaterThan(title!.x + title!.width);
      } else {
        // Image below the title, inside the card.
        const title = await card.locator('.project-card__title').boundingBox();
        expect(mediaBox!.y).toBeGreaterThan(title!.y + title!.height);
      }
      // No horizontal scrolling.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
  for (const width of [1280, 390]) {
    test(`/${lang}/ project card is built like the chapter cards, content only (${width} px)`, async ({
      page,
    }) => {
      // Pill, title, up to three stacked entries (value plus line), arrow; no one line and no
      // period, role, agency or kind (Lea, 24.12.2026).
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${lang}/`);
      const card = page.locator('#projects .project-card').first();
      await expect(card.locator('.project-card__line')).toHaveCount(0);
      const entries = card.locator('.project-card__metrics li');
      await expect(entries).toHaveCount(2);
      for (const entry of await entries.all()) {
        await expect(entry.locator('.project-card__metric-value')).toHaveCount(1);
        await expect(entry.locator('.project-card__metric-label')).toHaveCount(1);
      }
      const boxes = await entries.evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect),
      );
      for (let i = 1; i < boxes.length; i++) {
        expect(Math.round(boxes[i]!.x)).toBe(Math.round(boxes[0]!.x));
        expect(boxes[i]!.y).toBeGreaterThanOrEqual(boxes[i - 1]!.y + boxes[i - 1]!.height);
      }
      const text = await card.innerText();
      for (const meta of [
        '2018',
        'Senior Art',
        'Design Lead',
        'Scholz & Volkmer',
        'Agenturprojekt',
        'Agency project',
      ]) {
        expect(text).not.toContain(meta);
      }
      // 12 px between pill and title, like the chapter cards (the h4 had the browser margin).
      const [pill, title] = await Promise.all([
        card.locator('.project-card__badge').boundingBox(),
        card.locator('.project-card__title').boundingBox(),
      ]);
      expect(Math.round(title!.y - (pill!.y + pill!.height))).toBe(12);
    });
  }
  for (const slug of hidden) {
    test(`/${lang}/work/${slug}/ does not exist`, async ({ page }) => {
      const response = await page.goto(`/${lang}/work/${slug}/`);
      expect(response?.status()).toBe(404);
    });
  }

  for (const p of stihl) {
    test(`/${lang}/work/${p.slug}/ shows its videos with posters`, async ({ page }) => {
      await page.goto(`/${lang}/work/${p.slug}/`);
      await expect(page.locator('case-video')).toHaveCount(p.videos);
      for (const video of await page.locator('case-video video').all()) {
        expect(await video.getAttribute('poster')).toBeTruthy();
      }
      // No link to a hidden draft, e.g. under related projects.
      for (const slug of hidden) await expect(page.locator(`a[href*="${slug}"]`)).toHaveCount(0);
    });
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} colour scheme`, () => {
    test.use({ colorScheme: scheme });
    for (const lang of ['de', 'en'] as const) {
      for (const p of stihl) {
        test(`/${lang}/work/${p.slug}/ has its title and no axe violations`, async ({ page }) => {
          await page.goto(`/${lang}/work/${p.slug}/`);
          await expect(page.locator('h1')).toHaveText(p.title[lang]);
          const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();
          expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
        });
      }
    }
  });
}
