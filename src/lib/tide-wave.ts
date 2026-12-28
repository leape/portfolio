/**
 * Shape of the Tides wave, ported from the animation concept of the start screen
 * (test-tides, assets/wave.js, MIT, Lea Perchermeier): an organic blob whose radius is a sum
 * of a few sine waves, smoothed with Catmull-Rom into cubic Béziers. Only the neutral day
 * state, without the module pills and tags. Pure, so the card can render the first frame on
 * the server and animate it in the browser.
 */
const TAU = Math.PI * 2;
/** Core radius in SVG units (viewBox -200 -200 400 400). */
export const WAVE_RADIUS = 80;
export const WAVE_POINTS = 64;
/** Halo layers around the core, outermost first. */
export const WAVE_LAYERS = [3, 2, 1] as const;
const SPREAD = 0.16;
// Neutral day state of the concept: energy 0.45, unrest 0.05.
const ENERGY = 0.45;
const UNREST = 0.05;
/** Motion factors per level, as in the concept (design.md, "Bewegungsstufen"). */
export const WAVE_MOTION = {
  full: { speed: 1, amp: 1, unrest: 1 },
  reduced: { speed: 0.35, amp: 0.55, unrest: 0.4 },
  off: { speed: 0, amp: 0.4, unrest: 0 },
} as const;
export type WaveMotion = keyof typeof WAVE_MOTION;
/** Time units per second of the neutral state (base speed 0.9 plus 1.6 × energy). */
export const WAVE_SPEED = 0.9 + 1.6 * ENERGY;
const AMP = 0.06 + 0.12 * ENERGY;

function radiusAt(theta: number, layer: number, t: number, amp: number, unrest: number) {
  const ph = layer * 1.7;
  const wave =
    0.55 * Math.sin(3 * theta + 0.9 * t + ph) +
    0.3 * Math.sin(5 * theta - 1.3 * t + 2 * ph) +
    0.15 * Math.sin(2 * theta + 0.5 * t + ph);
  const rough = 0.6 * Math.sin(9 * theta + 3.1 * t + ph) + 0.4 * Math.sin(13 * theta - 2.3 * t);
  return 1 + amp * (1 + layer * 0.35) * wave + unrest * 0.06 * rough;
}

function path(layer: number, scale: number, t: number, amp: number, unrest: number) {
  const n = WAVE_POINTS;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const th = (i / n) * TAU;
    const r = WAVE_RADIUS * scale * radiusAt(th, layer, t, amp, unrest);
    pts.push([r * Math.cos(th), r * Math.sin(th)]);
  }
  const at = (i: number) => pts[(i + n) % n]!;
  let d = `M${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Path of a halo layer (1 to 3) at time t. */
export function layerPath(layer: number, t: number, motion: WaveMotion = 'full') {
  const f = WAVE_MOTION[motion];
  return path(layer, 1 + layer * SPREAD, t, AMP * f.amp, UNREST * f.unrest);
}

/** Path of the core at time t. */
export function corePath(t: number, motion: WaveMotion = 'full') {
  const f = WAVE_MOTION[motion];
  return path(0, 0.82, t, AMP * 0.8 * f.amp, UNREST * 0.7 * f.unrest);
}

/** Opacity of a halo layer, decreasing outwards. */
export function layerOpacity(layer: number) {
  return Math.max(0.08, 0.5 - layer * 0.13);
}
