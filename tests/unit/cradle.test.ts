import { describe, expect, it } from 'vitest';
import {
  CRADLE_LIFT,
  CRADLE_PERIOD,
  dragBall,
  loopState,
  releaseCradle,
  restingCradle,
  stepCradle,
  type Ball,
} from '../../src/lib/cradle';

/** Lifts the first n balls to the left as a group and lets go. */
function lift(n: number): Ball[] {
  const balls = restingCradle();
  dragBall(balls, n - 1, CRADLE_LIFT, 0);
  for (const b of balls) b.speed = 0;
  releaseCradle(balls);
  return balls;
}

/** Runs until just after the first impact has passed through the row. */
function afterImpact(balls: Ball[]) {
  for (let t = 0; t < CRADLE_PERIOD / 2; t += 1 / 60) stepCradle(balls, 1 / 60);
  return balls;
}

const outRight = (balls: Ball[]) => balls.map((b) => b.angle > 0.05);

describe('Newton cradle physics', () => {
  it('lifting one, two or three balls sends as many out on the other side', () => {
    expect(outRight(afterImpact(lift(1)))).toEqual([false, false, false, false, true]);
    expect(outRight(afterImpact(lift(2)))).toEqual([false, false, false, true, true]);
    expect(outRight(afterImpact(lift(3)))).toEqual([false, false, true, true, true]);
  });

  it('dragging a middle ball carries the outer ones along', () => {
    const balls = restingCradle();
    dragBall(balls, 2, CRADLE_LIFT, 0);
    expect(balls.map((b) => Boolean(b.held))).toEqual([true, true, true, false, false]);
    expect(balls[0]!.angle).toBeLessThan(0);
  });

  it('a carried ball leans on the hand only while gravity pushes it there', () => {
    const balls = restingCradle();
    dragBall(balls, 1, CRADLE_LIFT, 0);
    dragBall(balls, 1, CRADLE_LIFT / 4, 0.1);
    expect(balls[0]!.held).toBe(true);
    dragBall(balls, 1, -CRADLE_LIFT / 4, 0.1);
    expect(balls[0]!.held).toBe(false);
    expect(balls.slice(2).every((b) => b.held)).toBe(true);
  });

  it('dies down to rest', () => {
    const balls = lift(1);
    let moving = true;
    let t = 0;
    while (moving && t < 60) {
      moving = stepCradle(balls, 1 / 60);
      t += 1 / 60;
    }
    expect(moving).toBe(false);
    expect(t).toBeGreaterThan(5);
    expect(balls.every((b) => b.angle === 0)).toBe(true);
  });

  it('takes over the CSS loop at the same pose', () => {
    expect(loopState(0)[0]!.angle).toBeCloseTo(CRADLE_LIFT);
    const quarter = loopState(CRADLE_PERIOD / 2);
    expect(quarter[4]!.angle).toBeCloseTo(-CRADLE_LIFT);
    expect(quarter[0]!.angle).toBe(0);
  });
});
