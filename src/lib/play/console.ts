/* eslint-disable no-console -- The DevTools console is this easter egg's interface. */
/**
 * Easter egg "console": a styled greeting in the DevTools console and a small command line
 * on `window.lea` (help, play, stop, tokens, eggs, comicsans). The first command counts as the find.
 * Unknown commands (typos like `lea.paly()`) get a suggestion instead of a TypeError.
 */
import { EGGS, type EggId } from './state';
import { findEgg, readPlayState, resetEggs, setPlay } from './index';

type Lang = 'de' | 'en';

declare global {
  interface Window {
    /** The named commands; any other name answers with a suggestion (Proxy below). */
    lea?: Record<CommandName, () => string | undefined>;
  }
}

const COPY = {
  de: {
    hint: 'Du schaust gern unter die Haube? Hier gibt’s mehr. Tippe lea.help()',
    badges: ['Design Systems', 'Design Engineering', 'KI-Workflows'],
    help: 'Befehle',
    commands: {
      help: 'Diese Übersicht',
      play: 'Eiersuche starten',
      stop: 'Eiersuche beenden',
      reset: 'Eiersuche von vorn',
      tokens: 'Design Tokens dieser Seite',
      eggs: 'Deine gefundenen Easter Eggs',
      comicsans: 'Bitte nicht',
    },
    on: 'Eiersuche gestartet. Beenden mit lea.stop() oder mit dem Ei in den Optionen.',
    off: 'Eiersuche beendet. Neu starten mit lea.play().',
    reset: 'Alles wieder versteckt. Viel Spaß beim Suchen!',
    comicOn: 'Du hast es so gewollt.',
    comicOnNote: 'In zehn Sekunden ist es vorbei. Ich schaue so lange weg.',
    comicOff: 'Danke. Wir reden nie wieder darüber.',
    colours: 'Farben',
    sizes: 'Abstände, Radien und Schriftgrößen',
    eggs: 'Easter Eggs: {found} von {total} gefunden',
    eggsTip: 'Tipp: Frag LeAI, ob es Easter Eggs gibt.',
    unknown: 'Den Befehl lea.{name}() kenne ich nicht.',
    suggest: 'Meintest du lea.{name}()?',
    list: 'lea.help() zeigt alle Befehle.',
  },
  en: {
    hint: 'Like looking under the hood? There is more. Type lea.help()',
    badges: ['Design systems', 'Design engineering', 'AI workflows'],
    help: 'Commands',
    commands: {
      help: 'This overview',
      play: 'Start the egg hunt',
      stop: 'End the egg hunt',
      reset: 'Start the egg hunt over',
      tokens: 'Design tokens of this page',
      eggs: 'The easter eggs you found',
      comicsans: 'Please don’t',
    },
    on: 'Egg hunt started. End it with lea.stop() or with the egg in the settings.',
    off: 'Egg hunt ended. Start again with lea.play().',
    reset: 'Everything is hidden again. Happy hunting!',
    comicOn: 'You asked for it.',
    comicOnNote: 'It will be over in ten seconds. I’ll look away until then.',
    comicOff: 'Thank you. We will never speak of this again.',
    colours: 'Colours',
    sizes: 'Spacing, radii and text sizes',
    eggs: 'Easter eggs: {found} of {total} found',
    eggsTip: 'Tip: ask LeAI whether there are any easter eggs.',
    unknown: 'I do not know lea.{name}().',
    suggest: 'Did you mean lea.{name}()?',
    list: 'lea.help() lists all commands.',
  },
} satisfies Record<Lang, unknown>;

type CommandName = keyof (typeof COPY)['de']['commands'];
const COMMANDS: CommandName[] = ['help', 'play', 'stop', 'reset', 'tokens', 'eggs', 'comicsans'];

/** lea.comicsans(): the page is back to its own fonts after this time (ms). */
const COMIC_DURATION = 10_000;

/** Semantic colours, then the scales, as defined by @leape/design-system and site.css. */
const COLOUR_TOKENS = [
  'background',
  'foreground',
  'primary',
  'secondary',
  'muted',
  'muted-foreground',
  'accent',
  'border',
  'input',
  'ring',
  'destructive',
  'site-accent',
  'site-accent-soft',
];
const SIZE_TOKENS = [
  ...['1', '2', '3', '4', '5', '6', '8', '10', '12'].map((n) => `ds-space-${n}`),
  ...['sm', 'md', 'lg', 'full'].map((n) => `ds-radius-${n}`),
  ...['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl'].map((n) => `ds-text-${n}`),
];

/** Edit distance, for the typo suggestion. */
export function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j] ?? 0;
      row[j] = Math.min(
        current + 1,
        (row[j - 1] ?? 0) + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[b.length] ?? 0;
}

/** Closest known command for a typo, if it is close enough. */
export function closestCommand(name: string): CommandName | undefined {
  let best: CommandName | undefined;
  let bestDistance = 3;
  for (const command of COMMANDS) {
    const d = distance(name.toLowerCase(), command);
    if (d < bestDistance) {
      best = command;
      bestDistance = d;
    }
  }
  return best;
}

const font = 'font-family: system-ui, sans-serif;';
/**
 * The console has its own light or dark theme, usually the system's. Text keeps the
 * console's colour; the few coloured parts pick a tone for the theme, and the badges are
 * translucent, so they read on both.
 */
const dark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;
const tone = () =>
  dark()
    ? { command: '#c4b5fd', done: '#86efac', quiet: '#ffffff', warn: '#fcd34d' }
    : { command: '#6d28d9', done: '#15803d', quiet: '#52525b', warn: '#b45309' };
