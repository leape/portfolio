import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

/**
 * Short, muted video as a visual of a change (Handover Lea 23.12.2026): plays by itself only
 * at motion level "full", once, and pauses with one button below it; with reduced motion the
 * poster shows until the user presses play. Change 2 holds a second video with
 * `autoplay: false` and `loop: true` (Input Lea 23.12.2026).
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

test('the video works in the project overlay on the home page', async ({ page }) => {
  const errors = watchErrors(page);
  // A real case study in the overlay: STIHL direct, change 2. Its H.264 clip is answered with
  // the placeholder WebM, which Playwright's Chromium can play.
  await page.route(/\/content-page[^/]*\.mp4$/, (route) =>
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
  const overlay = page.getByRole('dialog');
  await expect(overlay).toBeVisible();
  const { figure } = await visual(page, overlay, 2);
  const video = figure.locator('video');
  await expect.poll(() => paused(video)).toBe(false);
  await expect.poll(() => time(video)).toBeGreaterThan(0);
  await figure.getByRole('button', { name: labels.de.pause }).click();
  await expect.poll(() => paused(video)).toBe(true);
  expect(errors).toEqual([]);
});
