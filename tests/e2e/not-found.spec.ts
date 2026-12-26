import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Designed 404 in the site frame with an abstract Newton's cradle (M6, Lea 24.12.2026).

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    // The 404 status itself is logged as a failed resource load.
    if (msg.type() === 'error' && !msg.text().includes('404')) errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const copy = (page: Page, locale: 'de' | 'en') =>
  page.locator(`.not-found__copy[data-copy="${locale}"]`);

test('German paths show the German copy in the site frame', async ({ page }) => {
  const errors = watchErrors(page);
  const response = await page.goto('/de/gibt-es-nicht/');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Diese Seite gibt es nicht.' }),
  ).toBeVisible();
  await expect(copy(page, 'en')).toBeHidden();
  await expect(page).toHaveTitle('Seite nicht gefunden · Lea Perchermeier');
  // Page language German, the English frame marked as such.
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('body')).toHaveAttribute('lang', 'en');
  await expect(page.locator('main')).toHaveAttribute('lang', 'de');
  const actions = copy(page, 'de').locator('.not-found__actions');
  await expect(actions.getByRole('link', { name: 'Startseite' })).toHaveAttribute('href', '/de/');
  await expect(actions.getByRole('link', { name: 'Case Studies' })).toHaveAttribute(
    'href',
    '/de/#work',
  );
  await expect(actions.getByRole('link', { name: 'Frag LeAI' })).toHaveAttribute(
    'href',
    '/de/ask/',
  );
  await expect(copy(page, 'de').locator('.not-found__other')).toHaveAttribute('lang', 'en');
  await expect(page.locator('nav.rail, .rail').first()).toBeVisible();
  await expect(page.locator('footer')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

for (const path of ['/en/nope/', '/nope/']) {
  test(`${path} shows the English copy`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'This page does not exist.' }),
    ).toBeVisible();
    await expect(copy(page, 'de')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const actions = copy(page, 'en').locator('.not-found__actions');
    await expect(actions.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en/');
    await expect(actions.getByRole('link', { name: 'Case studies' })).toHaveAttribute(
      'href',
      '/en/#work',
    );
    await expect(actions.getByRole('link', { name: 'Ask LeAI' })).toHaveAttribute(
      'href',
      '/en/ask/',
    );
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the page stays English with a German line', async ({ page }) => {
    await page.goto('/de/gibt-es-nicht/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'This page does not exist.' }),
    ).toBeVisible();
    await expect(copy(page, 'en').locator('.not-found__other')).toContainText(
      'Diese Seite gibt es nicht.',
    );
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} colour scheme`, () => {
    test.use({ colorScheme: scheme });
    for (const path of ['/de/gibt-es-nicht/', '/en/nope/']) {
      test(`${path} has no axe violations`, async ({ page }) => {
        await page.goto(path);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      });
    }
  });
}

const ball = (page: Page) =>
  page.locator('.cradle__ball--1').evaluate((el) => {
    const s = getComputedStyle(el);
    return { name: s.animationName, transform: s.transform };
  });
// rotate(32deg) as a matrix: cos 32° ≈ 0.848, sin 32° ≈ 0.53.
const STATIC_POSE = /^matrix\(0\.848\d*, 0\.529\d*, -0\.529\d*, 0\.848\d*, 0, 0\)$/;

test.describe('motion', () => {
  test('the cradle swings at full motion', async ({ page }) => {
    await page.goto('/en/nope/');
    expect((await ball(page)).name).toBe('cradle-first');
    // The motion setting "off" stops it on the static pose.
    await page.evaluate(() => {
      document.documentElement.dataset.motion = 'off';
    });
    const off = await ball(page);
    expect(off.name).toBe('none');
    expect(off.transform).toMatch(STATIC_POSE);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the cradle rests on the static pose', async ({ page }) => {
      await page.goto('/en/nope/');
      const reduced = await ball(page);
      expect(reduced.name).toBe('none');
      expect(reduced.transform).toMatch(STATIC_POSE);
    });
  });
});

test.describe('320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('no horizontal scrolling', async ({ page }) => {
    await page.goto('/de/gibt-es-nicht/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
