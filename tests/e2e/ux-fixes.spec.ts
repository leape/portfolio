import { expect, test, type Page } from '@playwright/test';

// UX fixes after the visual audit (Lea, 24.12.2026): nested-surface radii (H1/L1), one
// suggestion-chip design (M1), short placeholder (L2), carousel edges (M4), skill detail
// below the selection (M5), slashed zero in code (L3).

const radius = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);

const openChat = async (page: Page) => {
  await page.locator('.hero--tool .prompt__trigger').click();
  await expect(page.getByRole('dialog')).toBeVisible();
};

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

  test('nested surfaces: send buttons 4 px, rail items 8 px, card media 6 px (H1, L1)', async ({
    page,
  }) => {
    await page.goto('/de/');
    expect(await radius(page, '.hero--tool .prompt__send')).toBe('4px');
    expect(await radius(page, '.rail__item')).toBe('8px');
    // The logo sits 12 px in (loose) → its own 6 px.
    expect(await radius(page, '.rail__logo')).toBe('6px');
    expect(await radius(page, '.project-card__media')).toBe('6px');
    await openChat(page);
    expect(await radius(page, '.chat__form .prompt__submit')).toBe('4px');
  });

  test('suggestion chips look the same in the hero, on /ask and in the dialog (M1)', async ({
    page,
  }) => {
    const look = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            borderRadius: s.borderRadius,
            borderColor: s.borderColor,
            fontSize: s.fontSize,
            fontWeight: s.fontWeight,
            color: s.color,
            height: Math.round(el.getBoundingClientRect().height),
          };
        });
    await page.mouse.move(0, 0);
    await page.goto('/de/ask/');
    const ask = await look('.prompt__suggestions .suggestion-chip');
    await page.goto('/de/');
    const hero = await look('.hero--tool .prompt__suggestions .suggestion-chip');
    await openChat(page);
    const dialog = await look('.chat__footer .suggestion-chip');
    expect(hero.borderRadius).toBe('9999px');
    expect(ask).toEqual(hero);
    expect(dialog).toEqual(hero);
  });

  test('the long placeholder shows on wide screens (L2)', async ({ page }) => {
    await page.goto('/de/');
    await expect(page.locator('.hero--tool .prompt__placeholder-long')).toBeVisible();
    await expect(page.locator('.hero--tool .prompt__placeholder-short')).toBeHidden();
    await openChat(page);
    await expect(page.locator('.chat__form .prompt__input')).toHaveAttribute(
      'placeholder',
      'Frag mich etwas über meine Arbeit',
    );
  });

  test('the skill detail stays in the right column (M5)', async ({ page }) => {
    await page.goto('/de/#skills');
    const skills = page.locator('#skills');
    await skills.getByRole('button', { name: 'Wissensmodellierung' }).click();
    const field = await skills.locator('.skills__field').first().boundingBox();
    const detail = await skills.locator('.skills__detail').boundingBox();
    expect(field && detail).toBeTruthy();
    expect(detail!.x).toBeGreaterThan(field!.x + field!.width);
  });

  test('code panels use Fira Code, whose zero is slashed (L3)', async ({ page }) => {
    await page.goto('/de/work/db-design-system/');
    const style = await page
      .locator('.code-panel__pre')
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          family: s.fontFamily,
          features: s.fontFeatureSettings,
          ligatures: s.fontVariantLigatures,
        };
      });
    expect(style.family.startsWith('"Fira Code Variable"')).toBe(true);
    // Ligatures off, so code shows as typed.
    expect(style.ligatures).toBe('none');
    expect(style.features).toContain('"zero"');
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(
        (font) => font.family.includes('Fira Code') && font.status === 'loaded',
      );
    });
    expect(loaded).toBe(true);
  });
});

