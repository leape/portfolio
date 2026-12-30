/**
 * LeAI secret commands (easter eggs, src/lib/play). Pure, so the chat and the unit tests
 * share them. They work only in play mode; without it LeAI answers with a hint to the egg
 * in the settings instead of not knowing the question.
 *
 * - "bigger": "Mach das Logo größer" (the classic client request). The chat closes and
 *   the rail logo grows one step per command, three steps at most.
 * - "smaller": the answer to "too big, isn't it?" while the logo is grown ("ja", "zu groß",
 *   "kleiner", "too big"). Shrinks it back; no easter egg of its own. "keep" is the other
 *   reply ("nein", "passt"): the logo stays.
 * - "detach": "Detach instance" (Figma). The open chat loses its styling until undone.
 * - "attach": while detached, "rückgängig", "undo", "reattach", "reset instance" and the
 *   like bring the styling back.
 * - "eggs": "Gibt es Easter Eggs?", also without play mode (no easter egg itself). Without
 *   play mode it points to the egg in the settings; in play mode it gives the count and a
 *   tip for an egg not found yet. "tip" ("Noch ein Tipp", right after it) gives the next.
 */
import { normalise, type Lang } from '../leai/match';
import { EGGS, type EggId, type PlayState } from './state';

export type CommandId =
  'bigger' | 'smaller' | 'keep' | 'detach' | 'attach' | 'eggs' | 'tip' | 'reset';

/** Replies that agree the logo is too big (start of the reply). */
const YES =
  /^ (ja|jap|jo|jein|yes|yep|yeah|yup|sure|true|indeed|stimmt|schon|genau|richtig|klar|sicher|definitiv|absolut|allerdings|eindeutig|eher|etwas|bisschen|ein bisschen|ein wenig|irgendwie|naja|na ja|hm|hmm|ok|okay|auf jeden|und wie|kind of|sort of|a bit|a little|definitely|absolutely|totally)\b/;
/** Replies that say so in other words, anywhere in the reply. */
const TOO_BIG = / (zu gross|zu viel|too big|too much|way too|viel zu|riesig|huge|massive) /;

/** Starting the egg hunt over. */
const RESET =
  / ((eiersuche|easter eggs?|eier) (neu starten|neustarten|zuruecksetzen|resetten|von vorn)|(reset|restart) (the )?(egg hunt|easter eggs?))/;

/** Questions about the easter eggs themselves. */
const EGGS_QUESTION =
  / (easter|eastereggs|osterei|ostereier|geheimnis|geheimnisse|versteckt|verstecktes|secret|secrets|hidden|eiersuche|egg hunt|spielmodus|play mode)/;

/** While detached: replies that undo it. */
const ATTACH =
  / (rueckgaengig|undo|reattach|attach|reset|zuruecksetzen|zurueck|wiederherstellen|restore|wieder normal|back to normal|verbinden|anhaengen|styling|style)/;

/** Steps of the growing logo; the third is the last. */
export const LOGO_STEPS = 3;

/**
 * Recognises a command in a typed question (case, umlauts and punctuation ignored).
 * `logoGrown`: the logo is bigger right now, so a reply to "too big?" counts as "smaller".
 * `detached`: the chat is detached, so "undo" and the like count as "attach".
 */
export function matchCommand(
  text: string,
  logoGrown = false,
  detached = false,
  afterEggs = false,
): CommandId | undefined {
  const words = ` ${normalise(text)} `;
  if (detached && ATTACH.test(words)) return 'attach';
  if (RESET.test(words) || (afterEggs && / (nochmal|again|von vorn)/.test(words))) return 'reset';
  if (afterEggs && / (tipp|tip|hint|hinweis|noch einer|another|more)/.test(words)) return 'tip';
  if (EGGS_QUESTION.test(words)) return 'eggs';
  if (/ logo /.test(words) && /(groesser|bigger|larger)/.test(words)) return 'bigger';
  const shrink = / (kleiner|smaller|verkleiner|normal|zurueck|back|reset)/.test(words);
  if (/ logo /.test(words) && shrink) return 'smaller';
  // Without "logo" only as the reply to "too big, isn't it?", while the logo is grown.
  if (logoGrown) {
    // A negation anywhere wins ("eher nicht", "nicht zu groß", "not really").
    if (
      /^ (nein|ne|noe|nee|no|nope|passt|fine)\b/.test(words) ||
      / (nicht|not|kein|keineswegs) /.test(words)
    ) {
      return 'keep';
    }
    if (shrink || TOO_BIG.test(words) || YES.test(words)) return 'smaller';
  }
  if (/ detach/.test(words) || / instanz (abloesen|loesen|trennen)/.test(words)) return 'detach';
  return undefined;
}