const badge = `${font} font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgb(127 127 127 / 45%); background: rgb(127 127 127 / 15%);`;

/** Egg labels from the footer counter (SiteFooter), else the ids. */
function eggLabels(): Partial<Record<EggId, string>> {
  try {
    return JSON.parse(
      document.querySelector<HTMLElement>('[data-play-counter]')?.dataset['eggs'] ?? '{}',
    ) as Partial<Record<EggId, string>>;
  } catch {
    return {};
  }
}

export function installConsole() {
  const lang: Lang = document.documentElement.lang === 'de' ? 'de' : 'en';
  const copy = COPY[lang];
  const root = getComputedStyle(document.documentElement);
  const token = (name: string) => root.getPropertyValue(`--${name}`).trim();

  // Greeting: the name in the headline font, badges in the design system's look.
  console.log(
    `%cLea Perchermeier%c\n\n${copy.badges.map(() => '%c%s%c ').join('')}\n\n%c${copy.hint}`,
    `font-family: 'Bricolage Grotesque Variable', system-ui, sans-serif; font-size: 28px; font-weight: 800; letter-spacing: -0.03em;`,
    '',
    ...copy.badges.flatMap((text) => [badge, text, '']),
    `${font} font-size: 13px; color: ${tone().quiet};`,
  );

  const found = () => findEgg('console', { turnOn: false });

  // lea.comicsans(): the whole page in Comic Sans (site.css), for a moment only.
  const comicFont = "font-family: 'Comic Sans MS', 'Comic Sans', 'Chalkboard SE', cursive;";
  let comicTimer = 0;
  const comicOff = () => {
    window.clearTimeout(comicTimer);
    delete document.documentElement.dataset['comicSans'];
    console.log(`%c${copy.comicOff}`, `${font} color: ${tone().quiet};`);
  };

  const commands: Record<CommandName, () => string | undefined> = {
    help() {
      found();
      console.log(`%c${copy.help}`, `${font} font-weight: 700; font-size: 13px;`);
      for (const name of COMMANDS) {
        console.log(
          `%clea.${name}()%c  ${copy.commands[name]}`,
          `font-family: ui-monospace, monospace; font-weight: 600; color: ${tone().command};`,
          `${font} color: ${tone().quiet};`,
        );
      }
      return undefined;
    },
    play() {
      findEgg('console', { turnOn: true });
      setPlay(true);
      return copy.on;
    },
    stop() {
      found();
      setPlay(false);
      return copy.off;
    },
    reset() {
      resetEggs();
      return copy.reset;
    },
    tokens() {
      found();
      console.groupCollapsed(copy.colours);
      for (const name of COLOUR_TOKENS) {
        const value = token(name);
        if (!value) continue;
        // Design system colours are HSL channels ("262 72% 52%").
        const colour = /^[\d.]+ [\d.]+% [\d.]+%$/.test(value) ? `hsl(${value})` : value;
        console.log(
          `%c  %c --${name}  ${colour}`,
          `background: ${colour}; border: 1px solid rgb(127 127 127 / 60%); border-radius: 3px; padding: 0 8px;`,
          'font-family: ui-monospace, monospace;',
        );
      }
      console.groupEnd();
      console.log(copy.sizes);
      console.table(
        Object.fromEntries(
          SIZE_TOKENS.map((name) => [`--${name}`, { value: token(name) }]).filter(
            ([, row]) => (row as { value: string }).value,
          ),
        ),
      );
      return undefined;
    },
    eggs() {
      found();
      const state = readPlayState();
      const labels = eggLabels();
      console.log(
        `%c${copy.eggs.replace('{found}', String(state.found.length)).replace('{total}', String(EGGS.length))}`,
        `${font} font-weight: 700; font-size: 13px;`,
      );
      for (const id of EGGS) {
        const done = state.found.includes(id);
        console.log(
          `%c${done ? '✓' : '☐'} ${done ? (labels[id] ?? id) : '???'}`,
          `${font} color: ${done ? tone().done : tone().quiet};`,
        );
      }
      if (state.found.length < EGGS.length)
        console.log(`%c${copy.eggsTip}`, `${font} color: ${tone().quiet};`);
      return undefined;
    },
    comicsans() {
      found();
      // Called again, it ends early.
      if ('comicSans' in document.documentElement.dataset) {
        comicOff();
        return undefined;
      }
      document.documentElement.dataset['comicSans'] = '';
      comicTimer = window.setTimeout(comicOff, COMIC_DURATION);
      console.log(
        `%c${copy.comicOn}%c\n${copy.comicOnNote}`,
        `${comicFont} font-size: 28px; font-weight: 700; color: ${tone().command};`,
        `${comicFont} font-size: 13px; color: ${tone().quiet};`,
      );
      return undefined;
    },
  };

  // Unknown names (typos) answer with a suggestion. Symbols and the names DevTools and
  // promises probe (then, toJSON, ...) stay undefined, so inspecting `lea` works as usual.
  window.lea = new Proxy(commands, {
    get(target, property, receiver) {
      if (typeof property === 'symbol' || property in target) {
        return Reflect.get(target, property, receiver) as unknown;
      }
      if (['then', 'toJSON', 'constructor', 'prototype', 'nodeType'].includes(property)) {
        return undefined;
      }
      return () => {
        const suggestion = closestCommand(property);
        console.log(
          `%c${copy.unknown.replace('{name}', property)} ${
            suggestion ? copy.suggest.replace('{name}', suggestion) : copy.list
          }`,
          `${font} color: ${tone().warn};`,
        );
        return undefined;
      };
    },
  });
}
