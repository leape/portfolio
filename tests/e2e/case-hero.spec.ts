import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
/**
 * Large entry image of the case studies (Lea, 24.12.2026): after the intro, before
 * "Ausgangslage"; heroImage, else cardImage; never the file the first change already shows;
 * the same on the page and in the subpage of the home page.
 */
const CASES = [
  {
    slug: 'db-design-system',
    source: 'hero',
    wide: 'docs-home-hero-',
    mobile: 'docs-home-hero-mobile-',
  },
  { slug: 'working-with-ai', source: 'hero', wide: 'kdb-hero-', mobile: 'kdb-hero-mobile-' },
  { slug: 'stihl-direct', source: 'hero', wide: 'hero-home.', mobile: 'hero-home-mobile.' },
] as const;
const axe = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
/** The image of the hero that shows in the current colour scheme. */
const shown = (scope: Page | Locator) => scope.locator('[data-case-hero] img:visible');
/** File names of the images inside a locator, as Astro keeps the original name. */
const fileNames = (scope: Locator) =>
  scope
    .locator('img')
    .evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src),
    );

for (const c of CASES) {
  test(`/de/work/${c.slug}/ shows its entry image between the intro and "Ausgangslage"`, async ({
    page,
  }) => {
    await page.goto(`/de/work/${c.slug}/`);
    const hero = page.locator('[data-case-hero]');
    await expect(hero).toHaveCount(1);
    await expect(hero).toHaveAttribute('data-hero-source', c.source);
    // Directly after the header, directly before the problem section.
    const order = await page
      .locator('.case > *')
      .evaluateAll((els) => els.map((e) => e.id || e.tagName.toLowerCase()));
    const at = order.indexOf('figure');
    expect(order[at - 1]).toBe('header');
    expect(order[at + 1]).toBe('problem');
    const img = shown(page);
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty('complete', true);
    expect(await img.evaluate((i) => (i as HTMLImageElement).currentSrc)).toContain(c.wide);
    // Meaningful alt text, and a width/height pair so the space is kept before it loads.
    expect((await img.getAttribute('alt'))?.length).toBeGreaterThan(20);
    expect(Number(await img.getAttribute('width'))).toBeGreaterThan(0);
    expect(Number(await img.getAttribute('height'))).toBeGreaterThan(0);
    // Not twice: the first change's visual does not show the same file.
    const firstChange = await fileNames(page.locator('#change-1'));
    const base = (url: string) => url.split('/').pop()?.split('.')[0] ?? url;
    expect(firstChange.map(base)).not.toContain(
      base(await img.evaluate((i) => (i as HTMLImageElement).currentSrc)),
    );
  });
}

test('below 640 px the portrait crop replaces the wide image, without horizontal scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const c of CASES) {
    await page.goto(`/en/work/${c.slug}/`);
    const img = shown(page);
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty('complete', true);
    // Every case has its own portrait crop (STIHL direct since Lea, 28.12.2026).
    expect(await img.evaluate((i) => (i as HTMLImageElement).currentSrc)).toContain(c.mobile);
    const box = await page.locator('[data-case-hero]').boundingBox();
    expect(box && box.x + box.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  }
});

test('the dark scheme shows the dark entry image, the theme switch overrides it', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/de/work/working-with-ai/');
  const img = shown(page);
  await expect(img).toHaveCount(1);
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveJSProperty('complete', true);
  expect(await img.evaluate((i) => (i as HTMLImageElement).currentSrc)).toContain(
    'kdb-hero-de-dark',
  );
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await expect(shown(page)).toHaveCount(1);
  await expect(page.locator('[data-case-hero] [data-hero-mode="light"] img')).toBeVisible();
});

test('the subpage on the home page shows the same entry image before "Ausgangslage"', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.locator('#work a.project-card__link[href="/de/work/working-with-ai/"]').click();
  const subpage = page.locator('[data-subpage]');
  await expect(subpage).toBeVisible();
  const hero = subpage.locator('[data-case-hero]');
  await expect(hero).toHaveCount(1);
  await expect(hero).toHaveAttribute('data-hero-source', 'hero');
  const next = await hero.evaluate((h) => h.nextElementSibling?.id);
  expect(next).toBe('problem');
  const img = shown(subpage);
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveJSProperty('complete', true);
  expect(await img.evaluate((i) => (i as HTMLImageElement).currentSrc)).toContain('kdb-hero-de-');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`the entry images have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const c of CASES) {
      await page.goto(`/en/work/${c.slug}/`);
      const violations = (await axe(page).include('[data-case-hero]').analyze()).violations;
      expect(violations.map((v) => `${c.slug} ${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });
}
