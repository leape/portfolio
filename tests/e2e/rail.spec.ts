import { expect, test } from '@playwright/test';

// Floating navigation rail (Input Lea 20.12.2026).

test('the rail holds logo, home sections, LeAI and settings, and no pages', async ({ page }) => {
  await page.goto('/de/');
  const rail = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await expect(rail.getByRole('link', { name: 'Lea Perchermeier, Startseite' })).toHaveAttribute(
    'href',
    '/de/',
  );
  const hrefs = await rail
    .locator('.rail__list a')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(['/de/#work', '/de/#skills', '/de/#about', '/de/#contact']);
  await expect(rail.getByRole('button', { name: 'LeAI' })).toBeVisible();
  await expect(rail.getByRole('button', { name: /Sprache und Farbschema/ })).toBeVisible();
});

test('the rail stays fixed while scrolling', async ({ page }) => {
  await page.goto('/de/');
  const rail = page.locator('.rail');
  const before = await rail.boundingBox();
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(200);
  expect(await rail.boundingBox()).toEqual(before);
});

test('settings open on hover and show language and colour scheme', async ({ page }) => {
  await page.goto('/de/');
  const panel = page.getByRole('group', { name: 'Sprache und Farbschema' });
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: /Sprache und Farbschema/ }).hover();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link', { name: /^DE/ })).toHaveAttribute('aria-current', 'true');
  await expect(panel.getByRole('radiogroup', { name: 'Farbschema' })).toBeVisible();
});

test('the LeAI button in the rail opens the chat on any page', async ({ page }) => {
  await page.goto('/de/cv/');
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'LeAI' })
    .click();
  await expect(page.getByRole('dialog', { name: 'LeAI' })).toBeVisible();
});

test('the rail stays visible and usable over the project overlay', async ({ page }) => {
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  await expect(page.locator('.case-overlay')).toBeVisible();
  const rail = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await expect(rail).toBeVisible();
  // Rail on top of the overlay: the element at its centre belongs to the rail.
  const onTop = await page.locator('.rail__logo').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  expect(onTop).toBe(true);
  // A section link closes the overlay and jumps there.
  await rail.getByRole('link', { name: 'Skills' }).click();
  await expect(page.locator('.case-overlay')).toBeHidden();
  await expect(page).toHaveURL(/\/de\/#skills$/);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 760 } });
  test('the rail is a bar at the bottom', async ({ page }) => {
    await page.goto('/de/');
    const box = await page.locator('.rail').boundingBox();
    expect(box && box.y + box.height).toBeGreaterThan(700);
  });
});
