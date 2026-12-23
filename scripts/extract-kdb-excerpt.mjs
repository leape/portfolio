/**
 * Builds src/islands/knowledge/kdb-excerpt.generated.json: the excerpt of the DB UX
 * knowledge database (core-web, Apache-2.0) that the knowledge-base island of the case
 * study "working-with-ai" shows (Input Lea 22.12.2026).
 *
 * - Reads the local core-web checkout (read-only), path overridable with KDB_DIR.
 * - Components button, accordion, dialog; per component meta.json (id, name, status),
 *   documentation.json (short description and the first three guidelines in de and en),
 *   properties.json (the first five properties with both a code prop and a Figma name) and
 *   the numbered "## Regeln" list of guidelines.md (German only).
 * - Figma file keys, node ids and comments are dropped. Markdown links keep their text.
 * - Records branch and commit of the source. See licenses/DB-UX-NOTICE.md.
 *
 *     node scripts/extract-kdb-excerpt.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

const COMPONENTS = ['button', 'accordion', 'dialog'];
const LOCALES = ['de', 'en'];
const GUIDELINES = 3;
const PROPERTIES = 5;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const kdbDir = resolve(
  process.env.KDB_DIR ?? join(homedir(), 'Sites/core-web/packages/agent-cli/knowledge-database'),
);
const git = (...args) => execFileSync('git', ['-C', kdbDir, ...args], { encoding: 'utf8' }).trim();
const file = (component, name) => join(kdbDir, 'components', component, name);
const json = (component, name) => JSON.parse(readFileSync(file(component, name), 'utf8'));

/** Numbered items under "## Regeln", links reduced to their text, "**sollte**" as a word. */
function rules(markdown) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Regeln');
  if (start === -1) throw new Error('No "## Regeln" section');
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    const match = /^\d+\.\s+(.*)$/.exec(line.trim());
    if (!match) continue;
    items.push(
      match[1]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\*\*sollte\*\*/g, 'sollte')
        .trim(),
    );
  }
  return items;
}

function human(documentation, locale) {
  return {
    description: documentation.shortDescription[locale],
    guidelines: documentation.guidelines.slice(0, GUIDELINES).map((g) => ({
      headline: g.headline[locale],
      text: g.text[locale],
      ...(g.do ? { do: g.do.description[locale] } : {}),
      ...(g.dont ? { dont: g.dont.description[locale] } : {}),
    })),
  };
}

function property(p) {
  return {
    name: p.name,
    code: p.code.prop,
    figma: p.design.name,
    ...(p.values ? { values: p.values.map(String) } : {}),
    ...(p.default !== undefined && p.default !== null ? { default: String(p.default) } : {}),
  };
}

const components = COMPONENTS.map((id) => {
  const meta = json(id, 'meta.json');
  const documentation = json(id, 'documentation.json');
  const { properties } = json(id, 'properties.json');
  return {
    id: meta.id,
    name: meta.name,
    status: meta.status,
    human: Object.fromEntries(LOCALES.map((l) => [l, human(documentation, l)])),
    ai: {
      meta: { id: meta.id, status: meta.status },
      properties: properties
        .filter((p) => p.code && p.design)
        .slice(0, PROPERTIES)
        .map(property),
      rules: rules(readFileSync(file(id, 'guidelines.md'), 'utf8')),
    },
  };
});

const excerpt = {
  source: {
    repo: 'db-ux-design-system/core-web',
    branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
    commit: git('rev-parse', '--short', 'HEAD'),
  },
  components,
};
const text = JSON.stringify(excerpt);
if (/figmaNodeId|figmaFileKey|_comment/.test(text)) throw new Error('Figma ids in the excerpt');

const target = join(root, 'src/islands/knowledge/kdb-excerpt.generated.json');
mkdirSync(dirname(target), { recursive: true });
const config = (await prettier.resolveConfig(target)) ?? {};
const formatted = await prettier.format(text, { ...config, parser: 'json' });
writeFileSync(target, formatted);

console.error(
  `kdb-excerpt.generated.json: ${components
    .map((c) => `${c.id} (${c.ai.properties.length} properties, ${c.ai.rules.length} rules)`)
    .join(', ')} from ${excerpt.source.branch}@${excerpt.source.commit}`,
);
