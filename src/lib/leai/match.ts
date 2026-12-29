/**
 * LeAI matcher (design.md, "LeAI › Matcher"). Rule-based, runs in the browser, no
 * language model. Pure functions so the chat island and the test bank share them.
 *
 * A question matches an answer through its question text and its variants. Tokens are
 * compared after normalising (case, umlauts, punctuation, stop words); longer tokens
 * tolerate one typo, and while typing the last token may be a prefix.
 */

export type Lang = 'de' | 'en';

export type MatchEntry = {
  id: string;
  /** Question text and variants in the current language. */
  phrases: string[];
};

export type MatchResult =
  | { kind: 'answer'; id: string; score: number }
  | { kind: 'choices'; ids: string[] }
  | { kind: 'unknown' };

/** Score of an exact hit on a question or variant; beats any token overlap. */
export const EXACT = 2;
/** Score from which a question counts as recognised. */
export const ANSWER_THRESHOLD = 0.5;
/** Score from which LeAI asks back "Did you mean" instead of saying it does not know. */
export const CHOICE_THRESHOLD = 0.45;
/** Score from which a question is offered as related inside an "unknown" answer. */
export const RELATED_THRESHOLD = 0.3;
/** If the runner-up is this close to the best, LeAI asks instead of guessing. */
export const AMBIGUITY_MARGIN = 0.1;

const STOP_WORDS: Record<Lang, Set<string>> = {
  de: new Set(
    'a an auch auf aus bei bin bist da das dass dein deine deinen deiner dem den der des die dir du ein eine einem einen einer es fuer gibt hab habe hast hat ich ihr im in ist ja kann kannst mal mein meine mich mir mit nach nicht noch nur oder sich sie sind so ueber um und uns von vor wann war warum was welche welcher welches wer wie wo wurde wird werden wirst wuerde wuerdest zu zum zur bitte erzaehl erzaehle sag sage zeig zeige mehr'.split(
      ' ',
    ),
  ),
  en: new Set(
    'a about an and are as at be by can could did do does for from have how i in is it me my of on or please show so tell that the this to was we what when where which who why will with would you your'.split(
      ' ',
    ),
  ),
};

/** Lower case, umlauts as ae/oe/ue/ss, punctuation removed. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokens(text: string, lang: Lang): string[] {
  const all = normalise(text).split(' ').filter(Boolean);
  const kept = all.filter((t) => t.length > 1 && !STOP_WORDS[lang].has(t));
  // A question made only of stop words ("Wer bist du?") keeps its words.
  return kept.length > 0 ? kept : all;
}

/**
 * Edit distance where swapping two neighbouring letters counts as one typo
 * (optimal string alignment). Returns `max + 1` as soon as the result exceeds `max`.
 */
export function distance(a: string, b: string, max = 1): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, rows[i - 2]![j - 2]! + 1);
      }
      row.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > max) return max + 1;
    rows.push(row);
  }
  return Math.min(rows[a.length]![b.length]!, max + 1);
}

/** How a token matched: the word itself (also as prefix or part of a compound) or a typo. */
type TokenHit = 'word' | 'typo' | false;

function tokenMatch(input: string, target: string, allowPrefix: boolean): TokenHit {
  if (input === target) return 'word';
  if (allowPrefix && input.length >= 3 && target.startsWith(input)) return 'word';
  // Compound words: "figmalibrary" vs. "figma library" is handled by phrases; here
  // a token contained in a long target token counts ("tokens" in "designtokens").
  if (input.length >= 5 && target.includes(input)) return 'word';
  return input.length >= 5 && target.length >= 5 && distance(input, target) <= 1 ? 'typo' : false;
}

const tokenMatches = (input: string, target: string, allowPrefix: boolean) =>
  tokenMatch(input, target, allowPrefix) !== false;

/** Token weights: rare words count more than words many entries share (IDF). */
export type Weights = { get(token: string): number };

