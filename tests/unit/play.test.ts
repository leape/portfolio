import { describe, expect, it } from 'vitest';
import {
  EGGS,
  EMPTY_STATE,
  LOGO_CLICK_GAP,
  counterText,
  discover,
  isUnlocked,
  nextClickSeries,
  parseState,
  serialiseState,
  setOn,
  resetFound,
  isPride,
  setPride,
  type EggId,
  type PlayState,
} from '../../src/lib/play/state';
import { blobFrames, blobProgress } from '../../src/lib/play/blob';
import { closestCommand, distance } from '../../src/lib/play/console';
import { REST, SHRINK, THIN, ringWeight, scaleAt, weightAt } from '../../src/lib/play/wave';
import {
  LOGO_STEPS,
  NO_TIPS,
  clueAnswer,
  commandCopy,
  commandSuggestions,
  eggsAnswer,
  matchCommand,
  nextLogoStep,
  replyChips,
  undoKeys,
} from '../../src/lib/play/commands';

describe('play mode state', () => {
  it('reads nothing or malformed data as no state', () => {
    expect(parseState(null)).toEqual(EMPTY_STATE);
    expect(parseState('not json')).toEqual(EMPTY_STATE);
    expect(parseState('42')).toEqual(EMPTY_STATE);
    expect(parseState('{"on":"yes","found":"logo"}')).toEqual(EMPTY_STATE);
  });

  it('keeps known eggs once and drops unknown ones', () => {
    const state = parseState('{"on":true,"found":["logo","nope","logo","pride"]}');
    expect(state).toEqual({ on: true, unlocked: true, pride: false, found: ['logo', 'pride'] });
  });

  it('can be on without a find, and the first time on unlocks the counter', () => {
    expect(parseState('{"on":true,"found":[]}')).toEqual({
      on: true,
      unlocked: true,
      pride: false,
      found: [],
    });
    const on = setOn(EMPTY_STATE, true);
    expect(on).toEqual({ on: true, unlocked: true, pride: false, found: [] });
    expect(setOn(on, false)).toEqual({ on: false, unlocked: true, pride: false, found: [] });
  });

  it('shows pride only while the mode is on and keeps the choice for next time', () => {
    const chosen = setPride(setOn(EMPTY_STATE, true), true);
    expect(isPride(chosen)).toBe(true);
    const off = setOn(chosen, false);
    expect(isPride(off)).toBe(false);
    expect(isPride(setOn(off, true))).toBe(true);
  });

  it('round-trips through storage', () => {
    const state = { on: true, unlocked: true, pride: false, found: ['console' as const] };
    expect(parseState(serialiseState(state))).toEqual(state);
  });

  it('counts an egg once and unlocks with the first find', () => {
    expect(isUnlocked(EMPTY_STATE)).toBe(false);
    const first = discover(EMPTY_STATE, 'console');
    expect(first.isNew).toBe(true);
    expect(isUnlocked(first.state)).toBe(true);
    const again = discover(first.state, 'console');
    expect(again.isNew).toBe(false);
    expect(again.state.found).toEqual(['console']);
  });

  it('turns on and off once unlocked', () => {
    const { state } = discover(EMPTY_STATE, 'logo');
    expect(setOn(state, true).on).toBe(true);
    expect(setOn(setOn(state, true), false).on).toBe(false);
  });

  it('fills the counter template', () => {
    const { state } = discover(EMPTY_STATE, 'pride');
    expect(counterText('{found}/{total} found', state)).toBe(`1/${EGGS.length} found`);
  });

  it('counts quick logo clicks as one series and restarts after a pause', () => {
    let series = { count: 0, last: -Infinity };
    series = nextClickSeries(series, 1000);
    series = nextClickSeries(series, 1000 + LOGO_CLICK_GAP);
    expect(series.count).toBe(2);
    series = nextClickSeries(series, series.last + LOGO_CLICK_GAP + 1);
    expect(series.count).toBe(1);
  });
});

