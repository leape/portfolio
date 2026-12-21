/**
 * Builds src/styles/db-ux/tokens.generated.css: the --db-* tokens the DB UX playgrounds
 * need, scoped to .db-playground so they never reach the rest of the site.
 *
 * - All token values and mappings (palettes, adaptive colours, densities, modes, spacing,
 *   sizing, typography, borders) are the whitelabel theme of the installed
 *   @db-ux/core-foundations (Apache-2.0). No values of @db-ux/db-theme are used.
 * - Only the brand palette is replaced by the portfolio's own red (CUSTOM_BRAND below).
 * - No icons, logos, images or url() values.
 * - Only tokens reachable from the button stylesheet, playground.css and the kept class
 *   rules are written.
 *
 *     node scripts/generate-db-ux-tokens.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

/**
 * Brand palette of the portfolio (Input Lea 21.12.2026): an own red, deliberately not the
 * DB red. Steps 0–14 use the OKLCH lightness of the whitelabel brand steps with hue 25.5°,
 * so every whitelabel contrast pairing keeps its ratio. The origin #dc0a1e has 5.12:1
 * against white (WCAG AA for the brand button text); hovered #b40019 7.11:1, pressed #970013 9.03:1.
 */
const CUSTOM_BRAND = {
  '--db-brand-0': '#260001',
  '--db-brand-1': '#380003',
  '--db-brand-2': '#4f0006',
  '--db-brand-3': '#67000a',
  '--db-brand-4': '#80000f',
  '--db-brand-5': '#990014',
  '--db-brand-6': '#bb001b',
  '--db-brand-7': '#d63738',
  '--db-brand-8': '#e4665f',
  '--db-brand-9': '#ef8e86',
  '--db-brand-10': '#f6b5ae',
  '--db-brand-11': '#fcdbd7',
  '--db-brand-12': '#fde9e7',
  '--db-brand-13': '#fef0ef',
  '--db-brand-14': '#fef8f7',
  '--db-brand-origin-base': '#dc0a1e',
  '--db-brand-origin-light-default': '#dc0a1e',
  '--db-brand-origin-light-hovered': '#b40019',
  '--db-brand-origin-light-pressed': '#970013',
  '--db-brand-origin-dark-default': '#dc0a1e',
  '--db-brand-origin-dark-hovered': '#b40019',
  '--db-brand-origin-dark-pressed': '#970013',
  '--db-brand-on-origin-light-default': '#ffffff',
  '--db-brand-on-origin-dark-default': '#ffffff',
};
/** Colour contexts the foundation playground offers. */
const COLOR_FAMILIES = ['neutral', 'informational', 'successful', 'critical'];

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const foundationsDir = dirname(require.resolve('@db-ux/core-foundations/package.json'));
const componentsDir = dirname(require.resolve('@db-ux/core-components/package.json'));
const version = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version;
const styles = (...parts) => join(foundationsDir, 'build/styles', ...parts);
const read = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Splits at a separator outside parentheses, brackets and quotes. */
function splitTop(text, separator) {
  const parts = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === separator && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** At-rules whose body is a declaration list, not nested rules. */
const FLAT_AT_RULES = /^@(property|font-face)\b/;

/**
 * Parses a stylesheet into blocks: { prelude, body } for rules and flat at-rules,
 * { prelude, children } for @media. Any other block at-rule (@supports, @layer,
 * @container, …) is an error, so new structures in the foundations are never dropped.
 */
function parse(text) {
  const blocks = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  let prelude = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{') {
      if (depth === 0) {
        prelude = text.slice(start, i).trim();
        start = i + 1;
      }
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) {
        const body = text.slice(start, i);
        if (prelude.startsWith('@media')) blocks.push({ prelude, children: parse(body) });
        else if (prelude.startsWith('@') && !FLAT_AT_RULES.test(prelude)) {
          throw new Error(`Unsupported at-rule "${prelude}"`);
        } else blocks.push({ prelude, body });
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) {
      start = i + 1;
    }
  }
  return blocks;
}

