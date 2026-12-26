import { describe, expect, it } from 'vitest';
import { LEAI_UNKNOWN } from '../../src/lib/content/checks';
import { buildSearchIndex } from '../../src/lib/leai/index';
import { readContent } from '../../src/lib/content/load';
import {
  distance,
  match,
  normalise,
  related,
  search,
  suggest,
  tokens,
  type Lang,
  type MatchEntry,
} from '../../src/lib/leai/match';

const { bundle } = readContent();
if (!bundle) throw new Error('Content does not load');
const answers = bundle.leai.answers.filter((a) => a.id !== LEAI_UNKNOWN);

const entries = (lang: Lang): MatchEntry[] =>
  answers.map((a) => ({ id: a.id, phrases: [a.question[lang], ...a.variants[lang]] }));

describe('matcher basics', () => {
  it('normalises case, umlauts and punctuation', () => {
    expect(normalise('Über Größe, Fußball!')).toBe('ueber groesse fussball');
  });

  it('drops stop words but keeps questions made only of them', () => {
    expect(tokens('Was kannst du mit Figma?', 'de')).toEqual(['figma']);
    expect(tokens('Wer bist du?', 'de')).toEqual(['wer', 'bist', 'du']);
  });

  it('measures edit distance with an early stop', () => {
    expect(distance('figma', 'fgima')).toBe(1);
    expect(distance('plugnis', 'plugins')).toBe(1);
    expect(distance('plugins', 'plugin')).toBe(1);
    expect(distance('tokens', 'kiro')).toBe(2);
  });
});

// Test bank (Requirement 13.18): every question and variant reaches its own answer.
for (const lang of ['de', 'en'] as const) {
  describe(`test bank (${lang})`, () => {
    for (const answer of answers) {
      for (const phrase of [answer.question[lang], ...answer.variants[lang]]) {
        it(`"${phrase}" → ${answer.id}`, () => {
          expect(match(phrase, entries(lang), lang)).toMatchObject({
            kind: 'answer',
            id: answer.id,
          });
        });
      }
    }
  });
}

describe('free questions', () => {
  it('tolerates a typo in longer words', () => {
    expect(match('Welche Plugnis hast du gebaut', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'plugins',
    });
  });

  it('finds answers from a different phrasing', () => {
    expect(match('Arbeitest du mit künstlicher Intelligenz?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'ai',
    });
    expect(match('How do you use Kiro?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'ai',
    });
  });

  it('asks back when two answers fit equally well', () => {
    const result = match('Design System', entries('de'), 'de');
    expect(result.kind).toBe('choices');
    if (result.kind === 'choices') expect(result.ids.length).toBeGreaterThan(1);
  });

  it('does not ask back on a single shared word', () => {
    expect(match('Hast du Erfahrung mit Mobile Apps?', entries('de'), 'de')).toEqual({
      kind: 'unknown',
    });
  });

  it('offers only reasonably close questions as related', () => {
    expect(
      related('Hast du Erfahrung mit Mobile Apps?', entries('de'), 'de').length,
    ).toBeLessThanOrEqual(3);
    expect(related('Was ist dein Lieblingsessen?', entries('de'), 'de')).toEqual([]);
  });

  it('says it does not know instead of guessing', () => {
    expect(match('Was ist dein Lieblingsessen?', entries('de'), 'de')).toEqual({ kind: 'unknown' });
    expect(match('asdf qwer', entries('en'), 'en')).toEqual({ kind: 'unknown' });
    expect(match('', entries('en'), 'en')).toEqual({ kind: 'unknown' });
  });
});

describe('suggestions while typing', () => {
  it('suggests matching questions from a prefix', () => {
    expect(suggest('Plug', entries('de'), 'de')).toContain('plugins');
    expect(suggest('Tok', entries('en'), 'en')).toContain('tokens');
  });

  it('suggests nothing for one character', () => {
    expect(suggest('a', entries('de'), 'de')).toEqual([]);
  });

  it('returns at most three suggestions', () => {
    expect(suggest('Design', entries('de'), 'de').length).toBeLessThanOrEqual(3);
  });
});

describe('search over all site content', () => {
  const docs = buildSearchIndex(bundle, 'de');

  it('finds tools, CV entries and projects that no prepared answer covers', () => {
    expect(search('Hast du mit Jira gearbeitet?', docs, 'de').map((d) => d.id)).toContain(
      'tool:jira',
    );
    const agency = search('Scholz & Volkmer', docs, 'de').map((d) => d.href);
    // CV and STIHL direct; STIHL Career and Riese & Müller are hidden drafts (Lea, 23.12.2026).
    // The about text names Scholz & Volkmer too (Lea, 24.12.2026).
    expect(agency.length).toBe(3);
    expect(new Set(agency).size).toBe(3);
    expect(search('Logo Importer', docs, 'de')[0]?.href).toMatch(/^\/de\/work\/working-with-ai\//);
  });

  it('leaves hidden drafts out of the index', () => {
    for (const lang of ['de', 'en'] as const) {
      for (const doc of buildSearchIndex(bundle, lang)) {
        for (const slug of ['aldi-sued-digital', 'stihl-career', 'riese-mueller']) {
          expect(doc.id.startsWith(slug)).toBe(false);
          expect(doc.href).not.toContain(`/work/${slug}/`);
        }
      }
    }
  });
  it('returns nothing for unrelated questions', () => {
    expect(search('Was ist dein Lieblingsessen?', docs, 'de')).toEqual([]);
  });

  it('keeps [TODO] markers out of titles and texts', () => {
    for (const doc of docs) {
      expect(doc.title).not.toMatch(/TODO/);
      expect(doc.text).not.toMatch(/TODO/);
    }
  });
});
