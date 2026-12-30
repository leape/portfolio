import { describe, expect, it } from 'vitest';
import {
  EGGS,
  EMPTY_STATE,
  LOGO_CLICK_GAP,
  counterText,
  discover,
  isUnlocked,
  nextClickSeries,
  parseState,
  serialiseState,
  setOn,
  isPride,
  setPride,
} from '../../src/lib/play/state';
import { blobFrames, blobProgress } from '../../src/lib/play/blob';

describe('play mode state', () => {
  it('reads nothing or malformed data as no state', () => {
    expect(parseState(null)).toEqual(EMPTY_STATE);
    expect(parseState('not json')).toEqual(EMPTY_STATE);
    expect(parseState('42')).toEqual(EMPTY_STATE);
    expect(parseState('{"on":"yes","found":"logo"}')).toEqual(EMPTY_STATE);
  });

  it('keeps known eggs once and drops unknown ones', () => {
    const state = parseState('{"on":true,"found":["logo","nope","logo","ink"]}');
    expect(state).toEqual({ on: true, unlocked: true, pride: false, found: ['logo', 'ink'] });
  });

  it('can be on without a find, and the first time on unlocks the counter', () => {
    expect(parseState('{"on":true,"found":[]}')).toEqual({
      on: true,
      unlocked: true,
      pride: false,
      found: [],
    });
    const on = setOn(EMPTY_STATE, true);
    expect(on).toEqual({ on: true, unlocked: true, pride: false, found: [] });
    expect(setOn(on, false)).toEqual({ on: false, unlocked: true, pride: false, found: [] });
  });

  it('shows pride only while the mode is on and keeps the choice for next time', () => {
    const chosen = setPride(setOn(EMPTY_STATE, true), true);
    expect(isPride(chosen)).toBe(true);
    const off = setOn(chosen, false);
    expect(isPride(off)).toBe(false);
    expect(isPride(setOn(off, true))).toBe(true);
  });

  it('round-trips through storage', () => {
    const state = { on: true, unlocked: true, pride: false, found: ['console' as const] };
    expect(parseState(serialiseState(state))).toEqual(state);
  });

  it('counts an egg once and unlocks with the first find', () => {
    expect(isUnlocked(EMPTY_STATE)).toBe(false);
    const first = discover(EMPTY_STATE, 'console');
    expect(first.isNew).toBe(true);
    expect(isUnlocked(first.state)).toBe(true);
    const again = discover(first.state, 'console');
    expect(again.isNew).toBe(false);
    expect(again.state.found).toEqual(['console']);
  });

  it('turns on and off once unlocked', () => {
    const { state } = discover(EMPTY_STATE, 'logo');
    expect(setOn(state, true).on).toBe(true);
    expect(setOn(setOn(state, true), false).on).toBe(false);
  });

  it('fills the counter template', () => {
    const { state } = discover(EMPTY_STATE, 'ink');
    expect(counterText('{found}/{total} found', state)).toBe(`1/${EGGS.length} found`);
  });

  it('counts quick logo clicks as one series and restarts after a pause', () => {
    let series = { count: 0, last: -Infinity };
    series = nextClickSeries(series, 1000);
    series = nextClickSeries(series, 1000 + LOGO_CLICK_GAP);
    expect(series.count).toBe(2);
    series = nextClickSeries(series, series.last + LOGO_CLICK_GAP + 1);
    expect(series.count).toBe(1);
  });
});

describe('ink blot shape', () => {
  // Deterministic randomness for the tests.
  const seeded = () => {
    let n = 0;
    return () => (n = (n * 9301 + 49297) % 233280) / 233280;
  };
  const parse = (frame: string) =>
    [...frame.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);

  it('keeps the same number of points in every frame, so the browser interpolates', () => {
    const frames = blobFrames(100, 200, 500, { random: seeded() });
    expect(frames).toHaveLength(25);
    const counts = frames.map((f) => parse(f).length);
    expect(new Set(counts)).toEqual(new Set([180]));
  });

  it('starts at the click point and ends covering the radius', () => {
    const frames = blobFrames(100, 200, 500, { random: seeded() });
    for (const [x, y] of parse(frames[0] ?? '')) {
      expect(x).toBeCloseTo(100, 0);
      expect(y).toBeCloseTo(200, 0);
    }
    for (const [x, y] of parse(frames.at(-1) ?? '')) {
      expect(Math.hypot((x ?? 0) - 100, (y ?? 0) - 200)).toBeGreaterThanOrEqual(500);
    }
  });

  it('splats fast, creeps while it wobbles, then floods', () => {
    expect(blobProgress(0)).toBe(0);
    expect(blobProgress(0.25)).toBeCloseTo(0.4);
    expect(blobProgress(0.7)).toBeCloseTo(0.5);
    expect(blobProgress(1)).toBeCloseTo(1);
  });

  it('has a wobbly edge while it grows', () => {
    const frames = blobFrames(0, 0, 500, { random: seeded() });
    const radii = parse(frames[12] ?? '').map(([x, y]) => Math.hypot(x ?? 0, y ?? 0));
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(20);
  });
});
