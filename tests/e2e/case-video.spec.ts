import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

/**
 * Short, muted video as a visual of a change (Handover Lea 23.12.2026): plays by itself only
 * at motion level "full", once, and pauses with one button below it; with reduced motion the
 * poster shows until the user presses play. Change 2 holds a second video with
 * `autoplay: false` and `loop: true` (Input Lea 23.12.2026). Change 3 is a slideshow with an
 * image and two videos, switched by hand like images (Lea, 28.12.2026).
 *
 * The generated placeholder clips (VP9 WebM) sit on a fixture page rendered from
 * tests/fixtures/case-video.yaml in draft builds only, since Riese & Müller is a hidden draft
 * (Lea, 23.12.2026) and Playwright's Chromium cannot play the H.264 clips of STIHL direct.
 */
const page_ = (locale: 'de' | 'en') => `/${locale}/test/case-video/`;
const labels = {
  de: { play: 'Video abspielen', pause: 'Video pausieren', replay: 'Erneut abspielen' },
  en: { play: 'Play video', pause: 'Pause video', replay: 'Play again' },
} as const;

/** Collects CSP violations and console errors. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const axe = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

const paused = (video: Locator) => video.evaluate((v: HTMLVideoElement) => v.paused);
const time = (video: Locator) => video.evaluate((v: HTMLVideoElement) => v.currentTime);

/** The video visual of a change (default: the first), scrolled to the middle of the view. */
async function visual(page: Page, scope: Page | Locator = page, change = 1) {
  const figure = scope.locator(`#change-${change} .case__visual--video`);
  await figure.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  return {
    figure,
    light: figure.locator('video.case-video__media--light'),
    dark: figure.locator('video.case-video__media--dark'),
  };
}

test('plays by itself, once, and pauses and plays again by keyboard', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(page_('de'));
  const { figure, light, dark } = await visual(page);
  await expect(light).toBeVisible();
  await expect(dark).toBeHidden();
  // The script replaces the native controls with one button; the video has no sound.
  await expect(light).not.toHaveAttribute('controls');
  expect(await light.evaluate((v: HTMLVideoElement) => v.muted && !v.loop)).toBe(true);
  await expect(light).toHaveAttribute('poster', /placeholder-video-light\./);
  // One source of the description, so screen readers read it once.
  await expect(light).not.toHaveAttribute('aria-describedby');
  expect(await light.evaluate((v) => v.textContent?.trim())).toBe('');
  await expect(figure.locator('#video-description-video-fixture-1')).toHaveText(/Platzhaltervideo/);
  await expect(figure.locator('figcaption')).toHaveText(/Platzhaltervideo/);

  await expect.poll(() => paused(light)).toBe(false);
  await expect.poll(() => time(light)).toBeGreaterThan(0);

  const pause = figure.getByRole('button', { name: labels.de.pause, exact: true });
  await expect(pause).toBeVisible();
  await pause.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(light)).toBe(true);
  const play = figure.getByRole('button', { name: labels.de.play, exact: true });
  await expect(play).toBeFocused();
  await expect(play).toHaveAttribute('data-state', 'paused');
  // Paused stays paused, also when the video leaves the view and comes back.
  const at = await time(light);
  await page.waitForTimeout(600);
  expect(await time(light)).toBe(at);
  await page.locator('#takeaways').evaluate((e) => e.scrollIntoView());
  await visual(page);
  await page.waitForTimeout(300);
  expect(await paused(light)).toBe(true);

  await play.focus();
  await page.keyboard.press('Space');
  await expect.poll(() => paused(light)).toBe(false);
  await expect(figure.getByRole('button', { name: labels.de.pause })).toBeFocused();

  // No loop: at the end the button offers to play it again.
  const replay = figure.getByRole('button', { name: labels.de.replay, exact: true });
  await expect(replay).toBeVisible({ timeout: 10_000 });
  expect(await light.evaluate((v: HTMLVideoElement) => v.ended)).toBe(true);
  await expect(replay).toHaveAttribute('data-state', 'ended');
  await page.waitForTimeout(500);
  expect(await paused(light)).toBe(true);
  await replay.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(light)).toBe(false);
  expect(await time(light)).toBeLessThan(2);
  await expect(figure.getByRole('button', { name: labels.de.pause })).toBeFocused();
  expect(errors).toEqual([]);
});

