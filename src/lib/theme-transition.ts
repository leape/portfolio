/**
 * Animated colour scheme change (ThemeSwitch). The new scheme grows as a circle from the
 * click point, or from the focused control when the keyboard changed it. Uses the View
 * Transitions API; reduced motion gets a short cross-fade, motion "off" and browsers
 * without the API switch instantly. Escape skips a running transition.
 *
 * Play mode can replace the circle with another shape (src/lib/play/blob.ts) through
 * `window.__playThemeShape`, kept on window so the island bundle and the page script share it.
 */
import { motionLevel } from '@leape/design-system/motion';

/** Clip-path keyframes from the origin to a shape covering the viewport. */
export type ThemeShape = (
  x: number,
  y: number,
  radius: number,
) => { frames: string[]; duration: number; easing?: string };

declare global {
  interface Window {
    __playThemeShape?: ThemeShape;
  }
}

const DURATION = 600;
/** A pointer press older than this no longer counts as the origin (ms). */
const POINTER_MAX_AGE = 1500;

let lastPointer: { x: number; y: number; time: number } | undefined;
let running: ViewTransition | undefined;
let listening = false;

function listen() {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener(
    'pointerdown',
    (event) => {
      lastPointer = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    },
    { capture: true, passive: true },
  );
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') running?.skipTransition();
  });
}

/** Click point, else the centre of the focused control (keyboard), else the viewport. */
function origin(): { x: number; y: number } {
  if (lastPointer && performance.now() - lastPointer.time < POINTER_MAX_AGE) return lastPointer;
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && focused !== document.body) {
    const rect = focused.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

const circle: ThemeShape = (x, y, radius) => ({
  frames: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
  duration: DURATION,
});

/** Call once on the client before the first change, so the click point is known. */
export function prepareThemeTransition() {
  listen();
}

export function transitionTheme(apply: () => void) {
  listen();
  const level = motionLevel();
  if (level === 'off' || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }
  const root = document.documentElement;
  const { x, y } = origin();
  running?.skipTransition();
  root.dataset['themeTransition'] = level === 'full' ? 'reveal' : 'fade';
  const transition = document.startViewTransition(apply);
  running = transition;
  if (level === 'full') {
    // Radius that reaches the farthest viewport corner.
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const shape = window.__playThemeShape ?? circle;
    const { frames, duration, easing = 'cubic-bezier(0.2, 0.7, 0.2, 1)' } = shape(x, y, radius);
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: frames },
          {
            duration,
            easing,
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {
        // Skipped or aborted: the new scheme is already applied.
      });
  }
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (running !== transition) return;
      running = undefined;
      delete root.dataset['themeTransition'];
    });
}
