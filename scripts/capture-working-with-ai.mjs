// Images for the case study "working-with-ai" (Input Lea 22.12.2026).
// Run: ONLY=placeholders node scripts/capture-working-with-ai.mjs
// Set "placeholders": stand-in for the screenshot Lea delivers later (the Custom Color
// Importer plugin). A local page with the design system tokens,
// a dashed frame, the title and "Platzhalter · Screenshot folgt", in light and dark, German
// and English, on the canvas of the documentation slides (1440 × 960 CSS px at 2×).
// Run: ONLY=kdb-card node scripts/capture-working-with-ai.mjs
// Set "kdb-card": the image of the chapter 2 card on the home page, one message: the same
// knowledge for AI and for people. Button rule 2 of the knowledge base (checked against
// src/islands/knowledge/kdb-excerpt.generated.json) as a few keys of data for AI and as a
// documentation excerpt with its Do example for people, as rows (AI on top, people below),
// in a wide and a portrait variant for narrow cards. Its radii follow the nested-surface rule
// of site.css ("Nested surfaces"), computed in the size the card shows the image (nestRadius).
// Run: ONLY=kdb-hero node scripts/capture-working-with-ai.mjs
// Set "kdb-hero": the same message side by side in 16:9 as the large entry image of the case
// page (heroImage, Lea 24.12.2026), at 2×, and its portrait variant for narrow screens
// (kdb-hero-mobile). Both show the data one property per line (Lea 24.12.2026), so they are
// separate from the card images. Also part of ONLY=kdb-card.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const OUT = new URL('../src/assets/work/working-with-ai/', import.meta.url);
const TOKENS = new URL('../node_modules/@leape/design-system/styles/tokens.css', import.meta.url);
const MODES = ['light', 'dark'];
const LANGS = ['de', 'en'];
const VIEWPORT = { width: 1440, height: 960 };

// The release notes slide is rendered by the site since 22.12.2026 (ReleaseNotesVisual.astro).
const PLACEHOLDERS = [
  {
    name: 'placeholder-color-importer',
    title: { de: 'Custom Color Importer', en: 'Custom Color Importer' },
  },
];
const NOTE = { de: 'Platzhalter · Screenshot folgt', en: 'Placeholder · screenshot to follow' };

const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const placeholderPage = ({ title, note, mode, lang }) => `<!doctype html>
<html lang="${lang}" data-theme="${mode}">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="${TOKENS.href}">
<style>
  html, body { margin: 0; height: 100%; }
  body {
    display: grid;
    padding: 72px;
    box-sizing: border-box;
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    font-family: var(--ds-font-sans);
  }
  .frame {
    display: grid;
    place-content: center;
    gap: 20px;
    text-align: center;
    border: 4px dashed hsl(var(--muted-foreground));
    border-radius: 24px;
    background: hsl(var(--muted));
  }
  h1 { margin: 0; font-size: 64px; font-weight: 600; letter-spacing: -0.01em; }
  p { margin: 0; font-size: 32px; color: hsl(var(--muted-foreground)); }
</style>
</head>
<body><div class="frame"><h1>${escape(title)}</h1><p>${escape(note)}</p></div></body>
</html>`;

// ONLY=<name> renders a single set, e.g. ONLY=placeholders.
const only = process.env.ONLY;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
const page = await context.newPage();

if (!only || only === 'placeholders') {
  const file = join(tmpdir(), 'working-with-ai-placeholder.html');
  for (const { name, title } of PLACEHOLDERS) {
    for (const lang of LANGS) {
      for (const mode of MODES) {
        await writeFile(
          file,
          placeholderPage({ title: title[lang], note: NOTE[lang], mode, lang }),
          'utf8',
        );
        await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
        await sharp(await page.screenshot())
          .png()
          .toFile(new URL(`${name}-${lang}-${mode}.png`, OUT).pathname);
      }
    }
  }
}

// Measured on 22.12.2026 (astro preview, /de/ and /en/, second chapter card hovered): at a
// 1440 × 900 viewport the card's .project-card__media is 436 × 430 CSS px (ratio 1.015, the
// same as chapter 1's 1200 × 1183); at 390 × 844 it is 300 × 375 (4:5), where the narrow shot
// shows. So the wide image is 568 × 560 CSS px (about 1.3 × the media width, text stays
// readable when scaled to the card), the stacked one 400 × 500 (4:5, so both tiles show
// uncropped), both at 3×. Recapture when the card content changes.
// Nested surfaces, same rule as site.css ("Nested surfaces"), in display px: tight (inset
// smaller than the outer radius) → outer − inset; loose → the child's own radius; at least
// NEST_MIN, never more than outer. Pills (999px) keep their shape.
const NEST_MIN = 4; // --ds-radius-sm
const FRAME_RADIUS = 6; // .project-card__media: --ds-radius-md inside the card
const nestRadius = (outer, inset, own = outer) =>
  Math.min(outer, Math.max(NEST_MIN, inset < outer ? outer - inset : own));

