/**
 * Easter egg "wave": during the egg hunt the hero headline reacts to the pointer. The
 * headline keeps its weight; the letters near the pointer thin out to the lightest weight
 * and shrink towards the baseline, so a thin dent follows it (Bricolage Grotesque, wght 200–800).
 * On touch a tap sends one wave out from the tap point. Loaded only during the egg hunt
 * (src/scripts/play.ts).
 *
 * The headline is split into letters only while the wave runs and restored afterwards, so
 * the static headline keeps its kerning. Every letter keeps the width it has at the resting
 * weight, so lines never re-break. Screen readers keep the whole sentence (aria-label).
 */
import { motionLevel } from '@leape/design-system/motion';
import { findEgg } from './index';

/** Weight at rest (site.css .hero--tool .hero__title) and at the pointer. */
export const REST = 700;
export const THIN = 200;

/**
 * Weight of a letter `distance` px from the pointer, for a headline of `size` px. A bell
 * curve, about three letters wide on each side; far from the pointer the headline keeps its
 * resting weight.
 */
export function weightAt(distance: number, size: number): number {
  const spread = size * 1.6;
  const t = Math.exp(-(distance * distance) / (2 * spread * spread));
  return Math.round(REST - (REST - THIN) * t);
}

/** Smallest scale, at the thinnest letters. */
export const SHRINK = 0.7;

/** Scale of a letter at `weight`: the thinnest shrink, the resting ones keep their size. */
export function scaleAt(weight: number): number {
  return 1 - Math.max(0, (REST - weight) / (REST - THIN)) * (1 - SHRINK);
}

/** Tap wave: a thin ring running outwards, `elapsed` ms after the tap. */
export function ringWeight(distance: number, elapsed: number, size: number): number {
  const radius = (elapsed / 1000) * size * 14;
  const width = size * 1.2;
  const t = Math.exp(-((distance - radius) ** 2) / (2 * width * width));
  return Math.round(REST - (REST - THIN) * t);
}

const TAP_DURATION = 1100;

let title: HTMLElement | null = null;
let original = '';
let letters: { el: HTMLElement; x: number; y: number }[] = [];
let frame = 0;
let pointer: { x: number; y: number } | null = null;
let leaveTimer = 0;
let tapStart = 0;
let tapAt: { x: number; y: number } | null = null;
let counted = false;
/** The hero section listens, so the wave starts as the pointer comes near the headline. */
let area: HTMLElement | null = null;

function split() {
  if (!title || letters.length > 0) return;
  original = title.textContent ?? '';
  title.setAttribute('aria-label', original.trim());
  const words = original.trim().split(/\s+/);
  const fragment = document.createDocumentFragment();
  words.forEach((word, index) => {
    const wrap = document.createElement('span');
    wrap.className = 'wave__word';
    wrap.setAttribute('aria-hidden', 'true');
    for (const char of word) {
      const letter = document.createElement('span');
      letter.className = 'wave__char';
      letter.textContent = char;
      wrap.append(letter);
    }
    fragment.append(wrap);
    if (index < words.length - 1) fragment.append(' ');
  });
  title.replaceChildren(fragment);
  title.dataset['wave'] = '';
  // Fix every letter's width at the resting weight, so nothing moves when it swells.
  const chars = [...title.querySelectorAll<HTMLElement>('.wave__char')];
  const widths = chars.map((el) => el.getBoundingClientRect().width);
  chars.forEach((el, i) => (el.style.width = `${widths[i]}px`));
  measure(chars);
}

function measure(chars = letters.map((l) => l.el)) {
  letters = chars.map((el) => {
    const rect = el.getBoundingClientRect();
    return { el, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
}

function restore() {
  if (!title || letters.length === 0) return;
  title.replaceChildren(original);
  title.removeAttribute('aria-label');
  delete title.dataset['wave'];
  letters = [];
}

function render() {
  frame = 0;
  if (!title || letters.length === 0) return;
  const size = parseFloat(getComputedStyle(title).fontSize);
  const now = performance.now();
  const elapsed = now - tapStart;
  const tapping = tapAt && elapsed < TAP_DURATION;
  let lightest = REST;
  for (const { el, x, y } of letters) {
    let weight = REST;
    if (pointer) weight = weightAt(Math.hypot(x - pointer.x, y - pointer.y), size);
    else if (tapping && tapAt)
      weight = ringWeight(Math.hypot(x - tapAt.x, y - tapAt.y), elapsed, size);
    lightest = Math.min(lightest, weight);
    el.style.fontWeight = String(weight);
    el.style.setProperty('--wave-scale', scaleAt(weight).toFixed(3));
  }
  if (!counted && lightest <= THIN + 10) {
    counted = true;
    findEgg('wave');
  }
  if (tapping) frame = requestAnimationFrame(render);
  else if (tapAt && !pointer) {
    tapAt = null;
    reset();
    leaveTimer = window.setTimeout(restore, 400);
  }
}

/** Back to the resting weight and line (with the CSS transition). */
function reset() {
  for (const { el } of letters) {
    el.style.fontWeight = '';
    el.style.removeProperty('--wave-scale');
  }
}

const schedule = () => {
  frame ||= requestAnimationFrame(render);
};

const onMove = (event: PointerEvent) => {
  if (event.pointerType !== 'mouse' || motionLevel() === 'off') return;
  window.clearTimeout(leaveTimer);
  split();
  pointer = { x: event.clientX, y: event.clientY };
  schedule();
};

const onLeave = (event: PointerEvent) => {
  if (event.pointerType !== 'mouse') return;
  pointer = null;
  reset();
  // Back to rest with the CSS transition, then the plain headline returns.
  leaveTimer = window.setTimeout(restore, 400);
};

const onTap = (event: PointerEvent) => {
  if (event.pointerType === 'mouse' || motionLevel() !== 'full') return;
  window.clearTimeout(leaveTimer);
  split();
  tapAt = { x: event.clientX, y: event.clientY };
  tapStart = performance.now();
  schedule();
};

const onLayout = () => {
  if (letters.length > 0) measure();
};

export function install() {
  title = document.querySelector<HTMLElement>('.hero--tool .hero__title');
  area = title?.closest<HTMLElement>('.hero') ?? null;
  if (!title || !area) return;
  area.addEventListener('pointermove', onMove);
  area.addEventListener('pointerleave', onLeave);
  title.addEventListener('pointerdown', onTap);
  window.addEventListener('scroll', onLayout, { passive: true });
  window.addEventListener('resize', onLayout);
}

export function uninstall() {
  if (!title || !area) return;
  area.removeEventListener('pointermove', onMove);
  area.removeEventListener('pointerleave', onLeave);
  title.removeEventListener('pointerdown', onTap);
  window.removeEventListener('scroll', onLayout);
  window.removeEventListener('resize', onLayout);
  cancelAnimationFrame(frame);
  frame = 0;
  window.clearTimeout(leaveTimer);
  pointer = null;
  tapAt = null;
  restore();
  title = null;
  area = null;
}
