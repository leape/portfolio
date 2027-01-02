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
 *   tip for an egg not found yet. "tip" ("Noch ein Tipp", right after it) gives the next,
 *   "clue" ("Geht’s genauer?") a more concrete one for the same egg.
 */
import { normalise, type Lang } from '../leai/match';
import { EGGS, type EggId, type PlayState } from './state';

export type CommandId =
  'bigger' | 'smaller' | 'keep' | 'detach' | 'attach' | 'eggs' | 'tip' | 'clue' | 'reset';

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

/** Right after a tip: asking for a more concrete one. */
const CLUE =
  / (genauer|konkreter|deutlicher|hilfe|help|loesung|solution|specific|clearer|keine ahnung|no idea)/;

/** Right after the tip for it: looser wordings that solve the egg. */
const LOOSE: Partial<Record<EggId, { pattern: RegExp; command: CommandId }>> = {
  bigger: { pattern: /(groesser|bigger|larger)/, command: 'bigger' },
  detach: {
    pattern: / (trenn|abtrenn|abloes|loes(e|en)? |separate|disconnect|unlink)/,
    command: 'detach',
  },
};

/** Steps of the growing logo; the third is the last. */
export const LOGO_STEPS = 3;

/**
 * Recognises a command in a typed question (case, umlauts and punctuation ignored).
 * `logoGrown`: the logo is bigger right now, so a reply to "too big?" counts as "smaller".
 * `detached`: the chat is detached, so "undo" and the like count as "attach".
 * `afterEggs`: LeAI just answered about the easter eggs; `tipped` is the egg of that tip.
 */
export function matchCommand(
  text: string,
  logoGrown = false,
  detached = false,
  afterEggs = false,
  tipped?: EggId,
): CommandId | undefined {
  const words = ` ${normalise(text)} `;
  if (detached && ATTACH.test(words)) return 'attach';
  if (RESET.test(words) || (afterEggs && / (nochmal|again|von vorn)/.test(words))) return 'reset';
  if (afterEggs && CLUE.test(words)) return 'clue';
  const loose = afterEggs && tipped ? LOOSE[tipped] : undefined;
  if (loose?.pattern.test(words)) return loose.command;
  if (afterEggs && / (tipp|tip|hint|hinweis|noch einer|another|more)/.test(words)) return 'tip';
  if (EGGS_QUESTION.test(words)) return 'eggs';
  if (/ logo /.test(words) && /(groesser|bigger|larger|zu klein|too small)/.test(words))
    return 'bigger';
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
  /** Tips say where to look, never what to do there. */
  tips: Record<EggId, string>;
  /** More concrete second tips, for the eggs that need knowledge. Still no
   *  instruction; only "detach" names its keyword (Lea, 02.01.2027). */
  clues: Partial<Record<EggId, string>>;
  /** "clue" for an egg without one: "{tip}" is replaced. */
  noClue: string;
  replyClue: string;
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
      'Das waren alle Tipps zu den Eiern, die dir noch fehlen. Also noch mal von vorn: {tip}',
      'Du hörst mir gar nicht zu, oder? Gut, ich sag’s noch mal: {tip}',
      'Ich wiederhole mich langsam. Aber bitte: {tip}',
      'Ganz ehrlich, an dieser Stelle hilft nur noch selbst suchen. {tip}',
    ],
    tips: {
      pride: 'Die Optionen sind bunter geworden, seit die Eiersuche läuft.',
      wave: 'Die große Überschrift reagiert jetzt auf Berührung.',
      logo: 'Das Logo ist kitzlig. Einmal antippen reicht aber nicht.',
      bigger: 'Kennst du den Running Gag über Kund*innen und Logos? Schreib mir den Satz.',
      detach:
        'Ich bin auch nur eine Instanz. In Figma wüsstest du, wie du mich von meiner Komponente trennst. Schreib’s mir.',
      console: 'Für Neugierige am Rechner: Hinter den Kulissen dieser Seite wartet eine Nachricht.',
    },
    clues: {
      bigger: 'Kund*innen finden es immer zu klein. Bitte mich, das zu ändern.',
      detach: 'Detachen sehen Design-System-Teams gar nicht gern. Bei mir darfst du ausnahmsweise.',
      console:
        'Dein Browser hat Werkzeuge für Entwickler*innen. In einem der Tabs spreche ich dich an, und du kannst mir antworten.',
    },
    noClue: 'Genauer geht’s nicht, sonst wäre es keine Suche mehr. {tip}',
    replyClue: 'Geht’s genauer?',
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
      "Those were all the tips for the eggs you're still missing. So, from the top: {tip}",
      "You're not listening, are you? Fine, once more: {tip}",
      "I'm starting to repeat myself. But here you go: {tip}",
      'Honestly, at this point only searching yourself will help. {tip}',
    ],
    tips: {
      pride: 'The settings have become more colourful since the egg hunt started.',
      wave: 'The big headline now reacts to touch.',
      logo: "The logo is ticklish. A single tap won't do, though.",
      bigger: 'Do you know the running joke about clients and logos? Write me the line.',
      detach:
        "I'm only an instance, too. In Figma you'd know how to separate me from my component. Write it to me.",
      console:
        'For the curious on a computer: a message is waiting behind the scenes of this page.',
    },
    clues: {
      bigger: 'Clients always find it too small. Ask me to change that.',
      detach: 'Design system teams hate it when you detach. With me you may, just this once.',
      console:
        'Your browser has tools for developers. In one of the tabs I talk to you, and you can reply.',
    },
    noClue: "I can't be more specific, or it wouldn't be a hunt any more. {tip}",
    replyClue: 'Can you be more specific?',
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