// display: the width of .project-card__media the image is shown at (measured above).
// inset: the padding around each nested surface in image CSS px (see the template CSS).
const KDB_CARD = [
  {
    name: 'kdb-card',
    viewport: { width: 568, height: 560 },
    layout: 'wide',
    display: 436,
    inset: { body: 30, tile: 24, doc: 22, stage: 10 },
  },
  {
    name: 'kdb-card-mobile',
    viewport: { width: 400, height: 500 },
    layout: 'stacked',
    display: 300,
    inset: { body: 20, tile: 18, doc: 12, stage: 10 },
  },
  // Large entry image of the case page (heroImage, Lea 24.12.2026): the same message side
  // by side in 16:9, AI left, "=" in the middle, People right. Shown in the full content
  // column (864 px inside the 16 px frame of .case__hero, whose image corner is 6 px like
  // the card's), so 2× is enough. As high as the content needs (Lea 24.12.2026: less empty
  // room above and below), 1120 × 560 (2:1).
  {
    name: 'kdb-hero',
    viewport: { width: 1120, height: 560 },
    layout: 'row',
    display: 864,
    scale: 2,
    inset: { body: 30, tile: 24, doc: 22, stage: 10 },
  },
  // Below 640 px the entry image is this portrait: the card's stacked rows with the data one
  // property per line, so it is taller than the card. Shown at about 318 px (390 px viewport
  // minus the page and frame padding), at 3×.
  {
    name: 'kdb-hero-mobile',
    viewport: { width: 400, height: 570 },
    layout: 'stacked',
    code: 'row',
    display: 318,
    inset: { body: 20, tile: 18, doc: 12, stage: 10 },
  },
];

/** Radii of the card image in image CSS px, from the rule in display px. */
const cardRadii = ({ viewport, display, inset }) => {
  const scale = display / viewport.width;
  const shown = (px) => px * scale;
  const image = (px) => Math.round((px / scale) * 2) / 2;
  const tile = nestRadius(FRAME_RADIUS, shown(inset.body), shown(12));
  const doc = nestRadius(tile, shown(inset.tile), shown(10));
  const stage = nestRadius(doc, shown(inset.doc), shown(8));
  const button = nestRadius(stage, shown(inset.stage), shown(4));
  return { tile: image(tile), doc: image(doc), stage: image(stage), button: image(button) };
};
// One message, poster-like (Input Lea 22.12.2026): no headline (the card title says it),
// little text. Two rows joined by a centred "=" (Input Lea 22.12.2026: rows instead of
// columns, so the area fills evenly; "AI" and "People" as small pills in the top right
// corner of each row, not as headings): "AI" on top with a few keys of Button rule 2 as
// compact data, "People" below as a documentation excerpt (heading and short rule text on
// the left, the Do example with its two buttons side by side on the right; in the portrait
// variant the text sits above the example). Rendered locally, no screenshot, no network.
const LABELS = {
  ai: { de: 'KI', en: 'AI' },
  human: { de: 'Menschen', en: 'People' },
  heading: { de: 'Button', en: 'Button' },
  rule: {
    de: 'Ein Brand-Button pro Viewport, sekundäre Aktionen schwächer.',
    en: 'One brand button per viewport, secondary actions weaker.',
  },
  do: { de: 'Do', en: 'Do' },
  buttons: { de: ['Abbrechen', 'Speichern'], en: ['Cancel', 'Save'] },
};
// Site colours (site.css): accent per mode, the dark code panel, the DB brand red of the
// playgrounds for the brand button.
const ACCENT = { light: 'hsl(262 72% 52%)', dark: 'hsl(262 90% 76%)' };
const ACCENT_SOFT = { light: 'hsl(262 90% 96%)', dark: 'hsl(262 40% 18%)' };
const BRAND = '#ec0016';
const FONT = new URL(
  '../node_modules/@fontsource-variable/bricolage-grotesque/index.css',
  import.meta.url,
);
const EXCERPT = new URL('../src/islands/knowledge/kdb-excerpt.generated.json', import.meta.url);

