/**
 * Play mode shape for the colour scheme change: an ink blot with a wobbly edge instead of
 * the circle (src/lib/theme-transition.ts). Pure, so the unit tests can check it.
 *
 * The edge is a polygon whose radius follows a few sine waves around the centre. The waves
 * drift from frame to frame, so the edge wobbles while the blot grows. Every frame has the
 * same number of points, so the browser interpolates between them; the last frame is a
 * plain circle slightly larger than the viewport, so the new scheme covers everything.
 */
export type BlobOptions = {
  points?: number;
  /** Edge amplitude relative to the radius. */
  wobble?: number;
  /** Keyframes after the start. */
  steps?: number;
  random?: () => number;
};

/** Slower than the standard circle (600 ms), so the wobble is visible. */
export const BLOB_DURATION = 1800;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 3;

/**
 * Share of the radius over time, in three phases: the blot splats to 40 % quickly, wobbles
 * while it creeps to 50 %, then floods the rest. The keyframes carry the timing, so the
 * animation itself runs linear.
 */
export function blobProgress(t: number): number {
  if (t < 0.25) return 0.4 * easeOut(t / 0.25);
  if (t < 0.7) return 0.4 + 0.1 * ((t - 0.25) / 0.45);
  return 0.5 + 0.5 * easeIn((t - 0.7) / 0.3);
}

export function blobFrames(
  x: number,
  y: number,
  radius: number,
  { points = 180, wobble = 0.24, steps = 24, random = Math.random }: BlobOptions = {},
): string[] {
  const waves = [3, 5, 7].map((k) => ({
    k,
    phase: random() * Math.PI * 2,
    amp: 0.5 + random() * 0.5,
    // Turns of drift over the whole animation; the sign sets the direction.
    drift: (random() < 0.5 ? -1 : 1) * (1.5 + random() * 2) * Math.PI * 2,
  }));
  const total = waves.reduce((sum, w) => sum + w.amp, 0);
  const frames: string[] = [];
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    const last = s === steps;
    // The last frame is round and just past the viewport, so nothing stays uncovered.
    const base = last ? radius * 1.02 : radius * blobProgress(t) * (1 + wobble);
    const amplitude = last ? 0 : wobble * (1 - 0.5 * easeIn(t));
    const coords: string[] = [];
    for (let i = 0; i < points; i += 1) {
      const angle = (i / points) * Math.PI * 2;
      const noise =
        waves.reduce((sum, w) => sum + w.amp * Math.sin(w.k * angle + w.phase + w.drift * t), 0) /
        total;
      const r = base * (1 + amplitude * noise);
      coords.push(
        `${(x + r * Math.cos(angle)).toFixed(1)}px ${(y + r * Math.sin(angle)).toFixed(1)}px`,
      );
    }
    frames.push(`polygon(${coords.join(', ')})`);
  }
  return frames;
}