/** Declarations of a rule body as [property, value] pairs. */
function declarations(body) {
  return splitTop(body, ';').map((d) => {
    const colon = d.indexOf(':');
    return [d.slice(0, colon).trim(), d.slice(colon + 1).trim()];
  });
}

const normalise = (selector) => selector.replace(/\s+/g, '');
const ROOT_SELECTORS = new Set([':root', ':host,:root', ':is(:root,:host)']);
const isRoot = (prelude) => ROOT_SELECTORS.has(normalise(prelude));
const dropped = (name, value) => value.includes('url(') || name.startsWith('--db-logo');
const custom = (decls) => decls.filter(([p]) => p.startsWith('--'));

/** Base values from @property initial values. */
function properties(text) {
  const map = new Map();
  for (const block of parse(text)) {
    const match = /^@property\s+(--[\w-]+)$/.exec(block.prelude);
    if (!match || !block.body) continue;
    const initial = declarations(block.body).find(([p]) => p === 'initial-value');
    if (initial) map.set(match[1], initial[1]);
  }
  return map;
}

/** Custom property declarations of :root rules, top level and inside @media. */
function rootDeclarations(text) {
  const top = [];
  const media = [];
  for (const block of parse(text)) {
    if (block.children) {
      for (const child of block.children) {
        if (child.children) throw new Error(`Nested @media in "${block.prelude}"`);
        if (isRoot(child.prelude)) {
          media.push({ media: block.prelude, decls: custom(declarations(child.body)) });
        }
      }
    } else if (isRoot(block.prelude)) {
      top.push(...custom(declarations(block.body)));
    }
  }
  return { top, media };
}