describe('ink blot shape', () => {
  // Deterministic randomness for the tests.
  const seeded = () => {
    let n = 0;
    return () => (n = (n * 9301 + 49297) % 233280) / 233280;
  };
  const parse = (frame: string) =>
    [...frame.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);

  it('keeps the same number of points in every frame, so the browser interpolates', () => {
    const frames = blobFrames(100, 200, 500, { random: seeded() });
    expect(frames).toHaveLength(25);
    const counts = frames.map((f) => parse(f).length);
    expect(new Set(counts)).toEqual(new Set([180]));
  });

  it('starts at the click point and ends covering the radius', () => {
    const frames = blobFrames(100, 200, 500, { random: seeded() });
    for (const [x, y] of parse(frames[0] ?? '')) {
      expect(x).toBeCloseTo(100, 0);
      expect(y).toBeCloseTo(200, 0);
    }
    for (const [x, y] of parse(frames.at(-1) ?? '')) {
      expect(Math.hypot((x ?? 0) - 100, (y ?? 0) - 200)).toBeGreaterThanOrEqual(500);
    }
  });

  it('splats fast, creeps while it wobbles, then floods', () => {
    expect(blobProgress(0)).toBe(0);
    expect(blobProgress(0.25)).toBeCloseTo(0.4);
    expect(blobProgress(0.7)).toBeCloseTo(0.5);
    expect(blobProgress(1)).toBeCloseTo(1);
  });

  it('has a wobbly edge while it grows', () => {
    const frames = blobFrames(0, 0, 500, { random: seeded() });
    const radii = parse(frames[12] ?? '').map(([x, y]) => Math.hypot(x ?? 0, y ?? 0));
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(20);
  });
});

describe('LeAI secret commands', () => {
  it('recognise the logo request in both languages, however it is written', () => {
    for (const text of [
      'Mach das Logo größer',
      'mach das logo groesser!',
      'Kannst du das Logo größer machen?',
      'Make the logo bigger',
      'make logo BIGGER please',
    ]) {
      expect(matchCommand(text)).toBe('bigger');
    }
  });

  it('shrink the logo on a reply to "too big?" only while it is grown', () => {
    for (const text of [
      'Ja ist zu groß',
      'ja',
      'schon',
      'etwas',
      'naja',
      'ok',
      'Yes!',
      'a bit',
      'way too big',
      'viel zu viel',
      'mach es kleiner',
    ]) {
      expect(matchCommand(text, true)).toBe('smaller');
      expect(matchCommand(text, false)).toBeUndefined();
    }
    expect(matchCommand('Mach das Logo wieder kleiner')).toBe('smaller');
    expect(matchCommand('Logo zurück auf normal')).toBe('smaller');
  });

  it('keep the logo on a "no" while it is grown', () => {
    for (const text of ['nein', 'Nö, passt', 'eher nicht', 'nicht zu groß', 'not really', 'no']) {
      expect(matchCommand(text, true)).toBe('keep');
    }
  });

  it('do not take ordinary questions with "kleiner" for a command', () => {
    expect(matchCommand('Arbeitest du lieber in kleineren Teams?')).toBeUndefined();
    expect(matchCommand('Was hast du bei kleineren Kunden gemacht?')).toBeUndefined();
  });

  it('recognise detach instance', () => {
    expect(matchCommand('detach instance')).toBe('detach');
    expect(matchCommand('Detach!')).toBe('detach');
    expect(matchCommand('Instanz lösen')).toBe('detach');
  });

  it('reattach the chat from inside it, only while it is detached', () => {
    for (const text of ['Rückgängig', 'undo', 'reattach', 'Reset instance', 'wieder normal']) {
      expect(matchCommand(text, false, true)).toBe('attach');
      expect(matchCommand(text, false, false)).not.toBe('attach');
    }
    expect(matchCommand('detach instance', false, true)).toBe('detach');
  });

  it('offer the commands while typing "logo" or "detach"', () => {
    expect(commandSuggestions('Logo', 'de')).toEqual(['Kannst du das Logo größer machen?']);
    expect(commandSuggestions('detac', 'en')).toEqual(['Detach instance']);
    expect(commandSuggestions('Details zum Projekt', 'de')).toEqual([]);
    expect(commandSuggestions('Werdegang', 'de')).toEqual([]);
  });

  it('offer reply chips that the matcher understands', () => {
    const last = replyChips(
      { logoStep: LOGO_STEPS, lastAnswer: 'play-bigger', detached: false },
      'de',
    );
    expect(last.map((t) => matchCommand(t, true))).toEqual(['smaller', 'keep']);
    expect(replyChips({ logoStep: 1, lastAnswer: 'play-bigger', detached: false }, 'de')).toEqual(
      [],
    );
    const undo = replyChips({ logoStep: 0, detached: true }, 'en');
    expect(undo.map((t) => matchCommand(t, false, true))).toEqual(['attach']);
    for (const lang of ['de', 'en'] as const) {
      for (const text of commandSuggestions('logo detach', lang)) {
        expect(matchCommand(text)).toBeDefined();
      }
    }
  });

  it('leave ordinary questions alone', () => {
    for (const text of ['Wer hat das Logo gemacht?', 'Was ist eine Instanz?', 'bigger picture']) {
      expect(matchCommand(text)).toBeUndefined();
    }
  });

  it('grow the logo step by step up to the last step', () => {
    expect(nextLogoStep(0)).toBe(1);
    expect(nextLogoStep(1)).toBe(2);
    expect(nextLogoStep(LOGO_STEPS)).toBe(LOGO_STEPS);
  });

  it('show the undo shortcut of the platform', () => {
    expect(undoKeys('MacIntel', 'de')).toBe('⌘Z');
    expect(undoKeys('Win32', 'de')).toBe('Strg+Z');
    expect(undoKeys('Linux x86_64', 'en')).toBe('Ctrl+Z');
  });
});

