/**
 * Play mode entry points, loaded on every page with the rail (BaseLayout).
 *
 * - A greeting in the DevTools console and a small command line on `lea` (egg "console",
 *   src/lib/play/console.ts); `lea.play()` is a second switch next to the egg button.
 * - In play mode only: the logo squishes a bit more with every quick click and says so
 *   on the fifth (egg "logo"). Where it links to the current page it then scrolls to the
 *   top instead of reloading; without play mode it stays a plain link.
 * - The counter in the footer.
 * - The effects themselves are loaded only while the mode is on.
 */
import { motionLevel } from '@leape/design-system/motion';
import { COMMAND_EVENT, findEgg, onPlayChange, readPlayState, type PlayCommand } from '../lib/play';
import { installConsole } from '../lib/play/console';
import { forcesMotion, playMotionLevel } from '../lib/play/motion';
import { LOGO_CLICKS, counterText, nextClickSeries, type PlayState } from '../lib/play/state';

const de = document.documentElement.lang === 'de';
const copy = { tickle: de ? 'Hey, das kitzelt!' : 'Hey, that tickles!' };
// DevTools console: greeting and the lea.* commands (egg "console").
installConsole();
// Logo (egg "logo"), in play mode only.
const logo = document.querySelector<HTMLAnchorElement>('.rail__logo');
let series = { count: 0, last: -Infinity };
let bubble: HTMLElement | undefined;
let bubbleTimer = 0;

/** Squash and stretch, stronger with every click of the series. */
function squish(count: number) {
  if (!logo || playMotionLevel() !== 'full') return;
  const s = Math.min(0.1 + 0.07 * (count - 1), 0.42);
  logo.animate(
    {
      transform: [
        'scale(1, 1)',
        `scale(${1 + s}, ${1 - s})`,
        `scale(${1 - s / 2}, ${1 + s / 2})`,
        `scale(${1 + s / 5}, ${1 - s / 5})`,
        'scale(1, 1)',
      ],
    },
    { duration: 380 + count * 60, easing: 'ease-out' },
  );
}

/** Speech bubble next to the logo (above it where the rail is a bar at the bottom). */
function say(text: string) {
  if (!logo) return;
  bubble?.remove();
  window.clearTimeout(bubbleTimer);
  const rect = logo.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'play-bubble';
  // Decorative; the toast announces the find.
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  const bar = rect.top > window.innerHeight / 2;
  el.dataset['side'] = bar ? 'top' : 'end';
  if (bar) {
    el.style.left = `${rect.left}px`;
    el.style.bottom = `${window.innerHeight - rect.top + 8}px`;
  } else {
    el.style.left = `${rect.right + 12}px`;
    el.style.top = `${rect.top + rect.height / 2}px`;
  }
  document.body.append(el);
  bubble = el;
  bubbleTimer = window.setTimeout(() => {
    el.remove();
    if (bubble === el) bubble = undefined;
  }, 2500);
}

// LeAI "Mach das Logo größer" (egg "bigger"): data-logo-step on <html> scales the logo
// (site.css). A click on the grown logo or Escape shrinks it back.
const shrinkLogo = () => delete document.documentElement.dataset['logoStep'];
window.addEventListener(COMMAND_EVENT, (event) => {
  const { id, step } = (event as CustomEvent<PlayCommand>).detail;
  if (id !== 'bigger') return;
  if (step > 0) {
    document.documentElement.dataset['logoStep'] = String(step);
    scrollStart = window.scrollY;
  } else shrinkLogo();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && 'logoStep' in document.documentElement.dataset) shrinkLogo();
});
// Scrolling the page with the chat closed shrinks it as well, after a short distance. The
// start point moves along while a dialog or subpage is open, so closing it (iOS restores the scroll
// position then) does not count as scrolling.
const SHRINK_DISTANCE = 160;
let scrollStart = window.scrollY;
window.addEventListener(
  'scroll',
  () => {
    if (!('logoStep' in document.documentElement.dataset)) return;
    if (
      document.querySelector('[role="dialog"][data-state="open"], [data-subpage]:not([hidden])')
    ) {
      scrollStart = window.scrollY;
      return;
    }
    if (Math.abs(window.scrollY - scrollStart) > SHRINK_DISTANCE) shrinkLogo();
  },
  { passive: true },
);
logo?.addEventListener('click', (event) => {
  if ('logoStep' in document.documentElement.dataset) {
    event.preventDefault();
    shrinkLogo();
    return;
  }
  if (!readPlayState().on) return;
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  // Where the logo links to the current page, a click would only reload it.
  if (new URL(logo.href).pathname === location.pathname) {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: motionLevel() === 'full' ? 'smooth' : 'auto' });
  }
  series = nextClickSeries(series, event.timeStamp);
  squish(series.count);
  if (series.count === LOGO_CLICKS) {
    say(copy.tickle);
    findEgg('logo');
    series = { count: 0, last: -Infinity };
  }
});

