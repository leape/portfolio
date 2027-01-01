/**
 * Horizontal slide between the home page and a subpage (Lea, 01.01.2027). The two screens lie
 * side by side: "forward" pushes the current one out to the left, "back" brings it in again.
 * Uses the View Transitions API, so only snapshots of the two screens move (animations in
 * site.css, [data-slide]). Reduced motion gets a short cross-fade; motion "off" and browsers
 * without the API switch instantly.
 */
import { motionLevel } from '@leape/design-system/motion';

export type SlideDirection = 'forward' | 'back';

/** The DOM change of a slide that has not been applied yet. */
let pending: (() => void) | undefined;
let running: ViewTransition | undefined;

/** Applies a waiting change now. Call before reading or changing the screens' state. */
export function flushSlide() {
  pending?.();
}

export function slideTo(direction: SlideDirection, update: () => void, animate = true) {
  flushSlide();
  const level = motionLevel();
  const root = document.documentElement;
  if (!animate || level === 'off' || typeof document.startViewTransition !== 'function') {
    running?.skipTransition();
    update();
    return;
  }
  const apply = () => {
    if (pending !== apply) return;
    pending = undefined;
    update();
  };
  pending = apply;
  running?.skipTransition();
  root.dataset['slide'] = level === 'full' ? direction : 'fade';
  const transition = document.startViewTransition(apply);
  running = transition;
  // Skipped transitions reject `ready`; the change itself is applied either way.
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (running !== transition) return;
      running = undefined;
      delete root.dataset['slide'];
    });
}
