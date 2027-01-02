/**
 * Play mode (easter eggs) state. Pure functions so the runtime and the unit tests share them.
 *
 * The mode is a layer over the normal site: while it was never on, nothing changes except
 * the egg button in the settings menu, which turns it on and off. Hidden eggs turn it on as
 * well. Once on, the footer shows an egg icon with the count. Only what has to be tried
 * out counts as an easter egg, not the visible egg button. State lives in localStorage
 * (key "play"), no cookies.
 */

/**
 * Every easter egg, from easy to hard: LeAI gives the tips in this order. The console comes
 * last, it cannot be reached on a phone. The counter's total is this length.
 */
export const EGGS = ['pride', 'wave', 'logo', 'bigger', 'detach', 'console'] as const;
export type EggId = (typeof EGGS)[number];

export type PlayState = {
  /** Mode is active (effects run). */
  on: boolean;
  /** Mode was on at least once: the footer shows the counter. */
  unlocked: boolean;
  /** Pride colour scheme chosen in the theme switch; only applies while the mode is on. */
  pride: boolean;
  /** Eggs found so far, in the order of discovery. */
  found: EggId[];
};

export const STORAGE_KEY = 'play';

export const EMPTY_STATE: PlayState = { on: false, unlocked: false, pride: false, found: [] };

export function isEggId(value: unknown): value is EggId {
  return typeof value === 'string' && (EGGS as readonly string[]).includes(value);
}

/** Reads a stored value; anything malformed counts as no state. */
export function parseState(raw: string | null): PlayState {
  if (!raw) return EMPTY_STATE;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return EMPTY_STATE;
    const { on, unlocked, pride, found } = data as {
      on?: unknown;
      unlocked?: unknown;
      pride?: unknown;
      found?: unknown;
    };
    const eggs = Array.isArray(found) ? [...new Set(found.filter(isEggId))] : [];
    const isOn = on === true;
    return {
      on: isOn,
      unlocked: isOn || unlocked === true || eggs.length > 0,
      pride: pride === true,
      found: eggs,
    };
  } catch {
    return EMPTY_STATE;
  }
}

export function serialiseState(state: PlayState): string {
  return JSON.stringify(state);
}

export function isUnlocked(state: PlayState): boolean {
  return state.unlocked;
}

/** Adds an egg. `isNew` is false when it was found before. */
export function discover(state: PlayState, id: EggId): { state: PlayState; isNew: boolean } {
  if (state.found.includes(id)) return { state, isNew: false };
  return { state: { ...state, unlocked: true, found: [...state.found, id] }, isNew: true };
}

/** Turns the mode on or off; the first time on unlocks the counter. */
export function setOn(state: PlayState, on: boolean): PlayState {
  return { ...state, on, unlocked: state.unlocked || on };
}

/** Pride shows only while the mode is on; turning the mode off keeps the choice for next time. */
export function isPride(state: PlayState): boolean {
  return state.on && state.pride;
}

/** Chooses or leaves the pride colour scheme. */
export function setPride(state: PlayState, pride: boolean): PlayState {
  return { ...state, pride };
}

/** Starts the egg hunt over: nothing found, pride off; the mode and the counter stay. */
export function resetFound(state: PlayState): PlayState {
  return { ...state, pride: false, found: [] };
}

/** Counter text, e.g. "2/3 found" from the template "{found}/{total} found". */
export function counterText(template: string, state: PlayState): string {
  return template
    .replace('{found}', String(state.found.length))
    .replace('{total}', String(EGGS.length));
}

/** Logo clicks that count as one series: at most this far apart (ms). */
export const LOGO_CLICK_GAP = 800;
/** Clicks in one series that unlock the logo egg. */
export const LOGO_CLICKS = 5;

/** Next click series: the count restarts after a longer pause. */
export function nextClickSeries(
  series: { count: number; last: number },
  now: number,
): { count: number; last: number } {
  const count = now - series.last <= LOGO_CLICK_GAP ? series.count + 1 : 1;
  return { count, last: now };
}
