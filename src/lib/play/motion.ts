/**
 * Motion level of the easter eggs. On touch devices they play in full even when the system
 * asks for reduced motion (Input Lea 02.01.2027): the effect is the whole egg, the visitor
 * starts the egg hunt and every effect themselves, and nothing runs on its own. The rest of
 * the site keeps the reduced level, and an explicit data-motion on <html> always wins.
 */
import { motionLevel } from '@leape/design-system/motion';

const TOUCH = '(hover: none) and (pointer: coarse)';

/** The egg hunt is on, on a touch device whose system asks for reduced motion. */
export function forcesMotion(): boolean {
  const root = document.documentElement;
  return (
    'play' in root.dataset &&
    !root.hasAttribute('data-motion') &&
    motionLevel() === 'reduced' &&
    window.matchMedia(TOUCH).matches
  );
}

/** Use instead of motionLevel() for everything that belongs to an easter egg. */
export function playMotionLevel(): ReturnType<typeof motionLevel> {
  return forcesMotion() ? 'full' : motionLevel();
}
