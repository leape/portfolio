/**
 * Easter egg "pimped theme switch": while play mode is on, the colour scheme change grows
 * as an ink blot (src/lib/play/blob.ts) instead of the plain circle. Loaded only while the
 * mode is on (src/scripts/play.ts).
 */
import { transitionTheme } from '../theme-transition';
import { BLOB_DURATION, blobFrames } from './blob';
import { findEgg, setThemeChangeHook } from './index';

export function install() {
  window.__playThemeShape = (x, y, radius) => ({
    frames: blobFrames(x, y, radius),
    duration: BLOB_DURATION,
    // The keyframes carry the timing (blobProgress).
    easing: 'linear',
  });
  setThemeChangeHook((apply) => {
    findEgg('ink');
    transitionTheme(apply);
  });
}

export function uninstall() {
  delete window.__playThemeShape;
  setThemeChangeHook(undefined);
}