/** Rewrites a selector list so it only matches inside (or on) .db-playground. */
function scope(prelude) {
  return splitTop(prelude, ',')
    .map((s) => {
      if (!/^[[.]/.test(s)) throw new Error(`Unexpected selector "${s}"`);
      return `.db-playground ${s}, .db-playground${s}`;
    })
    .join(', ');
}

/** Class rules (densities, colours), with @media nesting, scoped to .db-playground. */
function classRules(text) {
  return parse(text).map((block) =>
    block.children
      ? {
          media: block.prelude,
          rules: block.children.map((c) => ({
            selector: scope(c.prelude),
            decls: declarations(c.body),
          })),
        }
      : { rules: [{ selector: scope(block.prelude), decls: declarations(block.body) }] },
  );
}

// 1. Whitelabel values (@property initial values, then the default variables), every
//    :root rule including those inside @media.
const tokens = properties(read(styles('theme/rollup.css')));
const mediaRoots = [];
for (const file of [
  'defaults/default-variables.css',
  'defaults/default-root.css',
  'defaults/default-required.css',
]) {
  const { top, media } = rootDeclarations(read(styles(file)));
  for (const [name, value] of top) tokens.set(name, value);
  mediaRoots.push(...media);
}

// 2. Own brand red instead of the whitelabel brand palette.
for (const [name, value] of Object.entries(CUSTOM_BRAND)) {
  if (!tokens.has(name)) throw new Error(`Brand token ${name} is not in the whitelabel theme`);
  tokens.set(name, value);
}
const brandInMedia = mediaRoots.flatMap((m) => m.decls).find(([n]) => n in CUSTOM_BRAND);
if (brandInMedia) throw new Error(`Brand token ${brandInMedia[0]} is redefined inside @media`);

// 3. No url() values and no logos.
for (const [name, value] of tokens) if (dropped(name, value)) tokens.delete(name);
for (const m of mediaRoots) m.decls = m.decls.filter(([n, v]) => !dropped(n, v));

// 4. Mode, density and colour rules.
const modeRules = parse(read(styles('defaults/default-required.css')))
  .filter((b) => b.body && /^\[data-mode=(light|dark)\]$/.test(normalise(b.prelude)))
  .map((b) => ({ rules: [{ selector: scope(b.prelude), decls: declarations(b.body) }] }));
const densityRules = classRules(read(styles('density/classes/all.css')));
const colorRules = COLOR_FAMILIES.flatMap((family) =>
  classRules(read(styles(`colors/classes/${family}.css`))),
);

// 5. Closure of the referenced tokens.
const refs = (text) => [...text.matchAll(/var\(\s*(--db-[\w-]+)/g)].map((m) => m[1]);
const playgroundCss = readFileSync(join(root, 'src/styles/db-ux/playground.css'), 'utf8');
const buttonCss = read(join(componentsDir, 'build/components/button/button.css'));
const classGroups = [...modeRules, ...densityRules, ...colorRules];
const classValues = classGroups.flatMap((g) => g.rules.flatMap((r) => r.decls.map(([, v]) => v)));
const reachable = new Set();
const queue = [...refs(buttonCss), ...refs(playgroundCss), ...classValues.flatMap(refs)];
while (queue.length > 0) {
  const name = queue.pop();
  if (reachable.has(name)) continue;
  reachable.add(name);
  if (tokens.has(name)) queue.push(...refs(tokens.get(name)));
  for (const m of mediaRoots) {
    for (const [n, v] of m.decls) if (n === name) queue.push(...refs(v));
  }
}
const definedInMedia = new Set(mediaRoots.flatMap((m) => m.decls.map(([n]) => n)));
const unresolved = [...reachable].filter((n) => !tokens.has(n) && !definedInMedia.has(n)).sort();
const unresolvedOwn = refs(playgroundCss).filter((n) => unresolved.includes(n));

// 6. Output.
const decl = ([name, value]) => `  ${name}: ${value};`;
const rule = (selector, decls) => `${selector} {\n${decls.map(decl).join('\n')}\n}`;
const group = (g) => {
  const body = g.rules.map((r) => rule(r.selector, r.decls)).join('\n');
  return g.media ? `${g.media} {\n${body}\n}` : body;
};
const rootDecls = [...tokens]
  .filter(([n]) => reachable.has(n))
  .sort(([a], [b]) => (a < b ? -1 : 1));
const mediaGroups = mediaRoots
  .map((m) => ({ media: m.media, decls: m.decls.filter(([n]) => reachable.has(n)) }))
  .filter((m) => m.decls.length > 0)
  .map((m) => `${m.media} {\n${rule('.db-playground', m.decls)}\n}`);
const header = `/*
 * Generated by scripts/generate-db-ux-tokens.mjs – do not edit.
 * Whitelabel theme of @db-ux/core-foundations ${version(foundationsDir)} (Apache-2.0),
 * for @db-ux/core-components ${version(componentsDir)}, with the portfolio's own brand red.
 * No icons, logos or images. Scoped to .db-playground. See licenses/DB-UX-NOTICE.md.
 */`;
const css = [
  header,
  rule('.db-playground', rootDecls),
  ...mediaGroups,
  ...modeRules.map(group),
  ...densityRules.map(group),
  ...colorRules.map(group),
].join('\n\n');
const target = join(root, 'src/styles/db-ux/tokens.generated.css');
const config = (await prettier.resolveConfig(target)) ?? {};
const formatted = await prettier.format(css, { ...config, parser: 'css' });
writeFileSync(target, formatted);

console.error(
  `tokens.generated.css: ${rootDecls.length} root declarations, ${mediaGroups.length} @media groups, ${Buffer.byteLength(formatted)} bytes`,
);
if (unresolved.length > 0) console.error(`Unresolved: ${unresolved.join(', ')}`);
if (unresolvedOwn.length > 0) {
  console.error(`Tokens used in playground.css are missing: ${unresolvedOwn.join(', ')}`);
  process.exit(1);
}
