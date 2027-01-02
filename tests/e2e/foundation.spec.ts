import { expect, test, type Page } from '@playwright/test';

const locales = ['de', 'en'] as const;
const routes = [
  '/',
  '/cv/',
  '/print-cv/',
  '/ask/',
  '/imprint/',
  '/privacy/',
  '/work/db-design-system/',
];

/** Collects CSP violations and console errors while a page loads. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

for (const locale of locales) {
  for (const route of routes) {
    test(`${locale}${route}: lang, noindex, hreflang, no CSP or console errors`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await page.goto(`/${locale}${route}`);
      await page.waitForLoadState('networkidle');

      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
      );
      await expect(page.locator('link[hreflang="de"]')).toHaveAttribute(
        'href',
        `https://lea-perchermeier.de/de${route}`,
      );
      await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute(
        'href',
        `https://lea-perchermeier.de/en${route}`,
      );
      expect(errors).toEqual([]);
    });
  }
}

test('language switch leads to the same route in the other language', async ({ page }) => {
  await page.goto('/de/cv/');
  await page.getByRole('button', { name: /Sprache und Farbschema/ }).click();
  await page.getByRole('link', { name: /^EN\s*, English$/ }).click();
  await expect(page).toHaveURL(/\/en\/cv\/$/);
  await page.getByRole('button', { name: /Language and colour scheme/ }).click();
  await page.getByRole('link', { name: /^DE\s*, Deutsch$/ }).click();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
});

test.describe('root page', () => {
  test.use({ locale: 'de-DE' });
  test('redirects to the preferred language', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/de\/$/);
  });
});

test.describe('root page without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('offers both languages as links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Deutsch' })).toHaveAttribute('href', '/de/');
    await expect(page.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en/');
  });
});

test('theme choice is applied, kept across pages and needs no cookie', async ({
  page,
  context,
}) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: /Language and colour scheme/ }).click();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.goto('/en/cv/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /Language and colour scheme/ }).click();
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('radio', { name: 'System' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  expect(await context.cookies()).toEqual([]);
});

test.describe('narrow viewport', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  for (const locale of locales) {
    test(`${locale}: no horizontal scrolling at 320 px`, async ({ page }) => {
      await page.goto(`/${locale}/`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test('skip link moves focus to the main content', async ({ page }) => {
  await page.goto('/en/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await skip.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await expect(skip).not.toBeInViewport();
  // Tab goes on inside the content, past the rail.
  await page.keyboard.press('Tab');
  await expect(page.locator('#main :focus')).toHaveCount(1);
});

test.describe('root page with a stored language choice', () => {
  test.use({ locale: 'de-DE' });
  test('an explicit choice in the settings wins over the browser language', async ({ page }) => {
    await page.goto('/de/');
    await page.getByRole('button', { name: /Sprache und Farbschema/ }).click();
    await page.getByRole('link', { name: /^EN\s*, English$/ }).click();
    await expect(page).toHaveURL(/\/en\/$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/en\/$/);
  });
});
