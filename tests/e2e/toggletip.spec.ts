import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Figures behind a takeaway: popover of the design system without React. */
const path = '/en/work/db-design-system/';
const parts = (page: Page) => ({
  button: page.getByRole('button', { name: 'Figures', exact: true }).first(),
  panel: page.locator('.case__toggletip').first(),
});

/** Scrolls so that the button sits at the given share of the window height. */
const scrollTo = async (page: Page, share: number) => {
  await page
    .getByRole('button', { name: 'Figures', exact: true })
    .first()
    .evaluate((el, at) => {
      const box = el.closest('.subpage') ?? document.scrollingElement;
      const top = el.getBoundingClientRect().top - innerHeight * at;
      box?.scrollBy({ top, behavior: 'instant' });
    }, share);
};

test('mouse: hover opens above the button, a click keeps it open', async ({ page }) => {
  await page.goto(path);
  const { button, panel } = parts(page);
  await scrollTo(page, 0.6);
  await expect(panel).toBeHidden();

  await button.hover();
  await expect(panel).toBeVisible();
  const [b, p] = [await button.boundingBox(), await panel.boundingBox()];
  expect(p!.y + p!.height).toBeLessThanOrEqual(b!.y);
  await page.mouse.move(2, 2);
  await expect(panel).toBeHidden();

  await button.click();
  await page.mouse.move(2, 2);
  // Longer than the delay after which a popover opened by hover closes.
  await page.waitForTimeout(400);
  await expect(panel).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('#takeaways').analyze();
  expect(violations).toEqual([]);
  await button.click();
  await expect(panel).toBeHidden();
});

test('opens below the button without room above', async ({ page }) => {
  await page.goto(path);
  const { button, panel } = parts(page);
  await scrollTo(page, 0.04);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  const [b, p] = [await button.boundingBox(), await panel.boundingBox()];
  expect(p!.y).toBeGreaterThanOrEqual(b!.y + b!.height);
});

test('keyboard: Enter opens and moves the focus in, Escape closes and returns it', async ({
  page,
}) => {
  await page.goto(path);
  const { button, panel } = parts(page);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
});

test('subpage: the first Escape closes the figures, the second goes back', async ({ page }) => {
  await page.goto('/en/');
  await page.locator('main a[href="/en/work/db-design-system/"]').first().click();
  await expect(page).toHaveURL(/\/work\/db-design-system\/$/);
  const { button, panel } = parts(page);
  await scrollTo(page, 0.6);
  await button.hover();
  await expect(panel).toBeVisible();
  await button.click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\/work\/db-design-system\/$/);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/en\/(#.*)?$/);
});

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a tap opens it inside the window, a tap outside closes it', async ({ page }) => {
    await page.goto(path);
    const { button, panel } = parts(page);
    await button.tap();
    await expect(panel).toBeVisible();
    await expect(panel).toBeInViewport({ ratio: 1 });
    await page.locator('#takeaways-title').tap();
    await expect(panel).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a click opens the figures', async ({ page }) => {
    await page.goto(path);
    const { button, panel } = parts(page);
    await expect(panel).toBeHidden();
    await button.click();
    await expect(panel).toBeVisible();
  });
});
