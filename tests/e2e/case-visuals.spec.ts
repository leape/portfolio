import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Visuals of the three changes in the DB Design System case study (Input Lea 20./21.12.2026):
 * two playgrounds whose only controls are the values in the code panel, and a slideshow of
 * documentation screenshots.
 */
const page_ = (locale: 'de' | 'en') => `/${locale}/work/db-design-system/`;

/** Collects CSP violations and console errors. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const css = (locator: Locator, property: string) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

const axe = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

/** Scrolls a playground into view and waits until it is hydrated (values enabled). */
async function hydrated(change: Locator) {
  await change.locator('.case__visual').scrollIntoViewIfNeeded();
  const triggers = change.locator('.code-value__trigger');
  await expect(triggers.first()).toBeEnabled();
  return triggers;
}

/**
 * Changes a value in the code by keyboard only: Enter opens the popover with the current
 * value focused, ArrowDown moves to the wanted option, Enter picks it and the focus
 * returns to the trigger.
 */
async function pick(page: Page, scope: Locator, name: string, from: string, to: string) {
  const trigger = scope.getByRole('button', { name: `${name}: ${from}`, exact: true });
  await trigger.focus();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  const list = scope.getByRole('listbox', { name, exact: true });
  await expect(list).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(list.getByRole('option', { name: from, exact: true })).toBeFocused();
  await expect(list.getByRole('option', { name: from, exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const options = await list.getByRole('option').allTextContents();
  const steps = (options.indexOf(to) - options.indexOf(from) + options.length) % options.length;
  for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('option', { name: to, exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(scope.getByRole('button', { name: `${name}: ${to}`, exact: true })).toBeFocused();
}

test('foundation playground: the values in the code switch mode, density and colour by keyboard', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto(page_('de'));
  const change = page.locator('#change-1');
  await expect(await hydrated(change)).toHaveCount(3);
  const surface = change.getByTestId('foundation-surface');

  // Escape closes without a change and returns the focus.
  const modeTrigger = change.getByRole('button', { name: 'data-mode: light', exact: true });
  await modeTrigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(change.getByRole('listbox', { name: 'data-mode' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(change.getByRole('listbox')).toHaveCount(0);
  await expect(modeTrigger).toBeFocused();
  await expect(surface).toHaveAttribute('data-mode', 'light');

  const lightBg = await css(surface, 'background-color');
  await pick(page, change, 'data-mode', 'light', 'dark');
  await expect(surface).toHaveAttribute('data-mode', 'dark');
  expect(await css(surface, 'background-color')).not.toBe(lightBg);

  const regularPadding = await css(surface, 'padding-top');
  await pick(page, change, 'data-density', 'regular', 'functional');
  await expect(surface).toHaveAttribute('data-density', 'functional');
  expect(await css(surface, 'padding-top')).not.toBe(regularPadding);

  const neutralBg = await css(surface, 'background-color');
  await pick(page, change, 'data-color', 'neutral', 'informational');
  await expect(surface).toHaveAttribute('data-color', 'informational');
  expect(await css(surface, 'background-color')).not.toBe(neutralBg);

  const codeText = change.getByTestId('foundation-code');
  for (const part of [
    'data-mode="dark"',
    'data-color="informational"',
    'data-density="functional"',
  ]) {
    await expect(codeText).toContainText(part);
  }
  expect(errors).toEqual([]);
});

test('foundation playground: the colour context offers informational, not brand', async ({
  page,
}) => {
  await page.goto(page_('en'));
  const change = page.locator('#change-1');
  await hydrated(change);
  await change.getByRole('button', { name: 'data-color: neutral', exact: true }).click();
  const list = change.getByRole('listbox', { name: 'data-color' });
  await expect(list.getByRole('option')).toHaveText([
    'neutral',
    'informational',
    'successful',
    'critical',
  ]);
  // Mouse works too: a click picks the option.
  await list.getByRole('option', { name: 'informational' }).click();
  await expect(change.getByTestId('foundation-surface')).toHaveAttribute(
    'data-color',
    'informational',
  );
  // A click outside closes an open popover.
  await change.getByRole('button', { name: 'data-mode: light', exact: true }).click();
  await expect(change.getByRole('listbox', { name: 'data-mode' })).toBeVisible();
  await page.locator('#change-1 .case__visual-caption').click();
  await expect(change.getByRole('listbox')).toHaveCount(0);
});

test('button playground: the values in the code change the button by keyboard', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto(page_('de'));
  const change = page.locator('#change-2');
  await expect(await hydrated(change)).toHaveCount(5);
  const button = change.getByTestId('playground-button');
  await expect(button).toHaveAttribute('data-variant', 'brand');
  await expect(button.locator('svg.lucide-arrow-right')).toBeVisible();

  await pick(page, change, 'variant', 'brand', 'filled');
  await expect(button).toHaveAttribute('data-variant', 'filled');

  await pick(page, change, 'size', 'medium', 'small');
  await expect(button).toHaveAttribute('data-size', 'small');

  // Five whitelabel icons to choose from.
  await change.getByRole('button', { name: 'icon: arrow_right', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(change.getByRole('listbox', { name: 'icon' }).getByRole('option')).toHaveText([
    'arrow_right',
    'check',
    'plus',
    'magnifying_glass',
    'copy',
  ]);
  await page.keyboard.press('Escape');
  await pick(page, change, 'icon', 'arrow_right', 'check');
  await expect(button.locator('svg.lucide-check')).toBeVisible();

  await pick(page, change, 'showIcon', 'true', 'false');
  await expect(button.locator('svg')).toHaveCount(0);
  // Without a visible icon the code has no icon attribute.
  await expect(change.getByTestId('button-code')).not.toContainText('icon="');
  await expect(change.getByRole('button', { name: /^icon:/ })).toHaveCount(0);
  await pick(page, change, 'showIcon', 'false', 'true');
  await expect(button.locator('svg.lucide-check')).toBeVisible();
  await expect(change.getByTestId('button-code')).toContainText(/showIcon=\{true\}\s*icon="check"/);
  await pick(page, change, 'showIcon', 'true', 'false');

  await pick(page, change, 'disabled', 'false', 'true');
  await expect(button).toBeDisabled();

  const codeText = change.getByTestId('button-code');
  for (const part of ['variant="filled"', 'size="small"', 'showIcon={false}', 'disabled={true}']) {
    await expect(codeText).toContainText(part);
  }
  expect(errors).toEqual([]);
});

const slideAlt = {
  de: [
    /^Seite „Farben“ der Foundation/,
    /^Dokumentationsseite zum Button/,
    /^Übersichtsseite „Templates“/,
  ],
  en: [
    /^The foundation “Colors” page/,
    /^Button documentation page/,
    /^The “Templates” overview page/,
  ],
};
const slideFiles = ['docs-colors', 'docs-button', 'docs-templates'];

for (const locale of ['de', 'en'] as const) {
  test(`${locale}: documentation slideshow works by keyboard and shows the ${locale} screenshots`, async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto(page_(locale));
    const show = page.locator('#change-3 .slideshow');
    await show.scrollIntoViewIfNeeded();
    const region = show.getByRole('region');
    await expect(region).toHaveAttribute('aria-roledescription', 'carousel');
    const slides = show.locator('[data-slideshow-slide]');
    await expect(slides).toHaveCount(3);
    const next = show.getByRole('button', {
      name: locale === 'de' ? 'Nächstes Bild' : 'Next image',
    });
    const previous = show.getByRole('button', {
      name: locale === 'de' ? 'Vorheriges Bild' : 'Previous image',
    });
    await expect(next).toBeVisible();
    const status = show.locator('[data-slideshow-status]');
    const of = locale === 'de' ? 'von' : 'of';

    // Every slide has its alt text, a caption and the screenshot of its language.
    for (let i = 0; i < 3; i++) {
      const slide = slides.nth(i);
      await expect(slide.locator('img')).toHaveAttribute('alt', slideAlt[locale][i]!);
      await expect(slide.locator('picture source').first()).toHaveAttribute(
        'srcset',
        new RegExp(`${slideFiles[i]}-${locale}`),
      );
      await expect(slide.locator('figcaption')).not.toBeEmpty();
    }

    await expect(slides.nth(0)).toBeVisible();
    await expect(slides.nth(1)).toBeHidden();
    await expect(slides.nth(2)).toBeHidden();
    await expect
      .poll(() =>
        slides
          .nth(0)
          .locator('img')
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);

    await next.focus();
    await page.keyboard.press('Enter');
    await expect(slides.nth(1)).toBeVisible();
    await expect(slides.nth(0)).toBeHidden();
    await expect(status).toHaveText(`2 ${of} 3`);

    await page.keyboard.press('ArrowRight');
    await expect(slides.nth(2)).toBeVisible();
    await expect(status).toHaveText(`3 ${of} 3`);

    // Wraps around, and back again.
    await page.keyboard.press('Space');
    await expect(slides.nth(0)).toBeVisible();
    await previous.focus();
    await page.keyboard.press('Enter');
    await expect(slides.nth(2)).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(slides.nth(1)).toBeVisible();

    // No autoplay: nothing changes while waiting.
    await page.waitForTimeout(1500);
    await expect(slides.nth(1)).toBeVisible();
    await expect(page.locator('#change-3 .case__visual-caption')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('slideshow has no fade with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(page_('de'));
  const show = page.locator('#change-3 .slideshow');
  await show.scrollIntoViewIfNeeded();
  await show.getByRole('button', { name: 'Nächstes Bild' }).click();
  const slide = show.locator('[data-slideshow-slide]').nth(1);
  await expect(slide).toBeVisible();
  expect(await css(slide, 'animation-name')).toBe('none');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('visuals show their default state, values are disabled, all slides show', async ({
    page,
  }) => {
    await page.goto(page_('de'));
    const surface = page.getByTestId('foundation-surface');
    await expect(surface).toBeVisible();
    await expect(surface).toHaveAttribute('data-mode', 'light');
    await expect(surface).toHaveAttribute('data-density', 'regular');
    await expect(surface).toHaveAttribute('data-color', 'neutral');
    const button = page.getByTestId('playground-button');
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('data-variant', 'brand');

    // Three values in the foundation code, five in the button code, all disabled.
    await expect(page.locator('#change-1 .code-value__trigger')).toHaveCount(3);
    await expect(page.locator('#change-2 .code-value__trigger')).toHaveCount(5);
    const triggers = page.locator('.code-value__trigger');
    await expect(triggers).toHaveCount(8);
    for (let i = 0; i < 8; i++) await expect(triggers.nth(i)).toBeDisabled();
    // The code panel is the only control.
    await expect(
      page.locator('.playground [role="radio"], .playground [role="switch"]'),
    ).toHaveCount(0);
    await expect(page.getByTestId('foundation-code')).toContainText('data-color="neutral"');

    // Slideshow fallback: all three screenshots one below the other, no controls.
    const slides = page.locator('#change-3 [data-slideshow-slide]');
    await expect(slides).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(slides.nth(i)).toBeVisible();
    await expect(page.locator('#change-3 [data-slideshow-controls]')).toBeHidden();
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`hydrated playgrounds, open popover and slideshow have no axe violations (${scheme})`, async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(page_('en'));
    await hydrated(page.locator('#change-1'));
    await hydrated(page.locator('#change-2'));
    const show = page.locator('#change-3 .slideshow');
    await show.scrollIntoViewIfNeeded();
    await expect(show.locator('[data-slideshow-controls]')).toBeVisible();
    const violations = async () =>
      (await axe(page).include('#changes').analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
    expect(await violations()).toEqual([]);

    await page.locator('#change-2').getByRole('button', { name: 'variant: brand' }).click();
    await expect(page.locator('#change-2').getByRole('listbox')).toBeVisible();
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('the visuals work in the overlay on the home page without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  const overlay = page.getByRole('dialog');
  await expect(overlay).toBeVisible();
  const change = overlay.locator('#change-1');
  await hydrated(change);
  await pick(page, change, 'data-mode', 'light', 'dark');
  await expect(change.getByTestId('foundation-surface')).toHaveAttribute('data-mode', 'dark');
  // Escape in a popover closes only the popover, not the overlay.
  await change.getByRole('button', { name: 'data-mode: dark', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(change.getByRole('listbox')).toHaveCount(0);
  await expect(overlay).toBeVisible();

  // The slideshow starts in the cloned case study too.
  const show = overlay.locator('#change-3 .slideshow');
  await show.scrollIntoViewIfNeeded();
  await show.getByRole('button', { name: 'Nächstes Bild' }).click();
  await expect(show.locator('[data-slideshow-slide]').nth(1)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});