/** Answers about the easter eggs; "another tip" and "more specific" refer to them. */
export function isEggsAnswer(id: string | undefined): boolean {
  return id === 'play-eggs' || id === 'play-tip' || id === 'play-clue';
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
    hasClue = false,
    allFound = false,
  }: {
    logoStep: number;
    lastAnswer?: string | undefined;
    detached: boolean;
    moreTips?: boolean;
    hasClue?: boolean;
    allFound?: boolean;
  },
  lang: Lang,
): string[] {
  const copy = COPY[lang];
  if (detached) return [copy.replyUndo];
  if (isEggsAnswer(lastAnswer)) {
    if (allFound) return [copy.replyReset];
    return [...(hasClue ? [copy.replyClue] : []), ...(moreTips ? [copy.replyTip] : [])];
  }
  if (lastAnswer === 'play-bigger' && logoStep >= LOGO_STEPS) return [copy.replyYes, copy.replyNo];
  return [];
}

/** Eggs not found yet, in list order. */
export function missingEggs(state: PlayState): EggId[] {
  return EGGS.filter((id) => !state.found.includes(id));
}

/** Which tips LeAI gave in this round, and how many rounds started over. */
export type TipMemory = { told: readonly EggId[]; round: number };
export const NO_TIPS: TipMemory = { told: [], round: 0 };

type EggsReply = { text: string; moreTips: boolean; hasClue: boolean; memory: TipMemory };

/**
 * Answer to "Gibt es Easter Eggs?" (`tip` false) or "Noch ein Tipp" (`tip` true). Gives the
 * first tip not told yet among the eggs not found yet; only when each of them had its tip
 * do the tips start over. Remembers ids, not a position: eggs found in between and answers
 * without a tip (play mode off) must not skip one. `moreTips`: another tip would name a
 * different egg. `hasClue`: a more concrete tip exists. `memory` is the one to pass next time.
 */
export function eggsAnswer(
  state: PlayState,
  memory: TipMemory,
  lang: Lang,
  tip = false,
): EggsReply {
  const copy = COPY[lang];
  if (!state.on) return { text: copy.eggsOff, moreTips: false, hasClue: false, memory };
  const missing = missingEggs(state);
  const fill = (template: string, egg?: EggId) =>
    template
      .replace('{found}', String(state.found.length))
      .replace('{total}', String(EGGS.length))
      .replace('{tip}', egg ? copy.tips[egg] : '');
  const untold = missing.find((id) => !memory.told.includes(id));
  const egg = untold ?? missing[0];
  if (!egg) return { text: fill(copy.eggsAll), moreTips: false, hasClue: false, memory };
  const intro = state.found.length === 0 ? copy.eggsNone : copy.eggsSome;
  let template = intro;
  let { told, round } = memory;
  if (!untold) {
    // A new round of tips starts with a wink, a different one each round.
    if (tip) {
      template = copy.eggsRound[round % copy.eggsRound.length] ?? copy.eggsTip;
      round += 1;
    }
    told = [];
  } else if (tip && told.length > 0) {
    template = copy.eggsTip;
  }
  return {
    text: fill(template, egg),
    moreTips: missing.length > 1,
    hasClue: copy.clues[egg] !== undefined,
    memory: { told: [...told, egg], round },
  };
}

/** Answer to "Geht’s genauer?": a more concrete tip for the egg of the last tip. */
export function clueAnswer(state: PlayState, memory: TipMemory, lang: Lang): EggsReply {
  const copy = COPY[lang];
  const egg = memory.told.at(-1);
  // No tip given yet, or its egg was found in the meantime: the next tip helps more.
  if (!state.on || !egg || state.found.includes(egg)) return eggsAnswer(state, memory, lang, true);
  return {
    text: copy.clues[egg] ?? copy.noClue.replace('{tip}', copy.tips[egg]),
    moreTips: missingEggs(state).length > 1,
    hasClue: false,
    memory,
  };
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
