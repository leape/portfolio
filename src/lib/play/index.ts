/**
 * Play mode runtime shared by the page script (src/scripts/play.ts) and the islands
 * (settings switch, toast). State changes go through here, are stored and announced as a
 * `play:change` event on window, so every part stays in sync without a shared module
 * instance.
 */
import { transitionTheme } from '../theme-transition';
import {
  STORAGE_KEY,
  discover,
  isUnlocked,
  parseState,
  serialiseState,
  setOn,
  type EggId,
  type PlayState,
} from './state';

export const CHANGE_EVENT = 'play:change';

export type PlayChange = {
  state: PlayState;
  /** Egg found for the first time with this change. */
  found?: EggId;
  /** The mode is on for the very first time. */
  firstOn?: boolean;
};

export function readPlayState(): PlayState {
  try {
    return parseState(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseState(null);
  }
}

/** Mirrors the state on <html>, like the inline script in BaseLayout does before paint. */
function applyToRoot(state: PlayState) {
  const data = document.documentElement.dataset;
  if (isUnlocked(state)) data['playUnlocked'] = '';
  else delete data['playUnlocked'];
  if (state.on) data['play'] = '';
  else delete data['play'];
}

function commit(state: PlayState, before: PlayState, found?: EggId) {
  try {
    localStorage.setItem(STORAGE_KEY, serialiseState(state));
  } catch {
    // Storage unavailable (private mode): the mode lasts for this page only.
  }
  applyToRoot(state);
  const detail: PlayChange = { state };
  if (found) detail.found = found;
  if (state.on && !before.unlocked) detail.firstOn = true;
  window.dispatchEvent(new CustomEvent<PlayChange>(CHANGE_EVENT, { detail }));
}

/** Records a find. Returns true when the egg is new. */
export function findEgg(id: EggId, { turnOn = false } = {}): boolean {
  const before = readPlayState();
  const { state, isNew } = discover(before, id);
  const next = turnOn ? setOn(state, true) : state;
  if (isNew || next.on !== before.on) commit(next, before, isNew ? id : undefined);
  return isNew;
}

export function setPlay(on: boolean) {
  const before = readPlayState();
  const next = setOn(before, on);
  if (next.on !== before.on) commit(next, before);
}

export function onPlayChange(listener: (change: PlayChange) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<PlayChange>).detail);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

/**
 * Theme change hook for play mode. ThemeSwitch calls `changeTheme(apply)`; while play mode
 * is on its hook runs (src/lib/play/ink.ts), otherwise the standard animated change. Kept
 * on window so the island bundle and the page script share it.
 */
type ThemeChange = (apply: () => void) => void;
declare global {
  interface Window {
    __playThemeChange?: ThemeChange;
  }
}

export function changeTheme(apply: () => void) {
  const hook = window.__playThemeChange;
  if (hook) hook(apply);
  else transitionTheme(apply);
}

export function setThemeChangeHook(hook: ThemeChange | undefined) {
  if (hook) window.__playThemeChange = hook;
  else delete window.__playThemeChange;
}