// Pride: the rail and the case study anchor navigation float over the colour bands and
// take the hue and accent of the band at their middle. Scroll events of the page and of the
// subpage screen.
const BANDS =
  'main > .site-section, .cv > *, .case > .case__header, .case > .case__hero, .case > .case__section';
let tocFrame = 0;
const syncToc = () => {
  tocFrame = 0;
  if (!('pride' in document.documentElement.dataset)) return;
  const subpage = document.querySelector<HTMLElement>('[data-subpage]:not([hidden])');
  for (const floating of document.querySelectorAll<HTMLElement>('[data-case-toc], .rail')) {
    const rect = floating.getBoundingClientRect();
    if (rect.height === 0) continue;
    const middle = rect.top + rect.height / 2;
    // The rail follows the subpage while it is open, else the page.
    const scope = floating.matches('.rail') ? (subpage ?? document) : floating.parentElement;
    const bands = [...(scope?.querySelectorAll<HTMLElement>(BANDS) ?? [])].filter(
      (el) => !subpage || floating.matches('[data-case-toc]') || subpage.contains(el),
    );
    const shown = bands.filter((el) => el.getBoundingClientRect().height > 0);
    const band = shown.filter((el) => el.getBoundingClientRect().top <= middle).at(-1) ?? shown[0];
    if (!band) continue;
    const style = getComputedStyle(band);
    floating.style.setProperty('--pride-float-hue', style.getPropertyValue('--pride-hue'));
    floating.style.setProperty('--pride-float-accent', style.getPropertyValue('--site-accent'));
    floating.style.setProperty('--pride-float-soft', style.getPropertyValue('--site-accent-soft'));
  }
};
const scheduleToc = () => {
  tocFrame ||= requestAnimationFrame(syncToc);
};
document.addEventListener('scroll', scheduleToc, { capture: true, passive: true });
window.addEventListener('resize', scheduleToc);
// The subpage renders its content on open, and pride can switch on at any time.
document.addEventListener('subpagechange', scheduleToc);
new MutationObserver(scheduleToc).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-pride'],
});
document.addEventListener('click', () => window.setTimeout(scheduleToc, 50));
scheduleToc();

// Footer counter (egg icon); CSS shows it once something is found.
const counters = [...document.querySelectorAll<HTMLElement>('[data-play-counter]')];
const renderCounter = (state: PlayState) => {
  for (const el of counters) {
    // The icon shows the find, the count is the tooltip and the screen reader text.
    const text = counterText(el.dataset['template'] ?? '', state);
    for (const target of el.querySelectorAll('[data-play-counter-text], [data-play-counter-tip]')) {
      target.textContent = text;
    }
  }
};

// Effects, loaded while the mode is on: the ink blot theme change and the headline wave.
type Effect = { install: () => void; uninstall: () => void };
let effects: Promise<Effect[]> | undefined;
const syncEffects = (on: boolean) => {
  if (on) {
    effects ??= Promise.all([import('../lib/play/ink'), import('../lib/play/wave')]);
    void effects.then((list) => {
      if (readPlayState().on) list.forEach((effect) => effect.install());
    });
  } else {
    void effects?.then((list) => list.forEach((effect) => effect.uninstall()));
  }
};

// Tells the CSS of the easter eggs to move despite reduced motion (touch devices only).
const syncMotion = () => {
  document.documentElement.toggleAttribute('data-play-motion', forcesMotion());
};
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', syncMotion);

const initial = readPlayState();
syncMotion();
renderCounter(initial);
syncEffects(initial.on);
let wasOn = initial.on;
onPlayChange(({ state }) => {
  syncMotion();
  renderCounter(state);
  if (!state.on) shrinkLogo();
  if (state.on !== wasOn) syncEffects(state.on);
  wasOn = state.on;
});
