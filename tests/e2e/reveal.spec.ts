import { expect, test } from '@playwright/test';

test('the hero leaves the start of the projects in view and offers a scroll cue', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/de/');
  const cue = page.getByRole('link', { name: 'Weiter zum Inhalt' });
  await expect(cue).toBeInViewport();
  const top = await page.locator('#work').evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeLessThan(900);
  await cue.click();
  await expect(page).toHaveURL(/#work$/);
});

test('sections below the fold fade in when scrolled into view', async ({ page }) => {
  await page.goto('/de/');
  const contact = page.locator('#contact');
  await expect(contact).toHaveClass(/reveal-pending/);
  expect(await contact.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  await contact.scrollIntoViewIfNeeded();
  await expect(contact).toHaveClass(/is-revealed/);
  await expect.poll(() => contact.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('sections only fade, without moving', async ({ page }) => {
    await page.goto('/de/');
    const contact = page.locator('#contact');
    await expect(contact).toHaveClass(/reveal-pending/);
    const transform = await contact.evaluate((el) => getComputedStyle(el).transform);
    expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(transform);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('all sections are visible', async ({ page }) => {
    await page.goto('/de/');
    expect(await page.locator('#contact').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  });
});
