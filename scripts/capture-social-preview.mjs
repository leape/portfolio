// Social preview and icons (M7, Lea 24.12.2026): one image for all pages and both languages.
// Run: node scripts/capture-social-preview.mjs
// Writes to public/ (served at the site root):
// - og-image.png: 1200 × 630, light like the site: the LP logo, name, role and domain, and
//   the abstract Newton's cradle of the 404 page as the only ornament. Language-neutral
//   text, so one image fits de and en. Palette PNG, must stay under 300 KB.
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
const LOGO = new URL('../src/components/Logo.astro', import.meta.url);
const MAX_BYTES = 300_000;
// --site-accent in light mode (site.css).
const ACCENT = 'hsl(262 72% 52%)';

const logoSource = await readFile(LOGO, 'utf8');
const letters = [...logoSource.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
if (letters.length !== 2) throw new Error('Expected the two letter paths in Logo.astro');
const logo = (size, rounded) => `<svg width="${size}" height="${size}" viewBox="0 0 50 50"
  style="display:block;${rounded ? 'border-radius:12px;' : ''}">
  <rect width="50" height="50" fill="hsl(var(--foreground))"/>
  <g fill="#fff">${letters.map((d) => `<path d="${d}"/>`).join('')}</g>
</svg>`;

// The 404 cradle (src/pages/404.astro): five balls on strings, the first one lifted.
const cradle = () => {
  const balls = [1, 2, 3, 4, 5]
    .map((n) => {
      const x = 52 + n * 36;
      const lifted = n === 1;
      return `<g transform="rotate(${lifted ? 32 : 0} ${x} 24)">
        <line x1="${x}" y1="24" x2="${x}" y2="150" stroke="hsl(var(--muted-foreground))" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="${x}" cy="168" r="18" fill="${lifted ? ACCENT : 'hsl(var(--foreground) / 0.15)'}"/>
      </g>`;
    })
    .join('');
  return `<svg class="cradle" viewBox="0 0 320 220">
    <line x1="52" y1="24" x2="268" y2="24" stroke="hsl(var(--muted-foreground))" stroke-width="2" stroke-linecap="round"/>
    ${balls}
  </svg>`;
};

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
  .og { height: 100%; padding: 72px; box-sizing: border-box; display: grid; align-content: space-between; }
  .og__text { display: grid; gap: 14px; }
  .og__name {
    margin: 0;
    font: 700 104px/1 'Bricolage Grotesque Variable', var(--ds-font-sans);
    letter-spacing: -0.03em;
  }
  .og__role { margin: 0; font: 500 44px/1.2 var(--ds-font-sans); color: hsl(var(--muted-foreground)); }
  .og__url { margin: 6px 0 0; font: 600 30px/1.2 var(--ds-font-sans); color: ${ACCENT}; }
  .cradle { position: absolute; top: 40px; right: 56px; width: 440px; height: auto; overflow: visible; }
</style>
</head>
<body>${body}</body>
</html>`;

const ogBody = `<div class="og">
  ${logo(112, true)}
  <div class="og__text">
    <p class="og__name">Lea Perchermeier</p>
    <p class="og__role">Senior Design Engineer · Design System Specialist</p>
    <p class="og__url">lea-perchermeier.de</p>
  </div>
</div>
${cradle()}`;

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
  await tab.evaluate(() => document.fonts.ready);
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