/** Weights from how many entries use a token; unknown tokens get the highest weight. */
export function idfWeights(texts: string[][], lang: Lang): Weights {
  const df = new Map<string, number>();
  for (const entry of texts) {
    for (const token of new Set(entry.flatMap((t) => tokens(t, lang)))) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }
  const n = Math.max(texts.length, 1);
  const weight = (count: number) => 1 + Math.log(n / count);
  return { get: (token) => weight(df.get(token) ?? 1) };
}

const UNIFORM: Weights = { get: () => 1 };

/**
 * Similarity of the input to one phrase: EXACT for an exact hit, otherwise 0…1
 * (Dice coefficient over weighted tokens). With `partial`, the last input token may be
 * an unfinished prefix.
 */
export function phraseScore(
  input: string,
  phrase: string,
  lang: Lang,
  partial = false,
  weights: Weights = UNIFORM,
): number {
  const inputTokens = tokens(input, lang);
  const phraseTokens = tokens(phrase, lang);
  if (inputTokens.length === 0 || phraseTokens.length === 0) return 0;
  if (normalise(input) === normalise(phrase)) return EXACT;
  const used = new Set<number>();
  let matched = 0;
  let inputWeight = 0;
  let words = 0;
  let typos = 0;
  inputTokens.forEach((token, index) => {
    const allowPrefix = partial && index === inputTokens.length - 1;
    // Prefer the word itself over a typo of another word in the same phrase.
    const free = (i: number) => !used.has(i);
    let hit = phraseTokens.findIndex(
      (target, i) => free(i) && tokenMatch(token, target, allowPrefix) === 'word',
    );
    if (hit >= 0) words++;
    else {
      hit = phraseTokens.findIndex(
        (target, i) => free(i) && tokenMatches(token, target, allowPrefix),
      );
      if (hit >= 0) typos++;
    }
    // A matched token counts with the weight of the word it matched (typos, prefixes).
    const w = weights.get(hit >= 0 ? phraseTokens[hit]! : token);
    inputWeight += w;
    if (hit >= 0) {
      used.add(hit);
      matched += w;
    }
  });
  // A single typo hit carries a match only when it covers the whole question
  // ("Accesibility"). Next to a word the phrase lacks it is chance: "Magst du Pizza?" is
  // not "Wie sagst du nein?" (Lea, 29.12.2026, found through the usage counting). Two
  // typo hits are a real question with typos ("künstlicher Inteligenz").
  if (words === 0 && typos < 2 && matched < inputWeight) return 0;
  const phraseWeight = phraseTokens.reduce((sum, t) => sum + weights.get(t), 0);
  const dice = (2 * matched) / (inputWeight + phraseWeight);
  // A single shared word in a longer question ("Erfahrung" in "Hast du Erfahrung mit
  // Mobile Apps?") must not carry the match: below half coverage the score drops.
  const coverage = matched / inputWeight;
  return coverage < 0.5 ? dice * coverage : dice;
}

