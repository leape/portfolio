// Screenshots of the public DB Design System documentation for the case study slideshow
// (Input Lea 20.12.2026). Run: node scripts/capture-docs-screenshots.mjs
// The start page as a whole viewport, the other pages only in parts: the content column,
// without the navigation and the table of contents. No focus ring anywhere: the active
// element is blurred and focus styles are switched off for the shot.
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = 'https://design-system.deutschebahn.com';
const OUT = new URL('../src/assets/work/db-design-system/', import.meta.url);

/** Pages per language; `part` names the crop, `null` keeps the whole viewport. */
const shots = [
  { name: 'docs-overview', de: '/de/dokumentation/', en: '/documentation/', part: null },
  {
    name: 'docs-sizing',
    de: '/de/dokumentation/foundation/groessen/',
    en: '/documentation/foundation/sizing/',
    part: 'tokens',
  },
  {
    name: 'docs-button',
    de: '/de/dokumentation/komponenten/button/',
    en: '/documentation/components/button/',
    part: 'playground',
  },
  {
    name: 'docs-textarea',
    de: '/de/dokumentation/komponenten/textarea/',
    en: '/documentation/components/textarea/',
    part: 'guideline',
  },
  {
    name: 'docs-template',
    de: '/de/dokumentation/templates/login/',
    en: '/documentation/templates/login/',
    part: 'template',
  },
];

// Every image ends up on the same canvas (1440 × 960 CSS px at 2×), so all slides share one
// size. The start page is a whole 3:2 viewport; each crop is zoomed to fill the canvas, with
// a margin in the page background, and centred (Input Lea 20.12.2026: zoom into the crops).
const CANVAS = { width: 2880, height: 1920 };
const MARGIN = 96;
async function frame(buffer, path, crop, background) {
  const box = crop
    ? { width: CANVAS.width - 2 * MARGIN, height: CANVAS.height - 2 * MARGIN }
    : { width: CANVAS.width, height: CANVAS.height };
  const { data, info } = await sharp(buffer)
    .resize({ ...box, fit: 'inside' })
    .toBuffer({ resolveWithObject: true });
  const left = Math.round((CANVAS.width - info.width) / 2);
  const top = crop ? Math.round((CANVAS.height - info.height) / 2) : 0;
  await sharp({ create: { ...CANVAS, channels: 3, background } })
    .composite([{ input: data, left, top }])
    .png()
    .toFile(path);
}

const NO_FOCUS = `*:focus, *:focus-visible, *:focus-within {
  outline: none !important; box-shadow: none !important; }`;
const HEADER = 76;
const PAD = 24;

// Light and dark mode (Input Lea 21.12.2026). The documentation stores the mode in
// localStorage ('db-ux-mode') and does not follow prefers-color-scheme.
const MODES = ['light', 'dark'];
const START = { width: 1440, height: 960 };

const browser = await chromium.launch();
// 3× so the zoomed crops stay sharp on the 2× canvas.
// One page per mode, each with the mode set before any page script runs.
const pages = {};
for (const m of MODES) {
  const context = await browser.newContext({ viewport: START, deviceScaleFactor: 3 });
  await context.addInitScript((value) => localStorage.setItem('db-ux-mode', value), m);
  pages[m] = await context.newPage();
}
let page;

/** Background of the page, for the canvas margin. */
const pageBackground = () =>
  page.evaluate(() => {
    for (const el of [document.body, document.documentElement]) {
      const c = getComputedStyle(el).backgroundColor;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c;
    }
    return '#ffffff';
  });

const blur = () =>
  page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });

/** Scrolls an element to the top, below the sticky header, with some room above it. */
async function scrollToTop(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.mouse.move(800, 500);
  await page.mouse.wheel(0, -60);
  await page.waitForTimeout(500);
}

async function box(locator, what) {
  const b = await locator.first().boundingBox();
  if (!b) throw new Error(`No ${what}`);
  return b;
}

// ONLY=<name> captures a single screenshot set, e.g. ONLY=docs-home.
const only = process.env.ONLY;

