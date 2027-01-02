import { expect, test, type Page } from '@playwright/test';

// UX fixes after the visual audit (Lea, 24.12.2026): nested-surface radii (H1/L1), one
// suggestion-chip design (M1), one placeholder (L2), carousel edges (M4), skill detail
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
    // Chip: half of its height of 36 px.
    expect(hero.height).toBe(36);
    expect(hero.borderRadius).toBe('18px');
    expect(ask).toEqual(hero);
    expect(dialog).toEqual(hero);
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

  for (const [lang, text] of [
    ['de', 'Was möchtest du wissen?'],
    ['en', 'What do you want to know?'],
  ] as const) {
    test(`${lang}: one placeholder for all widths fits on phones (L2)`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(`/${lang}/`);
      const trigger = page.locator('.hero--tool .prompt__placeholder');
      await expect(trigger).toHaveText(text);
      expect(await trigger.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      // The dialog takes more room, so its field is measured at 360 px.
      await page.setViewportSize({ width: 360, height: 700 });
      await openChat(page);
      const field = page.locator('.chat__form .prompt__input');
      await expect(field).toHaveAttribute('placeholder', text);
      const fits = await field.evaluate((el: HTMLInputElement) => {
        const style = getComputedStyle(el);
        const context = document.createElement('canvas').getContext('2d');
        if (!context) throw new Error('no canvas');
        context.font = style.font;
        const room =
          el.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight);
        return context.measureText(el.placeholder).width <= room;
      });
      expect(fits).toBe(true);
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