// The data of Button rule 2: the component, its property value and the limit, set compactly
// (two keys per line) on the cards; the stacked card gets one more line break. The entry
// images show one property per line (Lea 24.12.2026).
const k = (key) => `<span class="k">"${key}"</span>`;
const v = (value) => `<span class="v">${value}</span>`;
const CODE = {
  wide: `<span class="c">// guidelines.md</span>
{ ${k('id')}: ${v('"button"')}, ${k('variant')}: ${v('"brand"')},
  ${k('max')}: ${v('1')}, ${k('per')}: ${v('"viewport"')} }`,
  stacked: `<span class="c">// guidelines.md</span>
{ ${k('id')}: ${v('"button"')},
  ${k('variant')}: ${v('"brand"')},
  ${k('max')}: ${v('1')}, ${k('per')}: ${v('"viewport"')} }`,
  row: `<span class="c">// guidelines.md</span>
{
  ${k('id')}: ${v('"button"')},
  ${k('variant')}: ${v('"brand"')},
  ${k('max')}: ${v('1')},
  ${k('per')}: ${v('"viewport"')}
}`,
};

const kdbCardPage = ({ lang, mode, layout, code = layout, radii }) => `<!doctype html>
<html lang="${lang}" data-theme="${mode}">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="${TOKENS.href}">
<link rel="stylesheet" href="${FONT.href}">
<style>
  html, body { margin: 0; height: 100%; }
  body {
    display: grid;
    padding: 30px;
    box-sizing: border-box;
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    font-family: var(--ds-font-sans);
  }
  /* Rows: "AI" on top, the equals sign centred between, "People" below. */
  .tiles {
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    gap: 6px;
    min-height: 0;
  }
  .eq {
    justify-self: center;
    margin: 0;
    font: 700 40px/1 'Bricolage Grotesque Variable', var(--ds-font-sans);
    color: ${ACCENT[mode]};
  }
  .tile {
    position: relative;
    display: grid;
    align-content: center;
    padding: 50px 24px 30px;
    border-radius: ${radii.tile}px;
    min-height: 0;
  }
  /* The row's label as a small grey pill in the top right corner (.case__teaser-pill in
     site.css), so it reads as a label, not as content. */
  .label {
    position: absolute;
    top: 14px;
    right: 14px;
    margin: 0;
    padding: 4px 12px;
    border-radius: 999px;
    background: hsl(var(--border));
    color: hsl(var(--muted-foreground));
    font: 500 15px/1.2 var(--ds-font-sans);
  }
  /* The site's dark code panel (.code-panel in site.css). */
  .ai { background: #0d1117; color: #e1e4e8; border: 1px solid hsl(var(--border)); }
  .ai .label { background: hsl(0 0% 100% / 0.12); color: #c9d1d9; }
  .code {
    align-self: center;
    margin: 0;
    font: 600 20.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    white-space: pre;
  }
  .k { color: #b392f0; }
  .v { color: #79b8ff; }
  .c { color: #b1bac4; font-weight: 400; }
  /* The excerpt fills the row, its content centred, so no grey band stays empty. */
  .human { align-content: stretch; background: hsl(var(--muted)); }
  .human .label { background: hsl(var(--background)); }
  /* A documentation excerpt: heading and rule text on the left, the Do example on the right. */
  .doc {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: 18px;
    padding: 24px 22px;
    border-radius: ${radii.doc}px;
    background: hsl(var(--background));
  }
  .doc__text { display: grid; gap: 8px; }
  .doc h2 { margin: 0; font: 700 30px/1.1 'Bricolage Grotesque Variable', var(--ds-font-sans); }
  .doc__rule { margin: 0; font: 400 19px/1.35 var(--ds-font-sans); color: hsl(var(--muted-foreground)); }
  .do { display: grid; gap: 8px; }
  .do__badge {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: 3px 10px;
    border-radius: 999px;
    background: ${ACCENT_SOFT[mode]};
    color: hsl(var(--foreground));
    font: 700 16px/1.2 var(--ds-font-sans);
  }
  .do__badge span { color: ${ACCENT[mode]}; }
  /* The two buttons side by side, the secondary action first, the main action last. */
  .do__stage {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 10px;
    border-radius: ${radii.stage}px;
    background: hsl(var(--muted));
  }
  .button {
    padding: 8px 4px;
    border-radius: ${radii.button}px;
    font: 700 14px/1.2 var(--ds-font-sans);
    text-align: center;
  }
  .button--brand { border: 2px solid ${BRAND}; background: ${BRAND}; color: #fff; }
  .button--outlined { border: 2px solid hsl(var(--foreground)); }
  /* Narrow cards: the same rows in portrait, the excerpt's text above its Do example. */
  .stacked { padding: 20px 24px; }
  .stacked .tiles { gap: 4px; }
  .stacked .eq { font-size: 30px; }
  .stacked .tile { padding: 42px 18px 20px; }
  .stacked .label { top: 12px; right: 12px; font-size: 14px; }
  .stacked .code { font-size: 16px; line-height: 1.45; }
  .stacked .doc { grid-template-columns: none; align-content: center; gap: 12px; padding: 12px 14px; }
  .stacked .doc h2 { font-size: 20px; }
  .stacked .doc__rule { font-size: 15px; }
  .stacked .do__badge { font-size: 14px; }
  .stacked .do { gap: 6px; }
  .stacked .button { padding: 6px 4px; font-size: 14px; }
  /* Case page entry image: the two tiles side by side, the "=" between them. */
  .row { padding: 36px; }
  .row .tiles { grid-template-rows: none; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: stretch; gap: 14px; }
  .row .eq { align-self: center; font-size: 48px; }
  .row .human { align-content: center; }
  /* Larger type than the card, so the content fills the lower image (Lea 24.12.2026). */
  .row .tile { padding: 56px 30px 32px; }
  .row .code { font-size: 28px; }
  .row .doc { grid-template-columns: none; align-content: center; gap: 24px; padding: 30px 30px; }
  .row .doc__text { gap: 10px; }
  .row .doc h2 { font-size: 40px; }
  .row .doc__rule { font-size: 24px; }
  .row .do { gap: 10px; }
  .row .do__badge { font-size: 18px; }
  .row .button { padding: 12px 6px; font-size: 20px; }
</style>
</head>
<body class="${layout}">
  <div class="tiles">
    <section class="tile ai">
      <p class="label">${escape(LABELS.ai[lang])}</p>
      <p class="code">${CODE[code]}</p>
    </section>
    <p class="eq" aria-hidden="true">=</p>
    <section class="tile human">
      <p class="label">${escape(LABELS.human[lang])}</p>
      <div class="doc">
        <div class="doc__text">
          <h2>${escape(LABELS.heading[lang])}</h2>
          <p class="doc__rule">${escape(LABELS.rule[lang])}</p>
        </div>
        <div class="do">
          <p class="do__badge"><span>✓</span> ${escape(LABELS.do[lang])}</p>
          <div class="do__stage">
            <span class="button button--outlined">${escape(LABELS.buttons[lang][0])}</span>
            <span class="button button--brand">${escape(LABELS.buttons[lang][1])}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</body>
</html>`;