test('pauses outside the view and goes on when it is back', async ({ page }) => {
  await page.goto(page_('en'));
  const { light } = await visual(page);
  await expect.poll(() => paused(light)).toBe(false);
  await page.locator('#related').evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await expect.poll(() => paused(light)).toBe(true);
  expect(await light.evaluate((v: HTMLVideoElement) => v.ended)).toBe(false);
  await visual(page);
  await expect.poll(() => paused(light)).toBe(false);
});

test('reduced motion: shows the poster and plays only when the user asks', async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(page_('en'));
  const { figure, light } = await visual(page);
  const play = figure.getByRole('button', { name: labels.en.play, exact: true });
  await expect(play).toBeVisible();
  await page.waitForTimeout(1000);
  expect(await paused(light)).toBe(true);
  expect(await time(light)).toBe(0);
  await expect(light).toHaveAttribute('poster', /placeholder-video-light\./);
  await play.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(light)).toBe(false);
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(light)).toBe(true);
  expect(errors).toEqual([]);
});

test('the site motion setting "reduced" stops a playing video', async ({ page }) => {
  await page.goto(page_('en'));
  const { figure, light } = await visual(page);
  await expect.poll(() => paused(light)).toBe(false);
  await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
  await expect.poll(() => paused(light)).toBe(true);
  await expect(figure.getByRole('button', { name: labels.en.play, exact: true })).toBeVisible();
});

test('dark mode plays the dark video, the theme switch swaps it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(page_('de'));
  const { figure, light, dark } = await visual(page);
  await expect(dark).toBeVisible();
  await expect(light).toBeHidden();
  await expect(dark).toHaveAttribute('poster', /placeholder-video-dark\./);
  await expect.poll(() => paused(dark)).toBe(false);
  expect(await paused(light)).toBe(true);
  // Pause at some point in the clip; the other variant continues there, not at 0.
  await expect.poll(() => time(dark)).toBeGreaterThan(0.5);
  await figure.getByRole('button', { name: labels.de.pause, exact: true }).click();
  await expect.poll(() => paused(dark)).toBe(true);
  const at = await time(dark);
  // A manual choice wins over the system setting.
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await expect(light).toBeVisible();
  await expect(dark).toBeHidden();
  await expect.poll(() => time(light)).toBeCloseTo(at, 1);
  expect(await paused(light)).toBe(true);
  await figure.getByRole('button', { name: labels.de.play, exact: true }).click();
  await expect.poll(() => paused(light)).toBe(false);
  expect(await time(light)).toBeGreaterThanOrEqual(at - 0.05);
  expect(await paused(dark)).toBe(true);
});

test('autoplay: false waits for the button, loop: true repeats while playing', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(page_('en'));
  const { figure } = await visual(page, page, 2);
  const video = figure.locator('video');
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute('poster', /placeholder-video-light\./);
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted && v.loop)).toBe(true);
  // In view at motion level "full", but it does not start by itself.
  const play = figure.getByRole('button', { name: labels.en.play, exact: true });
  await expect(play).toBeVisible();
  await page.waitForTimeout(1000);
  expect(await paused(video)).toBe(true);
  expect(await time(video)).toBe(0);
  await play.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(video)).toBe(false);
  const pause = figure.getByRole('button', { name: labels.en.pause, exact: true });
  await expect(pause).toBeFocused();
  // The 3-second clip starts over instead of ending: no replay state, still playing.
  await expect.poll(() => time(video), { timeout: 4_000 }).toBeGreaterThan(2);
  await expect.poll(() => time(video), { timeout: 4_000 }).toBeLessThan(1);
  expect(await video.evaluate((v: HTMLVideoElement) => v.ended || v.paused)).toBe(false);
  await expect(figure.getByRole('button', { name: labels.en.replay })).toHaveCount(0);
  await expect(pause).toHaveAttribute('data-state', 'playing');
  // The pause button still stops it.
  await page.keyboard.press('Enter');
  await expect.poll(() => paused(video)).toBe(true);
  await expect(play).toBeFocused();
  expect(errors).toEqual([]);
});

