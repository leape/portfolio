/**
 * Ink blot: while play mode is on, every colour scheme change grows as an ink blot
 * (src/lib/play/blob.ts) instead of the plain circle. An effect of the mode, no easter egg
 * of its own; the egg is the pride scheme (setPride in index.ts). Loaded only while the mode
 * is on (src/scripts/play.ts).
 */
import { BLOB_DURATION, blobFrames } from './blob';

export function install() {
  window.__playThemeShape = (x, y, radius) => ({
    frames: blobFrames(x, y, radius),
    duration: BLOB_DURATION,
    // The keyframes carry the timing (blobProgress).
    easing: 'linear',
  });
}

export function uninstall() {
  delete window.__playThemeShape;
}
