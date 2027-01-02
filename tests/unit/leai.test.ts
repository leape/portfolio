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
    const result = match('Nutzt du KI?', entries('de'), 'de');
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
    // Not the favourite component (the button) either.
    expect(match('What is your favourite food?', entries('en'), 'en')).toEqual({ kind: 'unknown' });
    expect(match('What is the weather like?', entries('en'), 'en')).toEqual({ kind: 'unknown' });
    expect(match('asdf qwer', entries('en'), 'en')).toEqual({ kind: 'unknown' });
    expect(match('', entries('en'), 'en')).toEqual({ kind: 'unknown' });
  });
});

describe('out-of-scope questions (catalogue Nr. 36–43, R2.8)', () => {
  const outOfScope = answers.filter((a) => a.outOfScope);
  it('cover salary, availability, terms, DB internals, next step, rail, private, confidential', () => {
    expect(outOfScope.map((a) => a.id).sort()).toEqual(
      [
        'oos-availability',
        'oos-conditions',
        'oos-confidential',
        'oos-internal',
        'oos-next-step',
        'oos-private',
        'oos-rail',
        'oos-salary',
      ].sort(),
    );
  });
  it('are recognised in free questions before the site search', () => {
    expect(match('Wie hoch ist dein Gehalt?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-salary',
    });
    expect(match('Arbeitest du in Teilzeit?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-conditions',
    });
    expect(match('What is your salary?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'oos-salary',
    });
    expect(match('Dein Alter?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-private',
    });
    expect(match('Train ticket', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'oos-rail',
    });
  });
  it('point to the e-mail, except rail questions, which point to the case study', () => {
    for (const a of outOfScope) {
      for (const lang of ['de', 'en'] as const) {
        if (a.id === 'oos-rail') expect(a.answer[lang]).not.toContain('@');
        else expect(a.answer[lang], `${a.id} ${lang}`).toContain('hallo@lea-perchermeier.de');
      }
    }
  });
  it('are never suggestions or follow-ups', () => {
    const ids = new Set(outOfScope.map((a) => a.id));
    expect(bundle.leai.suggestions.filter((id) => ids.has(id))).toEqual([]);
    for (const a of bundle.leai.answers) {
      expect(
        a.followUps.filter((id) => ids.has(id)),
        a.id,
      ).toEqual([]);
    }
  });
});
describe('out-of-scope answers do not catch work questions (catalogue Nr. 43.2)', () => {
  const oos = new Set(answers.filter((a) => a.outOfScope).map((a) => a.id));
  const caught = (text: string, lang: Lang) => {
    const result = match(text, entries(lang), lang);
    if (result.kind === 'answer') return oos.has(result.id);
    // Choices with only out-of-scope answers are answered with the best of them.
    return result.kind === 'choices' && result.ids.every((id) => oos.has(id));
  };
  const tools = bundle.skills.tools.flatMap((group) => group.items);
  for (const lang of ['de', 'en'] as const) {
    it(`leaves tool names and synonyms to the search (${lang})`, () => {
      for (const tool of tools) {
        for (const name of [tool.label, ...(tool.synonyms?.[lang] ?? [])]) {
          const asked = lang === 'de' ? `Kannst du ${name}?` : `Can you use ${name}?`;
          expect(caught(name, lang), name).toBe(false);
          expect(caught(asked, lang), asked).toBe(false);
        }
      }
    });
  }
  it('leaves "After Effects" to the search for Adobe Creative Cloud', () => {
    for (const lang of ['de', 'en'] as const) {
      expect(match('After Effects', entries(lang), lang)).toEqual({ kind: 'unknown' });
    }
    expect(match('Kannst du After Effects?', entries('de'), 'de')).toEqual({ kind: 'unknown' });
    expect(match('Can you use After Effects?', entries('en'), 'en')).toEqual({ kind: 'unknown' });
  });
  it('answers opinions on work topics without the confidential answer', () => {
    expect(caught('Was hältst du von Figma?', 'de')).toBe(false);
    expect(caught('Was hältst du von KI?', 'de')).toBe(false);
    expect(caught('What do you think of Figma?', 'en')).toBe(false);
    expect(caught('What do you think of AI?', 'en')).toBe(false);
    expect(match('Was hältst du von deinen Kolleg*innen?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-confidential',
    });
    expect(match('What do you think of your colleagues?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'oos-confidential',
    });
  });
});
describe('location questions reach the region, the exact address stays private (review B3)', () => {
  it('answers where Lea lives with the way of working', () => {
    for (const [text, lang] of [
      ['Wo wohnst du?', 'de'],
      ['Wo lebst du?', 'de'],
      ['Wohnst du in Frankfurt?', 'de'],
      ['In welcher Stadt wohnst du?', 'de'],
      ['Wo kommst du her?', 'de'],
      ['Woher kommst du?', 'de'],
      ['Where do you live?', 'en'],
      ['Where are you based?', 'en'],
      ['Where are you located?', 'en'],
      ['Which city do you live in?', 'en'],
      ['Where are you from?', 'en'],
    ] as const) {
      expect(match(text, entries(lang), lang), text).toMatchObject({
        kind: 'answer',
        id: 'way-of-working',
      });
    }
  });
  it('keeps the exact address out of scope', () => {
    expect(match('Wo wohnst du genau?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-private',
    });
    expect(match('Where exactly do you live?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'oos-private',
    });
    expect(match('Was ist deine Adresse?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'oos-private',
    });
    expect(match('What is your address?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'oos-private',
    });
  });
  it('still answers e-mail questions with the contact answer', () => {
    expect(match('Was ist deine E-Mail-Adresse?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
      id: 'contact',
    });
    expect(match('What is your email address?', entries('en'), 'en')).toMatchObject({
      kind: 'answer',
      id: 'contact',
    });
  });
});
describe('follow-up round answers (lea-input.md, 24.12.2026)', () => {
  const byId = (id: string) => bundle.leai.answers.find((a) => a.id === id)!;
  it('has no answer on exchange with other railways', () => {
    expect(bundle.leai.answers.map((a) => a.id)).not.toContain('external-exchange');
  });
  it('never claims full WCAG conformance from automated checks', () => {
    for (const a of bundle.leai.answers) {
      for (const lang of ['de', 'en'] as const) {
        if (!/WCAG 2\.2 AA/.test(a.answer[lang])) continue;
        expect(a.answer[lang], `${a.id} ${lang}`).toMatch(/vollständige|full WCAG conformance/);
      }
    }
  });
  it('does not present the Theme Builder as Lea’s work', () => {
    for (const lang of ['de', 'en'] as const) {
      expect(byId('theming').answer[lang]).toMatch(/Token-Konzept|token concept/);
    }
  });
  it('names the official job title next to the role', () => {
    for (const id of ['background', 'experience', 'cv']) {
      for (const lang of ['de', 'en'] as const) {
        expect(byId(id).answer[lang], `${id} ${lang}`).toContain('Senior UX Design Manager');
        expect(byId(id).answer[lang], `${id} ${lang}`).toContain(
          lang === 'de'
            ? 'Design Lead des DB UX Design Systems'
            : 'Design Lead of the DB UX Design System',
        );
      }
    }
  });
  it('answers typical recruiter phrasings', () => {
    for (const [text, lang, id] of [
      ['Wie lange arbeitest du schon im Design?', 'de', 'experience'],
      ['Bist du noch hands-on?', 'de', 'hands-on'],
      ['Are you still hands-on?', 'en', 'hands-on'],
      ['Hast du B2B-Erfahrung?', 'de', 'b2b-b2c'],
      ['Qualitätssicherung', 'de', 'quality'],
      ['What was your impact?', 'en', 'impact'],
      ['Reisendeninformation', 'de', 'mobility'],
      ['Was ist dein Jobtitel?', 'de', 'background'],
      ['What is your job title?', 'en', 'background'],
    ] as const) {
      expect(match(text, entries(lang), lang), text).toMatchObject({ kind: 'answer', id });
    }
  });
});
describe('entry questions (44.1, R2.9)', () => {
  it('are design-lead, ai and role, each with a short chip text', () => {
    expect(bundle.leai.suggestions).toEqual(['design-lead', 'ai', 'role']);
    for (const id of bundle.leai.suggestions) {
      expect(answers.find((a) => a.id === id)?.short, id).toBeDefined();
    }
  });
  it('have a short chip text wherever the question is too long for a phone', () => {
    // 36 characters fit the chat on a 320px screen (measured 02.01.2027, answers without a
    // bubble have more room); out-of-scope answers are never offered.
    for (const a of bundle.leai.answers.filter((x) => !x.outOfScope)) {
      for (const lang of ['de', 'en'] as const) {
        const chip = a.short?.[lang] ?? a.question[lang];
        expect(chip.length, `${a.id} ${lang}: ${chip}`).toBeLessThanOrEqual(36);
      }
    }
  });
  it('link outside the site only to the public DB UX Design System (R3.4, R4.7)', () => {
    const external = bundle.leai.answers
      .flatMap((a) => a.links)
      .flatMap((l) => (typeof l.target === 'string' ? [l.target] : [l.target.de, l.target.en]))
      .filter((target) => target.startsWith('https://'));
    expect(external.length).toBeGreaterThan(0);
    for (const target of external) {
      expect(target).toMatch(
        /^https:\/\/(design-system\.deutschebahn\.com|github\.com\/db-ux-design-system)\//,
      );
    }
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
  it('finds tools by their synonyms (catalogue Nr. 45, 46)', () => {
    expect(search('Hast du mit After Effects gearbeitet?', docs, 'de')[0]?.id).toBe(
      'tool:adobe-creative-cloud',
    );
    expect(search('Kannst du Photoshop?', docs, 'de')[0]?.id).toBe('tool:adobe-creative-cloud');
    expect(search('Nutzt du SCSS?', docs, 'de')[0]?.id).toBe('tool:css');
    expect(search('FigJam', docs, 'de')[0]?.id).toBe('tool:figma');
    const en = buildSearchIndex(bundle, 'en');
    expect(search('Have you worked with After Effects?', en, 'en')[0]?.id).toBe(
      'tool:adobe-creative-cloud',
    );
    expect(search('Do you use Sass?', en, 'en')[0]?.id).toBe('tool:css');
    // Lea (R2.10): no Adobe XD, no InVision Inspect.
    expect(search('Adobe XD', docs, 'de').map((d) => d.id)).not.toContain('tool:invision');
    expect(search('InVision Inspect', docs, 'de')).toEqual([]);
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

/**
 * Negative test bank (Lea, 29.12.2026): questions outside Lea's topics must get the honest
 * "I cannot answer this yet", neither a prepared answer nor a site search hit. Add new
 * false hits from the LeAI stats here.
 *
 * Known limits, left on purpose: "Wie alt ist die Erde?" / "How old is the earth?" reach
 * the out-of-scope answer on private questions, "Wie spät ist es?" the one on rail delays,
 * and "What time is it?" asks back with free time and working conditions. Fixing these
 * would break real questions such as "Dein Alter?" or "Wie hoch ist dein Gehalt?".
 */
describe('negative test bank: off-topic questions stay unknown', () => {
  const offTopic: Record<Lang, string[]> = {
    de: [
      'Magst du Pizza?',
      'Wie ist das Wetter?',
      'Wie wird das Wetter morgen?',
      'Wer gewinnt die Bundesliga?',
      'Was kostet ein Döner?',
      'Kannst du kochen?',
      'Hast du ein Haustier?',
      'Was ist dein Lieblingsessen?',
      'Erzähl mir einen Witz',
      'Was ist die Hauptstadt von Frankreich?',
    ],
    en: [
      'Do you like pizza?',
      'What is the weather like tomorrow?',
      'Who will win the World Cup?',
      'Can you cook?',
      'Do you have a pet?',
      'What is your favourite food?',
      'Tell me a joke',
      'What is the capital of France?',
    ],
  };
  for (const lang of ['de', 'en'] as const) {
    const docs = buildSearchIndex(bundle, lang);
    for (const question of offTopic[lang]) {
      it(`${lang}: ${question}`, () => {
        expect(match(question, entries(lang), lang)).toEqual({ kind: 'unknown' });
        expect(search(question, docs, lang).map((d) => d.id)).toEqual([]);
      });
    }
  }
});

describe('typos alone do not carry a match', () => {
  it('needs the typo to cover the whole question', () => {
    // "magst" is one typo away from "sagst" in "Wie sagst du nein".
    expect(match('Magst du Pizza?', entries('de'), 'de')).toEqual({ kind: 'unknown' });
    // A typo that covers the whole question still finds its answer.
    expect(match('Accesibility', entries('en'), 'en')).toMatchObject({ kind: 'answer' });
    // Two typo hits are a real question with typos.
    expect(match('Arbeitest du mit künstlicher Inteligenz?', entries('de'), 'de')).toMatchObject({
      kind: 'answer',
    });
  });
  it('site search needs at least one word of the question itself', () => {
    const docs = buildSearchIndex(bundle, 'de');
    // "wetter" is one typo away from "weiter".
    expect(search('Wetter', docs, 'de')).toEqual([]);
  });
});
