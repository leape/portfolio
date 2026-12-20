import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

test('the standalone case study shows the agreed structure (Requirement 4)', async ({ page }) => {
  await page.goto('/de/work/db-ux-design-system/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Ein Design System, in dem Figma und Code gleich funktionieren',
  );
  const ids = await page
    .locator('.case > header > section[id], .case > section[id]')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual([
    'decision',
    'facts',
    'problem',
    'changes',
    'impact',
    'contribution',
    'learned',
    'skills-used',
    'related',
  ]);
  await expect(page.locator('#change-1')).toBeVisible();
  // Cross-links to the other DB projects and the CV.
  const related = page.locator('#related');
  await expect(related.getByRole('link', { name: /Mit KI am System arbeiten/ })).toHaveAttribute(
    'href',
    '/de/work/working-with-ai/',
  );
  // Chapter navigation marks the current chapter.
  const chapters = page.getByRole('navigation', { name: 'Kapitel des Projekts' });
  await expect(chapters.getByRole('link', { name: /Das System/ })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(related.getByRole('link', { name: 'Lebenslauf' })).toHaveAttribute(
    'href',
    '/de/cv/',
  );
});

test('a project card opens the full-screen overlay with its own URL', async ({ page }) => {
  await page.goto('/de/');
  const card = page.locator('#work .project-card__link').first();
  await card.click();

  const overlay = page.getByRole('dialog', { name: /Ein Design System, in dem Figma und Code/ });
  await expect(overlay).toBeVisible();
  await expect(page).toHaveURL(/\/de\/work\/db-ux-design-system\/$/);
  const size = await overlay.evaluate((d) => [d.clientWidth, d.clientHeight]);
  const viewport = page.viewportSize();
  expect(size[0]).toBe(viewport?.width);
  expect(size[1]).toBe(viewport?.height);

  await overlay.getByRole('button', { name: 'Projekt schließen' }).click();
  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/de\/$/);
  await expect(card).toBeFocused();
});

test('Escape and the browser back button close the overlay', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('#work .project-card__link').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/$/);

  await page.locator('#work .project-card__link').nth(1).click();
  await expect(page).toHaveURL(/\/en\/work\/working-with-ai\/$/);
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/$/);
});

test('chapter links switch the chapter inside the overlay; back still closes it', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  const overlay = page.getByRole('dialog');
  await overlay
    .getByRole('navigation', { name: 'Kapitel des Projekts' })
    .getByRole('link', { name: /Mit KI am System arbeiten/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/$/);
  await expect(overlay.locator('[data-case-slug="working-with-ai"]')).toBeVisible();
  await page.goBack();
  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/de\/$/);
});

test('"All work" closes the overlay and jumps to the projects', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  await page.getByRole('dialog').getByRole('link', { name: 'Alle Projekte' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/de\/#work$/);
});

test('skill evidence links open the overlay at the right section', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await page.locator('#skills').getByRole('button', { name: 'Figma-Plugins' }).click();
  await page
    .locator('#skills .skills__detail')
    .getByRole('link', { name: /Zum Beleg/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/#change-3$/);
  await expect(page.getByRole('dialog').locator('#change-3')).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('project cards lead to the standalone page', async ({ page }) => {
    await page.goto('/de/');
    await page.locator('#work .project-card__link').first().click();
    await expect(page).toHaveURL(/\/de\/work\/db-ux-design-system\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`case page and open overlay have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/en/work/db-ux-design-system/');
    expect((await axe(page)).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    await page.goto('/en/');
    await page.locator('#work .project-card__link').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    );
    expect((await axe(page)).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('the CV opens in the overlay from the home page', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('link', { name: 'Lebenslauf ansehen' }).click();
  const overlay = page.getByRole('dialog', { name: 'Lea Perchermeier' });
  await expect(overlay).toBeVisible();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(overlay.getByRole('heading', { name: 'Berufserfahrung' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/de\/$/);
});