type Copy = {
  /** Without play mode: a hint to the egg instead of "I don't know". */
  hint: string;
  /** "bigger", by step (1–3). */
  bigger: [string, string, string];
  /** "bigger" once the last step is reached: it does not grow any more. */
  biggest: string;
  keep: string;
  detach: string;
  /** "attach": back to the main component. */
  attach: string;
  /** "smaller" while the logo is grown, and when it is not. */
  smaller: string;
  alreadySmall: string;
  /** "eggs" without play mode. */
  eggsOff: string;
  /** "eggs" in play mode: "{found}", "{total}" and "{tip}" are replaced. */
  eggsNone: string;
  eggsSome: string;
  eggsAll: string;
  /** Tip only, for "tip". */
  eggsTip: string;
  /** Once every open egg had its tip, by round: the tips start over with a wink. */
  eggsRound: string[];
  tips: Record<EggId, string>;
  suggestEggs: string;
  replyTip: string;
  reset: string;
  replyReset: string;
  suggestBigger: string;
  suggestDetach: string;
  replyYes: string;
  replyNo: string;
  replyUndo: string;
  /** Label of the bar over the detached chat. */
  detached: string;
  /** Undo button; "{keys}" becomes ⌘Z or Ctrl+Z. */
  undo: string;
};

const COPY: Record<Lang, Copy> = {
  de: {
    hint: 'Das kann ich, aber nur bei der Eiersuche. Schau mal in die Optionen, da liegt ein Ei.',
    bigger: [
      'Klar, ein größeres Logo. Kommt sofort. Ein Klick aufs Logo macht es wieder klein.',
      'Noch größer? Bitte schön.',
      'Noch größer! Jetzt ist es aber zu groß, oder?',
    ],
    biggest: 'Größer geht nicht, mehr Platz hat die Navigation nicht. Ist es nicht schon zu groß?',
    keep: 'Dann bleibt es so. Ein Klick aufs Logo macht es wieder klein.',
    detach: 'Okay, ich löse mich von meiner Komponente.',
    attach: 'Wieder verbunden. Alles zurück im Design System.',
    smaller: 'Finde ich auch. Zurück auf Normalgröße.',
    alreadySmall: 'Kleiner als normal geht nicht, das Logo hat schon seine Originalgröße.',
    eggsOff: 'Vielleicht. Schau mal in die Optionen, da liegt ein Ei.',
    eggsNone: 'Du hast noch keins gefunden, versteckt sind {total}. Ein Tipp: {tip}',
    eggsSome: 'Du hast {found} von {total} gefunden. Ein Tipp: {tip}',
    eggsAll: 'Du hast alle {total} gefunden. Respekt!',
    eggsTip: 'Noch einer: {tip}',
    eggsRound: [
      'Das waren alle Tipps, die ich habe. Also noch mal von vorn: {tip}',
      'Du hörst mir gar nicht zu, oder? Gut, ich sag’s noch mal: {tip}',
      'Ich wiederhole mich langsam. Aber bitte: {tip}',
      'Ganz ehrlich, an dieser Stelle hilft nur noch selbst suchen. {tip}',
    ],
    tips: {
      console: 'Öffne mal die Entwicklertools deines Browsers.',
      logo: 'Das Logo ist kitzlig. Probier’s mit ein paar schnellen Klicks.',
      ink: 'Wechsel mal das Farbschema in den Optionen.',
      bigger: 'Was wünschen sich Kund*innen immer? Sag’s mir.',
      detach: 'In Figma kann man Instanzen von ihrer Komponente lösen. Ich auch.',
      wave: 'Fahr mal mit der Maus über die große Überschrift, oder tipp drauf.',
    },
    suggestEggs: 'Gibt es Easter Eggs?',
    replyTip: 'Noch ein Tipp',
    reset: 'Alles wieder versteckt. Viel Spaß beim Suchen!',
    replyReset: 'Nochmal von vorn',
    suggestBigger: 'Kannst du das Logo größer machen?',
    suggestDetach: 'Detach instance',
    replyYes: 'Ja, zu groß',
    replyNo: 'Nein, passt',
    replyUndo: 'Rückgängig',
    detached: 'Detached instance',
    undo: 'Rückgängig ({keys})',
  },
  en: {
    hint: "I can do that, but only during the egg hunt. Have a look at the settings, there's an egg.",
    bigger: [
      'Sure, a bigger logo, coming right up. Click it to shrink it again.',
      'Even bigger? Here you go.',
      "Even bigger! But now it's too big, isn't it?",
    ],
    biggest: "It can't get any bigger, the navigation has no more room. Isn't it too big already?",
    keep: 'Then it stays. Click the logo to shrink it again.',
    detach: 'Okay, detaching from my main component.',
    attach: 'Reattached. Back to the design system.',
    smaller: 'I think so too. Back to normal size.',
    alreadySmall: 'It does not get smaller than this, the logo is at its original size.',
    eggsOff: "Maybe. Have a look at the settings, there's an egg.",
    eggsNone: "You haven't found any yet, there are {total}. A tip: {tip}",
    eggsSome: "You've found {found} of {total}. A tip: {tip}",
    eggsAll: "You've found all {total}. Respect!",
    eggsTip: 'Another one: {tip}',
    eggsRound: [
      "That's all the tips I have. So, from the top: {tip}",
      "You're not listening, are you? Fine, once more: {tip}",
      "I'm starting to repeat myself. But here you go: {tip}",
      'Honestly, at this point only searching yourself will help. {tip}',
    ],
    tips: {
      console: "Open your browser's developer tools.",
      logo: 'The logo is ticklish. Try a few quick clicks.',
      ink: 'Switch the colour scheme in the settings.',
      bigger: 'What do clients always ask for? Tell me.',
      detach: 'In Figma you can detach an instance from its component. So can I.',
      wave: 'Move your mouse over the big headline, or tap it.',
    },
    suggestEggs: 'Are there any easter eggs?',
    replyTip: 'Another tip',
    reset: 'Everything is hidden again. Happy hunting!',
    replyReset: 'Start over',
    suggestBigger: 'Can you make the logo bigger?',
    suggestDetach: 'Detach instance',
    replyYes: 'Yes, too big',
    replyNo: "No, it's fine",
    replyUndo: 'Undo',
    detached: 'Detached instance',
    undo: 'Undo ({keys})',
  },
};

