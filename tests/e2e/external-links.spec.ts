import { expect, test } from '@playwright/test';

// External links open in a new tab and tell screen readers so (Lea, 28.12.2026).
const routes = [
  '/',
  '/cv/',
  '/privacy/',
  '/work/db-design-system/',
  '/work/stihl-direct/',
  '/work/working-with-ai/',
];

for (const locale of ['de', 'en'] as const) {
  for (const route of routes) {
    test(`${locale}${route}: external links open in a new tab`, async ({ page }) => {
      await page.goto(`/${locale}${route}`);
      const links = await page.locator('a[href^="http"]').evaluateAll((anchors) =>
        anchors
          .map((a) => a as HTMLAnchorElement)
          .filter((a) => new URL(a.href).origin !== 'https://lea-perchermeier.de')
          .filter((a) => new URL(a.href).origin !== location.origin)
          .map((a) => ({
            href: a.href,
            target: a.target,
            rel: a.rel,
            name: a.getAttribute('aria-label') ?? a.textContent ?? '',
          })),
      );
      for (const link of links) {
        expect(link.target, link.href).toBe('_blank');
        expect(link.rel, link.href).toContain('noopener');
        expect(link.name, link.href).toMatch(locale === 'de' ? /neuem Tab/ : /new tab/);
      }
    });
  }
}
