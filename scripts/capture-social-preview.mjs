// Social preview and icons (M7, Lea 24.12.2026): one image for all pages and both languages.
// Run: node scripts/capture-social-preview.mjs
// Writes to public/ (served at the site root):
// - og-image.png: 1200 × 630, styled like the home page hero (Lea 28.12.2026): centred,
//   the name as the display headline, the role as the muted subline and the LeAI prompt
//   field with the domain. No Newton's cradle, it belongs to the 404 page only.
//   Language-neutral text, so one image fits de and en. Palette PNG, must stay under 300 KB.
// - apple-touch-icon.png: 180 × 180, the logo tile full bleed.
// - favicon.ico: 32 × 32 PNG in an ICO container (favicon.svg is written by hand).
// Rendered locally with the design system tokens and the self-hosted Bricolage font, no network.
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const OUT = new URL('../public/', import.meta.url);
const TOKENS = new URL('../node_modules/@leape/design-system/styles/tokens.css', import.meta.url);
const FONT = new URL(
  // The optical-size build the site loads (BaseLayout.astro), so the name matches the headlines.
  '../node_modules/@fontsource-variable/bricolage-grotesque/opsz.css',
  import.meta.url,
);
const AVATAR = new URL('../src/assets/leai/lea-avatar.jpg', import.meta.url);
const LOGO = new URL('../src/components/Logo.astro', import.meta.url);
const MAX_BYTES = 300_000;

const avatarData = (await readFile(AVATAR)).toString('base64');
const logoSource = await readFile(LOGO, 'utf8');
const letters = [...logoSource.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
if (letters.length !== 2) throw new Error('Expected the two letter paths in Logo.astro');
const logo = (size, rounded) => `<svg width="${size}" height="${size}" viewBox="0 0 50 50"
  style="display:block;${rounded ? 'border-radius:12px;' : ''}">
  <rect width="50" height="50" fill="hsl(var(--foreground))"/>
  <g fill="#fff">${letters.map((d) => `<path d="${d}"/>`).join('')}</g>
</svg>`;

const page = (body, size) => `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="${TOKENS.href}">
<link rel="stylesheet" href="${FONT.href}">
<style>
  html, body { margin: 0; width: ${size.width}px; height: ${size.height}px; overflow: hidden; }
  body {
    position: relative;
    box-sizing: border-box;
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    font-family: var(--ds-font-sans);
  }
  /* Mirrors .hero--tool in site.css, scaled to the 1200 × 630 canvas. */
  .og {
    height: 100%;
    box-sizing: border-box;
    display: grid;
    place-content: center;
    justify-items: center;
    text-align: center;
  }
  .og__name {
    margin: 0 0 22px;
    font: 700 112px/1.05 'Bricolage Grotesque Variable', var(--ds-font-sans);
    /* Pinned to the size the hero headline gets: the site's 68 px h1 at 1440 px wide. */
    font-variation-settings: 'opsz' 68;
    letter-spacing: -0.035em;
  }
  .og__role { margin: 0 0 56px; font: 400 36px/1.3 var(--ds-font-sans); color: hsl(var(--muted-foreground)); }
  .og__field {
    display: flex;
    align-items: center;
    gap: 18px;
    width: 720px;
    box-sizing: border-box;
    padding: 12px 12px 12px 18px;
    border: 1.5px solid hsl(var(--foreground) / 0.55);
    border-radius: 18px;
    text-align: start;
  }
  .og__avatar { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; }
  .og__url { flex: 1; font: 400 30px/1.2 var(--ds-font-sans); color: hsl(var(--foreground)); }
  .og__send {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: 6px;
    background: hsl(var(--foreground));
  }
</style>
</head>
<body>${body}</body>
</html>`;

const ogBody = `<div class="og">
  <p class="og__name">Lea Perchermeier</p>
  <p class="og__role">Senior Design Engineer · Design System Specialist</p>
  <div class="og__field">
    <img class="og__avatar" src="data:image/jpeg;base64,${avatarData}" alt="">
    <span class="og__url">lea-perchermeier.de</span>
    <span class="og__send"><svg width="28" height="28" viewBox="0 0 24 24" fill="none"
      stroke="hsl(var(--background))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 19V5M5 12l7-7 7 7"/></svg></span>
  </div>
</div>`;

/** ICO container with one 32 × 32 PNG (PNG-in-ICO, supported by all current browsers). */
const ico = (png) => {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count
  header.writeUInt8(32, 6); // width
  header.writeUInt8(32, 7); // height
  header.writeUInt8(0, 8); // colours
  header.writeUInt8(0, 9); // reserved
  header.writeUInt16LE(1, 10); // planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14); // size
  header.writeUInt32LE(22, 18); // offset
  return Buffer.concat([header, png]);
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const file = join(tmpdir(), 'social-preview.html');

const render = async (body, size, scale = 1) => {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: scale });
  const tab = await context.newPage();
  await writeFile(file, page(body, size), 'utf8');
  await tab.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  // Load the headline font explicitly and fail if it is missing, so the name never falls back
  // to the system sans unnoticed.
  await tab.evaluate(async () => {
    const faces = await document.fonts.load('700 112px "Bricolage Grotesque Variable"', 'Lea');
    if (faces.length === 0) throw new Error('Bricolage Grotesque did not load');
    await document.fonts.ready;
  });
  const shot = await tab.screenshot();
  await context.close();
  return shot;
};

const og = await render(ogBody, { width: 1200, height: 630 });
const ogPath = new URL('og-image.png', OUT).pathname;
await sharp(og).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(ogPath);

// Icons: the tile full bleed, rendered at 4× and scaled down for smooth letters.
const tile = await render(logo(180, false), { width: 180, height: 180 }, 4);
const touchPath = new URL('apple-touch-icon.png', OUT).pathname;
await sharp(tile).resize(180, 180).png({ compressionLevel: 9 }).toFile(touchPath);
const favicon = await sharp(tile).resize(32, 32).png({ compressionLevel: 9 }).toBuffer();
const icoPath = new URL('favicon.ico', OUT).pathname;
await writeFile(icoPath, ico(favicon));

await browser.close();

for (const path of [ogPath, touchPath, icoPath]) {
  const { size } = await stat(path);
  console.log(`${path}: ${size} bytes`);
}
const { size } = await stat(ogPath);
if (size >= MAX_BYTES) throw new Error(`og-image.png is ${size} bytes, limit ${MAX_BYTES}`);
