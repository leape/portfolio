import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

test('the standalone case study shows the agreed structure (Requirement 4)', async ({ page }) => {
  await page.goto('/de/work/db-design-system/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Skalierbare Konsistenz für alle digitalen Produkte',
  );
  const ids = await page
    .locator('.case > header section[id], .case > section[id]')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual([
    'summary',
    'facts',
    'problem',
    'changes',
    'takeaways',
    'skills-used',
    'related',
  ]);
  await expect(page.locator('#change-1')).toBeVisible();
  // Cross-links to the other DB projects and the CV.
  const related = page.locator('#related');
  await expect(related.getByRole('link', { name: /Die KI-Werkzeuge/ })).toHaveAttribute(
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

  const overlay = page.getByRole('dialog', {
    name: /Skalierbare Konsistenz für alle digitalen Produkte/,
  });
  await expect(overlay).toBeVisible();
  await expect(page).toHaveURL(/\/de\/work\/db-design-system\/$/);
  const size = await overlay.evaluate((d) => [d.clientWidth, d.clientHeight]);
  const viewport = page.viewportSize();
  expect(size[0]).toBe(viewport?.width);
  expect(size[1]).toBe(viewport?.height);

  await overlay.getByRole('button', { name: 'Projekt schließen' }).click();
  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
  await expect(card).toBeFocused();
});

test('Escape and the browser back button close the overlay', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('#work .project-card__link').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/(#[a-z-]+)?$/);

  await page.locator('#work .project-card__link').nth(1).click();
  await expect(page).toHaveURL(/\/en\/work\/working-with-ai\/$/);
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/(#[a-z-]+)?$/);
});

test('chapter links switch the chapter inside the overlay; back still closes it', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  const overlay = page.getByRole('dialog');
  await overlay
    .getByRole('navigation', { name: 'Kapitel des Projekts' })
    .getByRole('link', { name: /Die KI-Werkzeuge/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/$/);
  await expect(overlay.locator('[data-case-slug="working-with-ai"]')).toBeVisible();
  await page.goBack();
  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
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
  await page.locator('#skills').getByRole('button', { name: 'KI-Orchestrierung' }).click();
  await page
    .locator('#skills .skills__detail')
    .getByRole('link', { name: /Zur Case Study/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/#changes$/);
  await expect(page.getByRole('dialog').locator('#changes')).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('project cards lead to the standalone page', async ({ page }) => {
    await page.goto('/de/');
    await page.locator('#work .project-card__link').first().click();
    await expect(page).toHaveURL(/\/de\/work\/db-design-system\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`case page and open overlay have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/en/work/db-design-system/');
    // Same as for the overlay below: wait for transitions, half-faded text fails contrast.
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    );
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
  await page.getByRole('link', { name: 'Gesamter Lebenslauf' }).click();
  const overlay = page.getByRole('dialog', { name: 'Lea Perchermeier' });
  await expect(overlay).toBeVisible();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(overlay.getByRole('heading', { name: 'Berufserfahrung' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
});

test('a project opened from the CV overlay returns to the CV when closed', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('link', { name: 'Gesamter Lebenslauf' }).click();
  const overlay = page.getByRole('dialog');
  const projectLink = overlay.locator('#projects a').first();
  await projectLink.scrollIntoViewIfNeeded();
  const scrollTop = await overlay.evaluate((d) => d.scrollTop);
  const href = await projectLink.getAttribute('href');
  await projectLink.click();
  await expect(page).toHaveURL(/\/de\/work\/[a-z-]+\/$/);
  await expect(overlay.locator('#cv-title')).toHaveCount(0);

  // The close button leads back to the CV, at the same place, with focus on the link.
  await overlay.getByRole('button', { name: 'Projekt schließen' }).click();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(overlay.locator('#cv-title')).toBeVisible();
  await expect(overlay.locator(`#projects a[href="${href}"]`)).toBeFocused();
  expect(Math.abs((await overlay.evaluate((d) => d.scrollTop)) - scrollTop)).toBeLessThan(2);

  // Back from a project does the same, Escape on the CV then closes the overlay.
  await overlay.locator('#projects a').first().click();
  await expect(page).toHaveURL(/\/de\/work\/[a-z-]+\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(overlay.locator('#cv-title')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
});

test('the anchor navigation follows the section in view and jumps on click', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/de/work/db-design-system/');
  const toc = page.getByRole('navigation', { name: 'Abschnitte' });
  await expect(toc.locator('.case-toc__list > li > a[aria-current="location"]')).toHaveText(
    'Überblick',
  );
  await page.locator('#changes').evaluate((e) => e.scrollIntoView());
  await expect(toc.locator('.case-toc__list > li > a[aria-current="location"]')).toHaveText(
    'Die drei Bausteine',
  );
  await toc.getByRole('link', { name: 'Impact & Learnings' }).click();
  await expect(page).toHaveURL(/#takeaways$/);
  await expect(toc.locator('.case-toc__list > li > a[aria-current="location"]')).toHaveText(
    'Impact & Learnings',
  );
});

test('the anchor navigation is hidden where there is no room for it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/de/work/db-design-system/');
  await expect(page.getByRole('navigation', { name: 'Abschnitte' })).toBeHidden();
});

test('the building blocks expand as sub-headings while their section is current', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/de/work/db-design-system/');
  const toc = page.getByRole('navigation', { name: 'Abschnitte' });
  const sub = toc.getByRole('link', { name: 'Components & Templates' });
  await expect(sub).toBeHidden();
  await page.locator('#change-2').evaluate((e) => e.scrollIntoView());
  await expect(sub).toBeVisible();
  await expect(sub).toHaveAttribute('aria-current', 'location');
  await page.locator('#takeaways').evaluate((e) => e.scrollIntoView());
  await expect(sub).toBeHidden();
});
