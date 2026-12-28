import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Designed 404 in the site frame with an abstract Newton's cradle (M6, Lea 24.12.2026),
// a centred stack since 29.12.2026: 404, "PAGE NOT FOUND" on the cradle bar, one way home.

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
    page.getByRole('heading', { level: 1, name: '404 Seite nicht gefunden' }),
  ).toBeVisible();
  await expect(copy(page, 'en')).toBeHidden();
  await expect(page).toHaveTitle('Seite nicht gefunden · Lea Perchermeier');
  // Page language German, the English frame marked as such.
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('body')).toHaveAttribute('lang', 'en');
  await expect(page.locator('main')).toHaveAttribute('lang', 'de');
  const home = copy(page, 'de').locator('.not-found__cta');
  await expect(home).toHaveText('Startseite');
  await expect(home).toHaveAttribute('href', '/de/');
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
    await expect(page.getByRole('heading', { level: 1, name: '404 Page not found' })).toBeVisible();
    await expect(copy(page, 'de')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const home = copy(page, 'en').locator('.not-found__cta');
    await expect(home).toHaveText('Home');
    await expect(home).toHaveAttribute('href', '/en/');
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the page stays English', async ({ page }) => {
    await page.goto('/de/gibt-es-nicht/');
    await expect(page.getByRole('heading', { level: 1, name: '404 Page not found' })).toBeVisible();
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

const ball = (page: Page, n = 1) =>
  copy(page, 'en')
    .locator(`.cradle__ball--${n}`)
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        name: s.animationName,
        iterations: s.animationIterationCount,
        transform: s.transform,
      };
    });

/** Angles of all five balls in degrees, positive to the right. */
const angles = (page: Page) =>
  copy(page, 'en')
    .locator('.cradle__ball')
    .evaluateAll((els) =>
      els.map((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        return (-Math.atan2(m.b, m.a) * 180) / Math.PI;
      }),
    );

// rotate(32deg) as a matrix: cos 32° ≈ 0.848, sin 32° ≈ 0.53.
const STATIC_POSE = /^matrix\(0\.848\d*, 0\.529\d*, -0\.529\d*, 0\.848\d*, 0, 0\)$/;

test.describe('motion', () => {
  test('the simulation takes over and the cradle swings at full motion', async ({ page }) => {
    await page.goto('/en/nope/');
    await expect(copy(page, 'en').locator('svg.cradle')).toHaveClass(/cradle--live/);
    expect((await ball(page)).name).toBe('none');
    const first = await angles(page);
    await page.waitForTimeout(300);
    expect(await angles(page)).not.toEqual(first);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('the cradle rests on the static pose', async ({ page }) => {
      await page.goto('/en/nope/');
      expect((await ball(page)).transform).toMatch(STATIC_POSE);
      await page.waitForTimeout(300);
      expect((await ball(page)).transform).toMatch(STATIC_POSE);
    });

    test('lifting two balls sends two out on the other side', async ({ page }) => {
      await page.goto('/en/nope/');
      const box = await copy(page, 'en').locator('.cradle__ball--2 .cradle__mass').boundingBox();
      if (!box) throw new Error('ball 2 is not visible');
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let k = 1; k <= 10; k++) await page.mouse.move(x - k * 7, y - k * 3);
      await page.waitForTimeout(120);
      await page.mouse.up();
      const peak = [0, 0, 0, 0, 0];
      for (let k = 0; k < 30; k++) {
        (await angles(page)).forEach((a, i) => (peak[i] = Math.max(peak[i]!, a)));
        await page.waitForTimeout(40);
      }
      expect(peak.map((a) => a > 10)).toEqual([false, false, false, true, true]);
    });
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the CSS loop swings endlessly', async ({ page }) => {
      await page.goto('/en/nope/');
      const first = await ball(page);
      expect(first.name).toBe('cradle-first');
      expect(first.iterations).toBe('infinite');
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