/** Best score of every entry, highest first; entries without any overlap are left out. */
export function rank(
  input: string,
  entries: MatchEntry[],
  lang: Lang,
  partial = false,
): { id: string; score: number }[] {
  const weights = idfWeights(
    entries.map((e) => e.phrases),
    lang,
  );
  return entries
    .map((entry) => ({
      id: entry.id,
      score: Math.max(
        0,
        ...entry.phrases.map((p) => phraseScore(input, p, lang, partial, weights)),
      ),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Decides what LeAI does with a sent question (Requirement 13.8, 13.14). */
export function match(input: string, entries: MatchEntry[], lang: Lang): MatchResult {
  const ranked = rank(input, entries, lang);
  const [best, second] = ranked;
  if (!best || best.score < CHOICE_THRESHOLD) return { kind: 'unknown' };
  const ambiguous = second !== undefined && best.score - second.score < AMBIGUITY_MARGIN;
  if (best.score >= ANSWER_THRESHOLD && (!ambiguous || best.score === EXACT)) {
    return { kind: 'answer', id: best.id, score: best.score };
  }
  const ids = ranked
    .filter((r) => r.score >= CHOICE_THRESHOLD)
    .slice(0, 3)
    .map((r) => r.id);
  return { kind: 'choices', ids };
}

/** Closest questions for an answer LeAI cannot give directly, best first. */
export function related(input: string, entries: MatchEntry[], lang: Lang, limit = 3): string[] {
  return rank(input, entries, lang, true)
    .filter((r) => r.score >= RELATED_THRESHOLD)
    .slice(0, limit)
    .map((r) => r.id);
}

/** Questions to suggest while typing, best first (Requirement 13.9). */
export function suggest(input: string, entries: MatchEntry[], lang: Lang, limit = 3): string[] {
  if (normalise(input).length < 2) return [];
  return rank(input, entries, lang, true)
    .filter((r) => r.score >= 0.2)
    .slice(0, limit)
    .map((r) => r.id);
}

/** A searchable piece of site content: a case-study section, a skill, a CV entry. */
export type SearchDoc = { id: string; title: string; text: string; href: string };

/** Source of a document: the project slug for case-study sections, else the id. */
const source = (doc: SearchDoc) => doc.id.split(':')[0] ?? doc.id;

/** Share of the (weighted) question words a document must contain. */
export const SEARCH_THRESHOLD = 0.5;

/**
 * Searches all site content when no prepared answer fits (Input Lea 20.12.2026): returns
 * the documents that contain most of the question's meaningful words, best first.
 */
/** Words that frame a question but say nothing about the topic ("Hast du mit Jira gearbeitet?"). */
const QUESTION_WORDS: Record<Lang, Set<string>> = {
  de: new Set(
    'arbeitest arbeitet arbeiten gearbeitet gemacht machst genutzt nutzt benutzt eingesetzt erfahrung erfahrungen kennst kenntnisse schon bereits jemals'.split(
      ' ',
    ),
  ),
  en: new Set(
    'work worked working used use using experience know knowledge ever already done any'.split(' '),
  ),
};

export function search(input: string, docs: SearchDoc[], lang: Lang, limit = 3): SearchDoc[] {
  const inputTokens = [...new Set(tokens(input, lang))].filter((t) => !QUESTION_WORDS[lang].has(t));
  if (inputTokens.length === 0) return [];
  const docTokens = docs.map((d) => tokens(`${d.title} ${d.text}`, lang));
  const weights = idfWeights(
    docs.map((d) => [`${d.title} ${d.text}`]),
    lang,
  );
  // A question word found nowhere on the site, not even with a typo, names a topic the
  // site does not cover ("Was kostet ein Döner?"): it counts double, so the remaining
  // words rarely reach the threshold by chance (Lea, 29.12.2026).
  const site = new Set(docTokens.flat());
  const onSite = (token: string) =>
    site.has(token) || [...site].some((w) => tokenMatches(token, w, false));
  const missing = new Set(inputTokens.filter((t) => !onSite(t)));
  return (
    docs
      .map((doc, index) => {
        const words = docTokens[index]!;
        let matched = 0;
        let total = 0;
        let exact = 0;
        for (const token of inputTokens) {
          const word = words.find((w) => tokenMatch(token, w, false) === 'word');
          const hit = word ?? words.find((w) => tokenMatches(token, w, false));
          const w = weights.get(hit ?? token) * (missing.has(token) ? 2 : 1);
          total += w;
          if (hit) matched += w;
          if (word) exact++;
        }
        // Site content is long: a typo alone finds something by chance ("Wetter" in
        // "weiter"), so a document needs at least one of the question's words itself.
        return { doc, score: exact > 0 ? matched / total : 0, length: words.length };
      })
      .filter((r) => r.score >= SEARCH_THRESHOLD)
      // Equal scores: the shorter, more specific document wins.
      .sort((a, b) => b.score - a.score || a.length - b.length)
      // One result per source (e.g. per project), so the links point to different places.
      .filter((r, index, all) => all.findIndex((o) => source(o.doc) === source(r.doc)) === index)
      // Two sources can share a page (e.g. CV entries and the client list): one link per page.
      .filter((r, index, all) => all.findIndex((o) => o.doc.href === r.doc.href) === index)
      .slice(0, limit)
      .map((r) => r.doc)
  );
}