test('autoplay: false and loop: true change nothing under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(page_('de'));
  const first = await visual(page);
  const second = await visual(page, page, 2);
  await page.waitForTimeout(800);
  expect(await paused(second.figure.locator('video'))).toBe(true);
  await first.figure.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  expect(await paused(first.light)).toBe(true);
  await expect(
    second.figure.getByRole('button', { name: labels.de.play, exact: true }),
  ).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the native controls show and nothing plays by itself', async ({ page }) => {
    await page.goto(page_('de'));
    const { figure, light } = await visual(page);
    await expect(light).toBeVisible();
    await expect(light).toHaveAttribute('controls');
    await expect(light).toHaveAttribute('preload', 'none');
    expect(await paused(light)).toBe(true);
    await expect(figure.locator('[data-video-control]')).toBeHidden();
  });
  test('a gallery shows all slides, its videos with native controls', async ({ page }) => {
    await page.goto(page_('de'));
    const { slides, videos } = await gallery(page);
    await expect(slides).toHaveCount(3);
    for (const slide of await slides.all()) await expect(slide).toBeVisible();
    await expect(videos).toHaveCount(2);
    for (const video of await videos.all()) {
      await expect(video).toHaveAttribute('controls');
      expect(await paused(video)).toBe(true);
    }
    await expect(page.locator('#change-3 [data-video-control]').first()).toBeHidden();
  });
});

/** The slideshow of change 3: an image, a looping video and a video without autoplay. */
async function gallery(page: Page) {
  const figure = page.locator('#change-3 .case__visual--images');
  await figure.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const slides = figure.locator('[data-slideshow-slide]');
  return {
    figure,
    slides,
    videos: figure.locator('video'),
    second: slides.nth(1).locator('video'),
    third: slides.nth(2).locator('video'),
    next: figure.locator('[data-slideshow-next]'),
    prev: figure.locator('[data-slideshow-prev]'),
    controls: figure.locator('.slideshow__caption-row [data-video-control]'),
  };
}
const current = (slides: Locator, n: number) =>
  expect(slides.nth(n)).toHaveAttribute('data-current', 'true');