describe('easter egg FAQ', () => {
  const on = (found: string[]) => parseState(JSON.stringify({ on: true, found }));

  it('is recognised with and without play mode, and offered while typing', () => {
    for (const text of ['Gibt es Easter Eggs?', 'easter egg', 'Hast du Geheimnisse?', 'secrets?']) {
      expect(matchCommand(text)).toBe('eggs');
    }
    expect(commandSuggestions('easte', 'de')).toContain('Gibt es Easter Eggs?');
    expect(matchCommand('Erzähl mir von deinem Hintergrund')).toBeUndefined();
  });

  /** Asks once for the eggs, then for `count` more tips; returns all answers. */
  const askTips = (state: PlayState, count: number, memory = NO_TIPS) => {
    const texts: string[] = [];
    for (let i = 0; i <= count; i++) {
      const reply = eggsAnswer(state, memory, 'de', i > 0);
      texts.push(reply.text);
      memory = reply.memory;
    }
    return { texts, memory };
  };
  const tips = commandCopy('de').tips;

  it('points to the egg without play mode', () => {
    expect(eggsAnswer(EMPTY_STATE, NO_TIPS, 'de').text).toContain('Optionen');
  });

  it('gives the count and a tip for an egg not found yet', () => {
    const first = eggsAnswer(on(['pride', 'logo']), NO_TIPS, 'de');
    expect(first.text).toContain(`2 von ${EGGS.length}`);
    expect(first.text).toContain(tips.wave);
    expect(first.moreTips).toBe(true);
    expect(matchCommand('Noch ein Tipp', false, false, true)).toBe('tip');
    expect(matchCommand('Tipps', false, false, true)).toBe('tip');
    expect(matchCommand('Noch ein Tipp')).toBeUndefined();
  });

  it('gives every tip once before it says that those were all', () => {
    const { texts } = askTips(on([]), EGGS.length * 2);
    EGGS.forEach((id, i) => {
      expect(texts[i]).toContain(tips[id]);
      expect(texts[i]).not.toContain('alle Tipps');
    });
    expect(texts[EGGS.length]).toContain('alle Tipps');
    expect(texts[EGGS.length]).toContain(tips.pride);
    expect(texts[EGGS.length * 2]).toContain('gar nicht zu');
  });

  it('does not count the hint to the settings as a tip', () => {
    const off = eggsAnswer(EMPTY_STATE, NO_TIPS, 'de');
    const next = eggsAnswer(on(['logo']), off.memory, 'de', true);
    expect(next.text).toContain(tips.pride);
    expect(next.text).not.toContain('Noch einer');
  });

  it('skips no tip when an egg is found in between', () => {
    const { memory } = askTips(on([]), 1);
    const next = eggsAnswer(on(['pride']), memory, 'de', true);
    expect(next.text).toContain(tips.logo);
  });

  it('never gives the solution of a chat command away', () => {
    for (const lang of ['de', 'en'] as const) {
      const { tips: all, clues } = commandCopy(lang);
      // The second tip for "detach" names the word on purpose.
      for (const text of [...Object.values(all), clues.bigger ?? '', clues.console ?? '']) {
        expect(['bigger', 'detach']).not.toContain(matchCommand(text));
      }
    }
  });

  it('gives a more concrete tip for the same egg on request', () => {
    const state = on(['pride', 'wave', 'logo']);
    const tip = eggsAnswer(state, NO_TIPS, 'de');
    expect(tip.text).toContain(tips.bigger);
    expect(tip.hasClue).toBe(true);
    const clue = clueAnswer(state, tip.memory, 'de');
    expect(clue.text).toBe(commandCopy('de').clues.bigger);
    expect(clue.hasClue).toBe(false);
    // The next tip goes on with the next egg.
    expect(eggsAnswer(state, clue.memory, 'de', true).text).toContain(tips.detach);
    // Without a second tip LeAI repeats the first.
    const easy = eggsAnswer(on([]), NO_TIPS, 'de');
    expect(easy.hasClue).toBe(false);
    expect(clueAnswer(on([]), easy.memory, 'de').text).toContain(tips.pride);
  });

  it('offers the request as a chip, understood in both languages only after a tip', () => {
    for (const lang of ['de', 'en'] as const) {
      const chips = replyChips(
        { logoStep: 0, lastAnswer: 'play-tip', detached: false, moreTips: true, hasClue: true },
        lang,
      );
      expect(chips.map((text) => matchCommand(text, false, false, true))).toEqual(['clue', 'tip']);
      expect(matchCommand(chips[0] ?? '')).toBeUndefined();
    }
  });

  it('accepts looser wordings right after the tip for that egg', () => {
    const after = (text: string, egg: EggId) => matchCommand(text, false, false, true, egg);
    expect(after('Mach’s größer', 'bigger')).toBe('bigger');
    expect(after('Trenn dich von deiner Komponente', 'detach')).toBe('detach');
    expect(after('Lös dich!', 'detach')).toBe('detach');
    expect(after('Lösung?', 'detach')).toBe('clue');
    expect(after('Mach’s größer', 'detach')).toBeUndefined();
    expect(matchCommand('Trenn dich von deiner Komponente')).toBeUndefined();
    expect(matchCommand('Das Logo ist zu klein')).toBe('bigger');
  });

  it('congratulates once everything is found', () => {
    const all = eggsAnswer(on([...EGGS]), NO_TIPS, 'en');
    expect(all.text).toContain(`all ${EGGS.length}`);
    expect(all.moreTips).toBe(false);
  });
});

