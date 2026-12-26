import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// First axe checks for the pages built in task 4; task 9.1 extends this to all pages.
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} colour scheme`, () => {
    test.use({ colorScheme: scheme });
    for (const path of [
      '/de/',
      '/en/',
      '/de/ask/',
      '/en/ask/',
      '/de/cv/',
      '/en/cv/',
      '/de/print-cv/',
      '/en/print-cv/',
    ]) {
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