export function commandCopy(lang: Lang): Copy {
  return COPY[lang];
}

/**
 * Typing suggestions for the commands: whoever types "logo" or "detach" is curious, so the
 * command is offered (in play mode it acts, otherwise it leads to the hint at the egg).
 */
export function commandSuggestions(draft: string, lang: Lang): string[] {
  const words = ` ${normalise(draft)}`;
  const copy = COPY[lang];
  const out: string[] = [];
  if (/ (easte|egg|oster|geheim|versteck|secret|hidden)/.test(words)) out.push(copy.suggestEggs);
  if (/ logo/.test(words)) out.push(copy.suggestBigger);
  // From "detac" and "instan" on, so "Details" and "Instagram" do not count.
  if (/ (detac|instan[cz])/.test(words)) out.push(copy.suggestDetach);
  return out;
}

/**
 * Chips that answer LeAI while a command is running: "too big, isn't it?" at the last logo
 * step, undo while the chat is detached.
 */
export function replyChips(
  {
    logoStep,
    lastAnswer,
    detached,
    moreTips = false,
    allFound = false,
  }: {
    logoStep: number;
    lastAnswer?: string | undefined;
    detached: boolean;
    moreTips?: boolean;
    allFound?: boolean;
  },
  lang: Lang,
): string[] {
  const copy = COPY[lang];
  if (detached) return [copy.replyUndo];
  if (lastAnswer === 'play-eggs' || lastAnswer === 'play-tip') {
    if (allFound) return [copy.replyReset];
    if (moreTips) return [copy.replyTip];
  }
  if (lastAnswer === 'play-bigger' && logoStep >= LOGO_STEPS) return [copy.replyYes, copy.replyNo];
  return [];
}

/** Eggs not found yet, in list order. */
export function missingEggs(state: PlayState): EggId[] {
  return EGGS.filter((id) => !state.found.includes(id));
}

/**
 * Answer to "Gibt es Easter Eggs?" (`tip` false) or "Noch ein Tipp" (`tip` true). `index`
 * picks the tip among the eggs not found yet, cycling. `moreTips`: another tip would
 * name a different egg.
 */
export function eggsAnswer(
  state: PlayState,
  index: number,
  lang: Lang,
  tip = false,
): { text: string; moreTips: boolean } {
  const copy = COPY[lang];
  if (!state.on) return { text: copy.eggsOff, moreTips: false };
  const missing = missingEggs(state);
  const fill = (template: string, egg?: EggId) =>
    template
      .replace('{found}', String(state.found.length))
      .replace('{total}', String(EGGS.length))
      .replace('{tip}', egg ? copy.tips[egg] : '');
  if (missing.length === 0) return { text: fill(copy.eggsAll), moreTips: false };
  const egg = missing[index % missing.length];
  // A new round of tips starts with a wink, a different one each round.
  const round = index / missing.length;
  const template =
    tip && index > 0 && Number.isInteger(round)
      ? (copy.eggsRound[(round - 1) % copy.eggsRound.length] ?? copy.eggsTip)
      : tip
        ? copy.eggsTip
        : state.found.length === 0
          ? copy.eggsNone
          : copy.eggsSome;
  return { text: fill(template, egg), moreTips: missing.length > 1 };
}

/** Next logo step after `current` (0 = normal size), at most LOGO_STEPS. */
export function nextLogoStep(current: number): number {
  return Math.min(Math.max(current, 0) + 1, LOGO_STEPS);
}

/** Undo shortcut as shown on this platform. */
export function undoKeys(platform: string, lang: Lang): string {
  if (/mac|iphone|ipad/i.test(platform)) return '⌘Z';
  return lang === 'de' ? 'Strg+Z' : 'Ctrl+Z';
}