for (const width of [1280, 390]) {
  test.describe(`carousel at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });

    test('the current slide and its caption sit on the text column (M4)', async ({ page }) => {
      await page.goto('/de/work/db-design-system/');
      const edges = await page
        .locator('.slideshow[data-ready]')
        .first()
        .evaluate((show) => {
          const column = show.parentElement!.getBoundingClientRect();
          const slide = show
            .querySelector('.slideshow__slide[data-current="true"] img')!
            .getBoundingClientRect();
          const caption = show
            .querySelector('.slideshow__caption--current')!
            .getBoundingClientRect();
          const viewport = show.querySelector('.slideshow__viewport')!.getBoundingClientRect();
          const next = show
            .querySelector('.slideshow__slide[data-current="true"] + .slideshow__slide')!
            .getBoundingClientRect();
          return {
            column: [column.left, column.right],
            slide: [slide.left, slide.right],
            caption: caption.left,
            viewport: [viewport.left, viewport.right],
            // Visible strip of the next slide inside the viewport. No peek (Lea, 24.12.2026):
            // the neighbour starts 16 px behind the viewport edge.
            peek: viewport.right - next.left,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
          };
        });
      expect(edges.peek).toBeLessThanOrEqual(-15);
      expect(Math.abs(edges.viewport[0]! - edges.column[0]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.viewport[1]! - edges.column[1]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.slide[0]! - edges.column[0]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.slide[1]! - edges.column[1]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(edges.caption - edges.column[0]!)).toBeLessThanOrEqual(1);
      expect(edges.overflow).toBeLessThanOrEqual(0);
    });
  });
}

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('the short placeholder fits in the hero and the chat (L2)', async ({ page }) => {
    await page.goto('/de/');
    const short = page.locator('.hero--tool .prompt__placeholder-short');
    await expect(short).toBeVisible();
    await expect(short).toHaveText('Frag mich etwas');
    const fits = await page
      .locator('.hero--tool .prompt__placeholder')
      .evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits).toBe(true);
    // The accessible name stays the long text.
    await expect(
      page.getByRole('button', { name: /Frag mich etwas über meine Arbeit/ }).first(),
    ).toBeVisible();
    await openChat(page);
    await expect(page.locator('.chat__form .prompt__input')).toHaveAttribute(
      'placeholder',
      'Frag mich etwas',
    );
  });

  for (const lang of ['de', 'en'] as const) {
    test(`${lang}: the short placeholder starts the accessible name (L2, WCAG 2.5.3)`, async ({
      page,
    }) => {
      await page.goto(`/${lang}/`);
      const trigger = page.locator('.hero--tool .prompt__placeholder');
      const short = (await trigger.locator('.prompt__placeholder-short').textContent())?.trim();
      const long = (await trigger.locator('.prompt__placeholder-long').textContent())?.trim();
      expect(short).toBe(lang === 'de' ? 'Frag mich etwas' : 'Ask me something');
      expect(long?.startsWith(short ?? '\u0000')).toBe(true);
      expect(await trigger.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    });
  }

  test('the rail logo follows the nested-surface rule (H1)', async ({ page }) => {
    await page.goto('/de/');
    // 4 px rail padding + 4 px margin = 8 px inset, tight → 12 − 8 = 4 px.
    expect(await radius(page, '.rail__logo')).toBe('4px');
  });

  test('the skill detail shows right below the group of the picked chip (M5)', async ({ page }) => {
    await page.goto('/de/#skills');
    const skills = page.locator('#skills');
    const chip = skills.getByRole('button', { name: 'Wissensmodellierung' });
    await chip.focus();
    await page.keyboard.press('Enter');
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(chip).toBeFocused();
    const layout = await chip.evaluate((el) => {
      const field = el.closest('.skills__field')!;
      const next = field.nextElementSibling;
      return {
        nextIsDetail: next?.classList.contains('skills__detail') ?? false,
        gap: next ? next.getBoundingClientRect().top - field.getBoundingClientRect().bottom : -1,
      };
    });
    expect(layout.nextIsDetail).toBe(true);
    expect(layout.gap).toBeGreaterThanOrEqual(0);
    expect(layout.gap).toBeLessThanOrEqual(32);
    await expect(skills.locator('.skills__detail')).toContainText('Wissensmodellierung');
    // One live region that stays in place announces the change.
    await expect(skills.locator('[aria-live="polite"]')).toContainText('Wissensmodellierung');
  });
});