for (const shot of shots) {
  if (only && shot.name !== only) continue;
  for (const lang of ['de', 'en']) {
    for (const mode of MODES) {
      page = pages[mode];
      // The sizing tokens look the same in both languages: one file per mode.
      if (shot.name === 'docs-sizing' && lang === 'en') continue;
      await page.setViewportSize(shot.part ? { width: 1440, height: 2000 } : START);
      await page.goto(BASE + shot[lang], { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: NO_FOCUS });
      await blur();
      const file =
        shot.name === 'docs-sizing'
          ? `${shot.name}-${mode}.png`
          : `${shot.name}-${lang}-${mode}.png`;
      const path = new URL(file, OUT).pathname;
      const background = await pageBackground();

      if (!shot.part) {
        await page.mouse.move(0, START.height - 1);
        await page.waitForTimeout(400);
        await frame(await page.screenshot(), path, false, background);
        continue;
      }

      let top;
      let bottom;
      // Set for crops of a single element; otherwise the content column is the width.
      let area = null;
      if (shot.part === 'tokens') {
        // Only the table of the first token group (Input Lea 20.12.2026): open the group,
        // then crop to the table, without the section heading and the group's summary.
        const heading = page.locator('h2', { hasText: /^Tokens$/ }).first();
        const group = heading.locator('xpath=following::summary[1]');
        if (await group.count()) await group.click();
        await heading.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await page.mouse.move(800, 500);
        await page.mouse.wheel(0, -110);
        await page.waitForTimeout(500);
        const table = heading.locator('xpath=following::table[1]');
        area = await box(table, 'token table');
        top = Math.max(HEADER, area.y);
        // End on the bottom border of a whole table row (md), so no row is cut.
        const row = await box(table.locator('tbody tr').nth(4), 'token row');
        bottom = row.y + row.height + 1;
      } else if (shot.part === 'playground') {
        // The playground with its heading: preview and settings (Input Lea 21.12.2026).
        const playground = page.locator('.component-playground-root');
        const heading = playground.first().locator('xpath=preceding::h2[1]');
        await scrollToTop(heading);
        area = await box(playground, 'playground');
        const h = await box(heading, 'playground heading');
        top = Math.max(h.y - PAD, HEADER);
        bottom = area.y + area.height;
      } else if (shot.part === 'guideline') {
        // The guidelines heading and the first Do/Don't pair with its explanations.
        const more = page.locator('.collapse-button').first();
        if (await more.count()) await more.click();
        await page.waitForTimeout(400);
        const heading = page
          .locator('.collapsible-wrapper')
          .first()
          .locator('xpath=..')
          .locator('h2');
        await scrollToTop(heading);
        const h = await box(heading, 'guidelines heading');
        const pair = await box(page.locator('.guideline-examples'), 'Do/Don’t examples');
        top = Math.max(h.y - PAD, HEADER);
        bottom = pair.y + pair.height + PAD;
      } else {
        // The first template: its preview with the code below. A lower preview and a taller
        // code block, so more of the code shows (Input Lea 20.12.2026). The preview scales the
        // template page by its width; at a lower page height the frame shrinks by that scale.
        const example = page.locator('figure.template-example').first();
        const scale = await example
          .locator('.template-example-frame')
          .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
        const viewportPad = 32;
        await page.addStyleTag({
          content: `.template-example-frame { block-size: 560px !important; }
          .template-example-viewport { block-size: ${560 * scale + viewportPad}px !important; }
          .template-code-body[data-expanded='false'] pre { max-block-size: 360px !important; }`,
        });
        await page.waitForTimeout(800);
        const card = example.locator('.template-example-card');
        await scrollToTop(card);
        const c = await box(card, 'template preview');
        const e = await box(example, 'template example');
        // Little room above: the template description ends just above the preview.
        top = Math.max(c.y - 12, HEADER);
        bottom = e.y + e.height + PAD;
      }
      await blur();
      // No hover state anywhere: the pointer rests outside the page content.
      const vp = page.viewportSize();
      await page.mouse.move(vp.width - 1, vp.height - 1);
      await page.waitForTimeout(300);
      // The content column only: no navigation on the left, no table of contents on the right.
      // The section starts at the navigation border; one pixel in, the border stays out.
      const col = await box(
        page.locator('.dba-main-content > section.db-section'),
        `content column on ${shot[lang]}`,
      );
      const x = area ? area.x : col.x + 1;
      const width = area ? area.width : col.width - 1;
      const shotBuffer = await page.screenshot({
        clip: { x, y: top, width, height: bottom - top },
      });
      await frame(shotBuffer, path, true, background);
    }
  }
}

// Start page of the platform for the focus card on the home page (Input Lea 22.12.2026):
// at 1200 CSS px width in the ratio of the card's image area at full width (436 × 430 px,
// about 1200 × 1183), so it shows uncropped there; and the mobile view for narrow cards,
// at 480 × 900 (narrower, the headline breaks inside words). Saved at 2×.
// Each also yields a crop for the large entry image of the case page (heroImage, Lea
// 24.12.2026): from the top with the documentation's navigation through the title area, without
// the demo dashboard below (Lea 24.12.2026: navigation instead of the cut-off demo). It ends
// 40 CSS px below the hero (page background) and is extended with the page background to
// `height` image px of the saved 2× file. Wide: 16:9; mobile: portrait.
const HOME = [
  {
    name: 'docs-home',
    viewport: { width: 1200, height: 1183 },
    hero: { name: 'docs-home-hero', height: 1350 },
  },
  {
    name: 'docs-home-mobile',
    viewport: { width: 480, height: 900 },
    hero: { name: 'docs-home-hero-mobile', height: 1250 },
  },
];
if (!only || only === 'docs-home') {
  for (const { name, viewport, hero } of HOME) {
    for (const lang of ['de', 'en']) {
      for (const mode of MODES) {
        page = pages[mode];
        await page.setViewportSize(viewport);
        await page.goto(BASE + (lang === 'de' ? '/de/' : '/'), { waitUntil: 'networkidle' });
        await page.addStyleTag({ content: NO_FOCUS });
        // Less room above and below the hero, so more of the demo below shows
        // (Input Lea 22.12.2026): no full-height hero, no overlap of the next section.
        await page.addStyleTag({
          content: `.home-page-hero { min-height: 0 !important; padding-block: 48px 0 !important; }
            .home-page-hero + .db-section { margin-top: 0 !important; padding-top: 48px !important; }`,
        });
        await blur();
        await page.mouse.move(0, viewport.height - 1);
        await page.waitForTimeout(600);
        const shot = await sharp(await page.screenshot())
          .resize({ width: viewport.width * 2 })
          .png()
          .toBuffer();
        await sharp(shot).toFile(new URL(`${name}-${lang}-${mode}.png`, OUT).pathname);
        const end = await box(page.locator('.home-page-hero'), 'home page hero');
        const cut = Math.round((end.y + end.height + 40) * 2);
        if (cut > hero.height) throw new Error(`Title area taller than ${hero.height} px`);
        const [r, g, b] = (await pageBackground()).match(/\d+/g).map(Number);
        await sharp(shot)
          .extract({ left: 0, top: 0, width: viewport.width * 2, height: cut })
          .extend({ bottom: hero.height - cut, background: { r, g, b } })
          .png()
          .toFile(new URL(`${hero.name}-${lang}-${mode}.png`, OUT).pathname);
      }
    }
  }
}

await browser.close();
console.log('Screenshots written to', OUT.pathname);
