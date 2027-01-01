import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

/** Waits for the end of the slide; clicks during it do not reach the page. */
const settled = (page: Page) =>
  expect(page.locator('html')).not.toHaveAttribute('data-slide', /.*/);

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

test('a project card slides in the subpage with its own URL and title', async ({ page }) => {
  await page.goto('/de/');
  const card = page.locator('#work .project-card__link').first();
  await card.click();

  const subpage = page.getByRole('main', {
    name: /Skalierbare Konsistenz für alle digitalen Produkte/,
  });
  await expect(subpage).toBeVisible();
  await expect(page).toHaveURL(/\/de\/work\/db-design-system\/$/);
  await expect(page).toHaveTitle('DB Design System · Lea Perchermeier');
  const size = await subpage.evaluate((d) => [d.clientWidth, d.clientHeight]);
  const viewport = page.viewportSize();
  expect(size[0]).toBe(viewport?.width);
  expect(size[1]).toBe(viewport?.height);

  await subpage.getByRole('button', { name: 'Zurück zur Startseite' }).click();
  await expect(subpage).toBeHidden();
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
  await expect(card).toBeFocused();
});

test('the home page slides out to the left and keeps its place', async ({ page }) => {
  await page.goto('/de/');
  const card = page.locator('#work .project-card__link').nth(1);
  await card.scrollIntoViewIfNeeded();
  const title = await page.title();
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { slides: string[] }).slides = seen;
    new MutationObserver(() => {
      const slide = document.documentElement.dataset['slide'];
      if (slide) seen.push(slide);
    }).observe(document.documentElement, { attributeFilter: ['data-slide'] });
    // The place at the moment of the click: the page may still be scrolling to the card.
    document.addEventListener('click', () => (document.body.dataset['y'] = `${window.scrollY}`), {
      capture: true,
      once: true,
    });
  });
  await card.click();
  await expect(page.locator('[data-subpage]')).toBeVisible();
  await settled(page);
  await page.goBack();
  await expect(page.locator('[data-subpage]')).toBeHidden();
  await settled(page);
  expect(await page.evaluate(() => (window as unknown as { slides: string[] }).slides)).toEqual([
    'forward',
    'back',
  ]);
  const before = Number(await page.locator('body').getAttribute('data-y'));
  expect(before).toBeGreaterThan(0);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(2);
  await expect(page).toHaveTitle(title);
});

test('the standalone pages have the same way back', async ({ page }) => {
  await page.goto('/de/work/db-design-system/');
  await page.getByRole('link', { name: 'Zurück zur Startseite' }).click();
  await expect(page).toHaveURL(/\/de\/#work$/);
  await page.goto('/en/cv/');
  await page.getByRole('link', { name: 'Back to Home' }).click();
  await expect(page).toHaveURL(/\/en\/#about$/);
});

test('Escape and the browser back button slide back to the home page', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('#work .project-card__link').first().click();
  await expect(page.locator('[data-subpage]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-subpage]')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/(#[a-z-]+)?$/);

  await page.locator('#work .project-card__link').nth(1).click();
  await expect(page).toHaveURL(/\/en\/work\/working-with-ai\/$/);
  await page.goBack();
  await expect(page.locator('[data-subpage]')).toBeHidden();
  await expect(page).toHaveURL(/\/en\/(#[a-z-]+)?$/);
});

test('chapter links switch the chapter inside the subpage; back still leads home', async ({
  page,
}) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  const subpage = page.locator('[data-subpage]');
  await subpage
    .getByRole('navigation', { name: 'Kapitel des Projekts' })
    .getByRole('link', { name: /Die KI-Werkzeuge/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/$/);
  await expect(subpage.locator('[data-case-slug="working-with-ai"]')).toBeVisible();
  await page.goBack();
  await expect(subpage).toBeHidden();
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
});

test('"All work" slides back and jumps to the projects', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  await page.locator('[data-subpage]').getByRole('link', { name: 'Alle Projekte' }).click();
  await expect(page.locator('[data-subpage]')).toBeHidden();
  await expect(page).toHaveURL(/\/de\/#work$/);
});

test('skill evidence links open the subpage at the right section', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await page.locator('#skills').getByRole('button', { name: 'KI-Orchestrierung' }).click();
  await page
    .locator('#skills .skills__detail')
    .getByRole('link', { name: /Zur Case Study/ })
    .click();
  await expect(page).toHaveURL(/\/de\/work\/working-with-ai\/#changes$/);
  await expect(page.locator('[data-subpage]').locator('#changes')).toBeFocused();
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
  test(`case page and open subpage have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/en/work/db-design-system/');
    // Same as for the subpage below: wait for transitions, half-faded text fails contrast.
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    );
    expect((await axe(page)).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    await page.goto('/en/');
    await page.locator('#work .project-card__link').first().click();
    await expect(page.locator('[data-subpage]')).toBeVisible();
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
    );
    expect((await axe(page)).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('the CV slides in from the home page', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('link', { name: 'Gesamter Lebenslauf' }).click();
  const subpage = page.getByRole('main', { name: 'Lea Perchermeier' });
  await expect(subpage).toBeVisible();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(subpage.getByRole('heading', { name: 'Berufserfahrung' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/de\/(#[a-z-]+)?$/);
});

test('a project opened from the CV returns to the CV', async ({ page }) => {
  await page.goto('/de/');
  await page.getByRole('link', { name: 'Gesamter Lebenslauf' }).click();
  const subpage = page.locator('[data-subpage]');
  await settled(page);
  const projectLink = subpage.locator('#projects a').first();
  await projectLink.scrollIntoViewIfNeeded();
  const scrollTop = await subpage.evaluate((d) => d.scrollTop);
  const href = await projectLink.getAttribute('href');
  await projectLink.click();
  await expect(page).toHaveURL(/\/de\/work\/[a-z-]+\/$/);
  await expect(subpage.locator('#cv-title')).toHaveCount(0);

  // The back button leads back to the CV, at the same place, with focus on the link.
  await subpage.getByRole('button', { name: 'Zurück zum Lebenslauf' }).click();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(subpage.locator('#cv-title')).toBeVisible();
  await expect(subpage.locator(`#projects a[href="${href}"]`)).toBeFocused();
  expect(Math.abs((await subpage.evaluate((d) => d.scrollTop)) - scrollTop)).toBeLessThan(2);

  // Back from a project does the same, Escape on the CV then leads home.
  await subpage.locator('#projects a').first().click();
  await expect(page).toHaveURL(/\/de\/work\/[a-z-]+\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/de\/cv\/$/);
  await expect(subpage.locator('#cv-title')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(subpage).toBeHidden();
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
