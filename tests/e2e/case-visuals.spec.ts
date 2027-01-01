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
    /^Startseite der Dokumentation/,
    /^Tabelle der Größen-Tokens/,
    /^Playground der Seite „Button“/,
    /^Richtlinien der Seite „Textarea“/,
    /^Template „Login“/,
  ],
  en: [
    /^Documentation start page/,
    /^Table of sizing tokens/,
    /^Playground on the “Button” page/,
    /^Guidelines on the “Textarea” page/,
    /^The “Login” template/,
  ],
};
const slideFiles = [
  'docs-overview',
  'docs-sizing',
  'docs-button',
  'docs-textarea',
  'docs-template',
];
const last = slideFiles.length - 1;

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
    await expect(slides).toHaveCount(slideFiles.length);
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
    for (let i = 0; i < slideFiles.length; i++) {
      const slide = slides.nth(i);
      // A light and a dark version; only the light one shows in the light colour scheme.
      for (const mode of ['light', 'dark']) {
        const picture = slide.locator(`picture.case__visual-picture--${mode}`);
        await expect(picture.locator('img')).toHaveAttribute('alt', slideAlt[locale][i]!);
        await expect(picture.locator('source').first()).toHaveAttribute(
          'srcset',
          // The sizing screenshot is the same file for both languages.
          new RegExp(
            slideFiles[i] === 'docs-sizing'
              ? `docs-sizing-${mode}\\.`
              : `${slideFiles[i]}-${locale}-${mode}\\.`,
          ),
        );
      }
      await expect(slide.locator('picture.case__visual-picture--dark')).toBeHidden();
      await expect(slide.locator('figcaption')).not.toBeEmpty();
      // The caption links to the page shown.
      await expect(slide.locator('figcaption a')).toHaveAttribute(
        'href',
        /^https:\/\/design-system\.deutschebahn\.com\//,
      );
    }

    await expect(slides.nth(0)).toHaveAttribute('data-current', 'true');
    await expect(slides.nth(1)).toHaveAttribute('data-current', 'false');
    await expect(slides.nth(2)).toHaveAttribute('data-current', 'false');
    await expect
      .poll(() =>
        slides
          .nth(0)
          .locator('.case__visual-picture--light img')
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);

    await next.focus();
    await page.keyboard.press('Enter');
    await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
    await expect(slides.nth(0)).toHaveAttribute('data-current', 'false');
    await expect(status).toHaveText(`2 ${of} ${slideFiles.length}`);

    await page.keyboard.press('ArrowRight');
    await expect(slides.nth(2)).toHaveAttribute('data-current', 'true');
    await expect(status).toHaveText(`3 ${of} ${slideFiles.length}`);

    // Wraps around, and back again.
    for (let i = 3; i <= last; i++) {
      await page.keyboard.press('Space');
      await expect(slides.nth(i)).toHaveAttribute('data-current', 'true');
    }
    await page.keyboard.press('Space');
    await expect(slides.nth(0)).toHaveAttribute('data-current', 'true');
    await previous.focus();
    await page.keyboard.press('Enter');
    await expect(slides.nth(last)).toHaveAttribute('data-current', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(slides.nth(last - 1)).toHaveAttribute('data-current', 'true');
    await show.locator('[data-slideshow-dot]').nth(1).click();

    // Dots: the current one is marked, a click on another one switches to it.
    const dots = show.locator('[data-slideshow-dot]');
    await expect(dots).toHaveCount(slideFiles.length);
    await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
    await dots.nth(0).click();
    await expect(slides.nth(0)).toHaveAttribute('data-current', 'true');
    await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
    await dots.nth(1).click();

    // No autoplay: nothing changes while waiting.
    await page.waitForTimeout(1500);
    await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
    // One caption per slide, no extra caption for the whole gallery.
    await expect(page.locator('#change-3 .case__visual-caption')).toHaveCount(0);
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
  await expect(slide).toHaveAttribute('data-current', 'true');
  expect(await css(show.locator('[data-slideshow-track]'), 'transition-duration')).toBe('0s');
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

    // Slideshow fallback: all screenshots one below the other, no controls.
    const slides = page.locator('#change-3 [data-slideshow-slide]');
    await expect(slides).toHaveCount(slideFiles.length);
    for (let i = 0; i < slideFiles.length; i++) await expect(slides.nth(i)).toBeVisible();
    await expect(page.locator('#change-3 [data-slideshow-controls]:visible')).toHaveCount(0);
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
    await expect(show.locator('.slideshow__dots')).toBeVisible();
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

test('the visuals work in the subpage on the home page without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/de/');
  await page.locator('#work .project-card__link').first().click();
  const subpage = page.locator('[data-subpage]');
  await expect(subpage).toBeVisible();
  const change = subpage.locator('#change-1');
  await hydrated(change);
  await pick(page, change, 'data-mode', 'light', 'dark');
  await expect(change.getByTestId('foundation-surface')).toHaveAttribute('data-mode', 'dark');
  // Escape in a popover closes only the popover, not the subpage.
  await change.getByRole('button', { name: 'data-mode: dark', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(change.getByRole('listbox')).toHaveCount(0);
  await expect(subpage).toBeVisible();

  // The slideshow starts in the cloned case study too.
  const show = subpage.locator('#change-3 .slideshow');
  await show.scrollIntoViewIfNeeded();
  await show.getByRole('button', { name: 'Nächstes Bild' }).click();
  await expect(show.locator('[data-slideshow-slide]').nth(1)).toHaveAttribute(
    'data-current',
    'true',
  );
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('slideshow: arrows appear on hover, touch screens swipe without arrows', async ({
  browser,
}) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(page_('de'));
  const show = page.locator('#change-3 .slideshow');
  await show.scrollIntoViewIfNeeded();
  const arrow = show.locator('.slideshow__arrow--next');
  await page.mouse.move(0, 0);
  await expect.poll(() => arrow.evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
  await show.locator('.slideshow__stage').hover();
  await expect.poll(() => arrow.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  // Hover zones: left third only "previous", right third only "next".
  const prev = show.locator('.slideshow__arrow--prev');
  const zone = (await show.locator('.slideshow__stage').boundingBox())!;
  const opacity = (l: typeof arrow) => l.evaluate((e) => getComputedStyle(e).opacity);
  await page.mouse.move(zone.x + zone.width * 0.1, zone.y + zone.height / 2);
  await expect.poll(() => opacity(prev)).toBe('1');
  await expect.poll(() => opacity(arrow)).toBe('0');
  await page.mouse.move(zone.x + zone.width * 0.9, zone.y + zone.height / 2);
  await expect.poll(() => opacity(arrow)).toBe('1');
  await expect.poll(() => opacity(prev)).toBe('0');
  // A click and moving away: the arrow disappears again.
  await arrow.getByRole('button').click();
  await page.mouse.move(0, 0);
  await expect.poll(() => arrow.evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
  // Touchpad: a horizontal two-finger swipe moves on by one slide.
  const slides = show.locator('[data-slideshow-slide]');
  await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
  const stageBox = (await show.locator('.slideshow__stage').boundingBox())!;
  await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height / 2);
  await page.mouse.wheel(120, 0);
  await expect(slides.nth(2)).toHaveAttribute('data-current', 'true');
  await page.close();

  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await touch.goto(page_('de'));
  const stage = touch.locator('#change-3 .slideshow__stage');
  await stage.scrollIntoViewIfNeeded();
  await expect(touch.locator('#change-3 .slideshow__arrow--next')).toBeHidden();
  const box = (await stage.boundingBox())!;
  const cdp = await touch.context().newCDPSession(touch);
  const y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width * 0.8, y }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: box.x + box.width * 0.2, y }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(touch.locator('#change-3 [data-slideshow-slide]').nth(1)).toHaveAttribute(
    'data-current',
    'true',
  );
  await touch.close();
});

test('slideshow: arrow keys work without focus while it is in view; only the page name is linked', async ({
  page,
}) => {
  await page.goto(page_('de'));
  const show = page.locator('#change-3 .slideshow');
  await show.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const slides = show.locator('[data-slideshow-slide]');
  await expect(slides.nth(0)).toHaveAttribute('data-current', 'true');
  // Wait until the IntersectionObserver has reported the slideshow as in view.
  await expect
    .poll(() => show.evaluate((e) => (e as HTMLElement & { ratio: number }).ratio))
    .toBeGreaterThanOrEqual(0.5);
  await page.keyboard.press('ArrowRight');
  await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
  const caption = show.locator('[data-slideshow-caption]');
  // The link is external: a visually hidden hint says it opens in a new tab.
  await expect(caption.getByRole('link')).toHaveText('Größen-Tokens (öffnet in neuem Tab)');
  await expect(caption).toHaveText('Foundation – Größen-Tokens (öffnet in neuem Tab) je Dichte');
  // Out of view, the keys belong to the page again.
  await page.locator('#takeaways').evaluate((e) => e.scrollIntoView());
  await expect
    .poll(() => show.evaluate((e) => (e as HTMLElement & { ratio: number }).ratio))
    .toBeLessThan(0.5);
  await page.keyboard.press('ArrowRight');
  await expect(slides.nth(1)).toHaveAttribute('data-current', 'true');
});

test('slideshow: dark mode shows the dark screenshots, also by the theme switch', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(page_('de'));
  const slide = page.locator('#change-3 [data-slideshow-slide]').first();
  await slide.scrollIntoViewIfNeeded();
  await expect(slide.locator('picture.case__visual-picture--dark')).toBeVisible();
  await expect(slide.locator('picture.case__visual-picture--light')).toBeHidden();
  await expect
    .poll(() =>
      slide
        .locator('.case__visual-picture--dark img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  // A manual choice wins over the system setting.
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await expect(slide.locator('picture.case__visual-picture--light')).toBeVisible();
  await expect(slide.locator('picture.case__visual-picture--dark')).toBeHidden();
});