test.describe('videos in a gallery', () => {
  test('only the current slide plays; buttons and arrow keys switch', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(page_('de'));
    const { figure, slides, second, third, next, prev } = await gallery(page);
    await expect(figure.locator('.slideshow')).toHaveAttribute('data-ready', 'true');
    await expect(next).toHaveAccessibleName('Nächster Inhalt');
    await expect(prev).toHaveAccessibleName('Vorheriger Inhalt');
    await expect(figure.getByRole('region')).toHaveAccessibleName('Bilder und Videos');
    await current(slides, 0);
    await page.waitForTimeout(600);
    expect(await paused(second)).toBe(true);
    expect(await paused(third)).toBe(true);
    // The arrow button starts the second slide's video.
    await figure.hover();
    await next.click();
    await current(slides, 1);
    await expect.poll(() => paused(second)).toBe(false);
    expect(await second.evaluate((v: HTMLVideoElement) => v.muted && v.loop)).toBe(true);
    // ArrowRight moves on: the second video pauses and keeps its place, the third shows its
    // poster and a play button (autoplay: false).
    await page.keyboard.press('ArrowRight');
    await current(slides, 2);
    await expect.poll(() => paused(second)).toBe(true);
    const at = await time(second);
    expect(at).toBeGreaterThan(0);
    await page.waitForTimeout(600);
    expect(await paused(third)).toBe(true);
    expect(await time(third)).toBe(0);
    await expect(third).toHaveAttribute('poster', /placeholder-video-dark\./);
    await expect(figure.getByRole('button', { name: labels.de.play, exact: true })).toBeVisible();
    // ArrowLeft back: the second video goes on where it stopped.
    await page.keyboard.press('ArrowLeft');
    await current(slides, 1);
    await expect.poll(() => paused(second)).toBe(false);
    expect(await time(second)).toBeGreaterThanOrEqual(at - 0.05);
    // ArrowLeft again and the previous button: image slide, nothing plays.
    await page.keyboard.press('ArrowLeft');
    await current(slides, 0);
    await expect.poll(() => paused(second)).toBe(true);
    await figure.hover();
    await prev.click();
    await current(slides, 2);
    expect(errors).toEqual([]);
  });

  test('the gallery never advances by itself, also after a video ends', async ({ page }) => {
    await page.goto(page_('en'));
    const { figure, slides, second, next } = await gallery(page);
    await figure.hover();
    await next.click();
    await current(slides, 1);
    await expect.poll(() => paused(second)).toBe(false);
    // Longer than the 3-second clip.
    await page.waitForTimeout(4_000);
    await current(slides, 1);
    expect(await paused(second)).toBe(false);
  });

  test('one ghost control in the caption row, toggled by Space and Enter', async ({ page }) => {
    await page.goto(page_('de'));
    const { figure, slides, second, next, controls } = await gallery(page);
    // On the image slide no video control shows.
    await expect(controls.filter({ visible: true })).toHaveCount(0);
    await figure.hover();
    await next.click();
    await current(slides, 1);
    await expect(controls.filter({ visible: true })).toHaveCount(1);
    const pause = figure.getByRole('button', { name: labels.de.pause, exact: true });
    await expect(pause).toBeVisible();
    await expect(pause).toHaveClass(/ds-button--ghost/);
    await expect(pause).not.toHaveClass(/ds-button--outline/);
    // In the caption row, below the slide, not on it.
    await expect(figure.locator('.slideshow__caption-row').getByRole('button')).toHaveCount(1);
    await expect.poll(() => paused(second)).toBe(false);
    await pause.focus();
    await page.keyboard.press('Space');
    await expect.poll(() => paused(second)).toBe(true);
    const play = figure.getByRole('button', { name: labels.de.play, exact: true });
    await expect(play).toBeFocused();
    await expect(play).toHaveClass(/ds-button--ghost/);
    await page.keyboard.press('Enter');
    await expect.poll(() => paused(second)).toBe(false);
    // Moving on with the focus on the control hands the focus to the next button.
    await page.keyboard.press('ArrowRight');
    await current(slides, 2);
    await expect(controls.filter({ visible: true })).toHaveCount(1);
  });

  test('reduced motion: no video plays until its control is pressed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(page_('en'));
    const { figure, slides, second, next } = await gallery(page);
    await figure.hover();
    await next.click();
    await current(slides, 1);
    await page.waitForTimeout(800);
    expect(await paused(second)).toBe(true);
    expect(await time(second)).toBe(0);
    await figure.getByRole('button', { name: labels.en.play, exact: true }).click();
    await expect.poll(() => paused(second)).toBe(false);
  });

  test('a gallery with videos has no axe violations', async ({ page }) => {
    await page.goto(page_('en'));
    const { figure, slides, second, next } = await gallery(page);
    const violations = async () =>
      (await axe(page).include('#change-3').analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
    expect(await violations()).toEqual([]);
    await figure.hover();
    await next.click();
    await current(slides, 1);
    await expect.poll(() => paused(second)).toBe(false);
    // The caption fades in after a slide change; check it at full opacity.
    const caption = figure.locator('[data-slideshow-caption]');
    await expect(caption).not.toHaveAttribute('data-fading');
    await expect.poll(() => caption.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    expect(await violations()).toEqual([]);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`video visual has no axe violations, playing and paused (${scheme})`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(page_('en'));
    const { figure, light, dark } = await visual(page);
    const video = scheme === 'dark' ? dark : light;
    await expect.poll(() => paused(video)).toBe(false);
    const violations = async () =>
      (await axe(page).include('#change-1').analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
    expect(await violations()).toEqual([]);
    await figure.getByRole('button', { name: labels.en.pause }).click();
    await expect(figure.getByRole('button', { name: labels.en.play })).toBeVisible();
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('the video works in the project subpage on the home page', async ({ page }) => {
  const errors = watchErrors(page);
  // A real case study in the subpage: STIHL direct, change 2, a gallery whose second slide is a
  // video (Lea, 28.12.2026). Its H.264 clips are answered with the placeholder WebM, which
  // Playwright's Chromium can play.
  await page.route(/\/[^/]*\.mp4$/, (route) =>
    route.fulfill({
      path: fileURLToPath(
        new URL(
          '../../src/assets/work/video-fixture/placeholder-video-light.webm',
          import.meta.url,
        ),
      ),
      contentType: 'video/webm',
    }),
  );
  await page.goto('/de/');
  await page.locator('#work .project-card__link[href="/de/work/stihl-direct/"]').click();
  const subpage = page.locator('[data-subpage]');
  await expect(subpage).toBeVisible();
  const figure = subpage.locator('#change-2 .case__visual--images');
  await figure.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await figure.hover();
  await figure.locator('[data-slideshow-next]').click();
  const slide = figure.locator('[data-slideshow-slide]').nth(1);
  await expect(slide).toHaveAttribute('data-current', 'true');
  const video = slide.locator('video');
  await expect.poll(() => paused(video)).toBe(false);
  await expect.poll(() => time(video)).toBeGreaterThan(0);
  await figure.getByRole('button', { name: labels.de.pause }).click();
  await expect.poll(() => paused(video)).toBe(true);
  expect(errors).toEqual([]);
});
