import { expect, test } from '@playwright/test';

// Social preview, favicons and theme colour on every page (M7, Lea 24.12.2026).
const OG_IMAGE = 'https://lea-perchermeier.de/og-image.png';
const ALT = {
  de: 'Lea Perchermeier, Senior Design Engineer · Design System Specialist: Name, Rolle und das LeAI-Eingabefeld mit der Adresse lea-perchermeier.de auf hellem Grund',
  en: 'Lea Perchermeier, Senior Design Engineer · Design System Specialist: name, role and the LeAI prompt field with the address lea-perchermeier.de on a light background',
};
const OG_LOCALE = { de: 'de_DE', en: 'en_GB' };

for (const locale of ['de', 'en'] as const) {
  const other = locale === 'de' ? 'en' : 'de';
  for (const route of ['/', '/cv/', '/ask/', '/work/db-design-system/']) {
    test(`${locale}${route}: Open Graph, Twitter Card, icons`, async ({ page }) => {
      await page.goto(`/${locale}${route}`);
      const meta = (key: string) =>
        page.locator(`meta[property="${key}"], meta[name="${key}"]`).first();
      await expect(meta('og:image')).toHaveAttribute('content', OG_IMAGE);
      await expect(meta('og:image:width')).toHaveAttribute('content', '1200');
      await expect(meta('og:image:height')).toHaveAttribute('content', '630');
      await expect(meta('og:image:alt')).toHaveAttribute('content', ALT[locale]);
      await expect(meta('og:locale')).toHaveAttribute('content', OG_LOCALE[locale]);
      await expect(meta('og:locale:alternate')).toHaveAttribute('content', OG_LOCALE[other]);
      await expect(meta('og:url')).toHaveAttribute(
        'content',
        `https://lea-perchermeier.de/${locale}${route}`,
      );
      await expect(meta('twitter:card')).toHaveAttribute('content', 'summary_large_image');
      await expect(meta('twitter:image')).toHaveAttribute('content', OG_IMAGE);
      await expect(meta('twitter:image:alt')).toHaveAttribute('content', ALT[locale]);
      const title = await page.title();
      await expect(meta('og:title')).toHaveAttribute('content', title);
      await expect(meta('twitter:title')).toHaveAttribute('content', title);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description).toBeTruthy();
      await expect(meta('og:description')).toHaveAttribute('content', description!);
      await expect(meta('twitter:description')).toHaveAttribute('content', description!);
      await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
      await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
      await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
    });
  }
}

test('the root language picker has the same preview tags', async ({ page }) => {
  // Fetched, not opened: the page redirects to /de/ or /en/ right away.
  const response = await page.request.get('/');
  const html = await response.text();
  expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE}">`);
  expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  expect(html).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
});

test('the preview image and icons are served', async ({ page }) => {
  const og = await page.request.get('/og-image.png');
  expect(og.status()).toBe(200);
  expect(og.headers()['content-type']).toContain('image/png');
  expect((await og.body()).length).toBeLessThan(300_000);
  for (const path of ['/favicon.svg', '/favicon.ico', '/apple-touch-icon.png']) {
    expect((await page.request.get(path)).status(), path).toBe(200);
  }
});