// ONLY=kdb-card renders the card images and the entry images, ONLY=kdb-hero the entry images.
if (!only || only === 'kdb-card' || only === 'kdb-hero') {
  // The card states Button rule 2 of the knowledge base; stop if the rule changes.
  const excerpt = JSON.parse(await readFile(EXCERPT, 'utf8'));
  const button = excerpt.components.find((c) => c.id === 'button');
  if (!button?.ai.rules[1]?.includes('maximal einen Brand-Button')) {
    throw new Error('Button rule 2 (one brand button per viewport) not in the excerpt');
  }
  const file = join(tmpdir(), 'working-with-ai-kdb-card.html');
  for (const mode of MODES) {
    for (const lang of LANGS) {
      for (const card of KDB_CARD) {
        const { name, viewport, layout, code, scale = 3 } = card;
        if (only === 'kdb-hero' && !name.startsWith('kdb-hero')) continue;
        const radii = cardRadii(card);
        const cardContext = await browser.newContext({ viewport, deviceScaleFactor: scale });
        const cardPage = await cardContext.newPage();
        await writeFile(file, kdbCardPage({ lang, mode, layout, code, radii }), 'utf8');
        await cardPage.goto(pathToFileURL(file).href, { waitUntil: 'load' });
        await cardPage.evaluate(() => document.fonts.ready);
        await sharp(await cardPage.screenshot())
          .png()
          .toFile(new URL(`${name}-${lang}-${mode}.png`, OUT).pathname);
        await cardContext.close();
      }
    }
  }
}

await browser.close();
console.log('Images written to', OUT.pathname);