describe('console commands', () => {
  it('measure the edit distance', () => {
    expect(distance('play', 'play')).toBe(0);
    expect(distance('paly', 'play')).toBe(2);
    expect(distance('tokn', 'tokens')).toBe(2);
  });

  it('suggest the closest command for a typo, nothing for unrelated names', () => {
    expect(closestCommand('paly')).toBe('play');
    expect(closestCommand('Help')).toBe('help');
    expect(closestCommand('egg')).toBe('eggs');
    expect(closestCommand('banana')).toBeUndefined();
  });
});

describe('starting the egg hunt over', () => {
  it('clears the finds and pride, keeps the mode and the counter', () => {
    const state = parseState(
      JSON.stringify({ on: true, pride: true, found: ['console', 'pride'] }),
    );
    expect(resetFound(state)).toEqual({ on: true, unlocked: true, pride: false, found: [] });
  });

  it('is recognised in both languages, and as the reply after the FAQ', () => {
    for (const text of [
      'Eiersuche neu starten',
      'Easter Eggs zurücksetzen',
      'reset the egg hunt',
    ]) {
      expect(matchCommand(text)).toBe('reset');
    }
    expect(matchCommand('Nochmal von vorn', false, false, true)).toBe('reset');
    expect(matchCommand('Nochmal von vorn')).toBeUndefined();
  });
});

describe('headline wave', () => {
  it('is thinnest at the pointer and keeps the resting weight further away', () => {
    expect(weightAt(0, 60)).toBe(THIN);
    expect(weightAt(60, 60)).toBeGreaterThan(THIN);
    expect(weightAt(60, 60)).toBeLessThan(REST);
    expect(weightAt(600, 60)).toBe(REST);
  });

  it('shrinks only the letters lighter than the resting weight', () => {
    expect(scaleAt(THIN)).toBeCloseTo(SHRINK);
    expect(scaleAt(REST)).toBe(1);
  });

  it('sends a thin ring out from a tap', () => {
    expect(ringWeight(0, 0, 60)).toBe(THIN);
    expect(ringWeight(840, 1000, 60)).toBe(THIN);
    expect(ringWeight(0, 1000, 60)).toBe(REST);
  });
});
