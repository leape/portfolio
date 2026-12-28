/**
 * Physics of the Newton's cradle on the 404 page (Lea, 29.12.2026). Pure, so it runs in
 * unit tests as well as in the browser.
 *
 * Each ball is a pendulum: φ'' = −(g/L) · sin φ − c · φ'. φ is the angle of the string,
 * positive to the right. Neighbouring balls touch at rest; when two of them meet, an
 * elastic collision of equal masses swaps their velocities. Resolving the pairs again and
 * again until nothing changes passes the momentum through the row, so one ball lifted
 * sends one ball out on the other side, two send two, three send three.
 */

/** Ball centres at rest, in SVG units (viewBox of the 404 page). */
export const CRADLE_PIVOTS = [88, 124, 160, 196, 232] as const;
export const CRADLE_PIVOT_Y = 24;
/** Pivot to ball centre. */
export const CRADLE_LENGTH = 144;
export const CRADLE_RADIUS = 18;
/** Starting lift of the first ball, as in the static pose. */
export const CRADLE_LIFT = (-32 * Math.PI) / 180;
/** One full period in seconds, slowed down from the real ~0.7 s of a cradle this size. */
export const CRADLE_PERIOD = 1.6;
const OMEGA = (2 * Math.PI) / CRADLE_PERIOD;
/** g/L, chosen so that small swings take CRADLE_PERIOD. */
const STIFFNESS = OMEGA * OMEGA;
/** Damping per second: the swing halves in about 5 s and dies out after about 20 s. */
const DAMPING = (2 * Math.LN2) / 5;
/** Largest angle a ball can be lifted to. */
export const CRADLE_MAX_ANGLE = (80 * Math.PI) / 180;
const SUBSTEP = 1 / 480;
const REST_ANGLE = 0.002;
const REST_SPEED = 0.01;

export type Ball = {
  /** Angle in radians, positive to the right. */
  angle: number;
  /** Angular speed in radians per second. */
  speed: number;
  /** Held by the pointer: moves with it and acts like an infinite mass in collisions. */
  held?: boolean;
};

export function restingCradle(): Ball[] {
  return CRADLE_PIVOTS.map(() => ({ angle: 0, speed: 0 }));
}

/** Horizontal position of a ball centre. */
export function ballX(balls: readonly Ball[], i: number) {
  return CRADLE_PIVOTS[i]! + CRADLE_LENGTH * Math.sin(balls[i]!.angle);
}

/**
 * State of the CSS loop (one ball out on each side, undamped) at time t in seconds, so the
 * simulation can take over the running animation without a jump.
 */
export function loopState(t: number): Ball[] {
  const s = OMEGA * (((t % CRADLE_PERIOD) + CRADLE_PERIOD) % CRADLE_PERIOD);
  const balls = restingCradle();
  // The active ball follows φ = θ₀ · cos(Ωt) with θ₀ the (negative) lift: ball 1 in the
  // first and last quarter, ball 5 in the two middle quarters.
  const active = s > Math.PI / 2 && s < (3 * Math.PI) / 2 ? balls.length - 1 : 0;
  balls[active] = {
    angle: CRADLE_LIFT * Math.cos(s),
    speed: -CRADLE_LIFT * OMEGA * Math.sin(s),
  };
  return balls;
}

/** Elastic collisions of touching neighbours, repeated until the row is resolved. */
export function resolveCollisions(balls: Ball[]) {
  for (let pass = 0; pass < balls.length * balls.length; pass++) {
    let changed = false;
    for (let i = 0; i < balls.length - 1; i++) {
      const a = balls[i]!;
      const b = balls[i + 1]!;
      const touching = ballX(balls, i + 1) - ballX(balls, i) <= 2 * CRADLE_RADIUS + 1e-6;
      // Compare the horizontal speeds of the two ball centres.
      const va = a.speed * Math.cos(a.angle);
      const vb = b.speed * Math.cos(b.angle);
      if (!touching || va <= vb + 1e-9) continue;
      if (a.held && b.held) continue;
      if (a.held) {
        b.speed = (2 * va - vb) / Math.cos(b.angle);
      } else if (b.held) {
        a.speed = (2 * vb - va) / Math.cos(a.angle);
      } else {
        a.speed = vb / Math.cos(a.angle);
        b.speed = va / Math.cos(b.angle);
      }
      changed = true;
    }
    if (!changed) break;
  }
  separate(balls);
}

/** Pushes overlapping neighbours apart, so the balls never sink into each other. */
function separate(balls: Ball[]) {
  for (let pass = 0; pass < balls.length; pass++) {
    let changed = false;
    for (let i = 0; i < balls.length - 1; i++) {
      const overlap = 2 * CRADLE_RADIUS - (ballX(balls, i + 1) - ballX(balls, i));
      if (overlap <= 1e-6) continue;
      const a = balls[i]!;
      const b = balls[i + 1]!;
      const shift = overlap / CRADLE_LENGTH;
      if (a.held) b.angle += shift;
      else if (b.held) a.angle -= shift;
      else {
        a.angle -= shift / 2;
        b.angle += shift / 2;
      }
      changed = true;
    }
    if (!changed) break;
  }
}

/** Advances the simulation by dt seconds. Returns false once every ball is at rest. */
export function stepCradle(balls: Ball[], dt: number) {
  const steps = Math.max(1, Math.round(Math.min(dt, 0.05) / SUBSTEP));
  const h = Math.min(dt, 0.05) / steps;
  for (let n = 0; n < steps; n++) {
    for (const ball of balls) {
      if (ball.held) continue;
      ball.speed += (-STIFFNESS * Math.sin(ball.angle) - DAMPING * ball.speed) * h;
      ball.angle += ball.speed * h;
    }
    resolveCollisions(balls);
  }
  const moving = balls.some(
    (b) => b.held || Math.abs(b.angle) > REST_ANGLE || Math.abs(b.speed) > REST_SPEED,
  );
  if (!moving) for (const b of balls) Object.assign(b, { angle: 0, speed: 0 });
  return moving;
}

/**
 * Moves the grabbed ball i to the given angle, dt seconds after the last move. Neighbours
 * it pushes against join the hand: a ball whose resting place lies inside the group leans
 * on it under gravity, so lifting ball 2 to the left carries ball 1 along. The others
 * swing freely. Held balls get the speed of the hand, so letting go can throw them.
 */
export function dragBall(balls: Ball[], i: number, angle: number, dt: number) {
  const before = balls.map((b) => b.angle);
  for (const ball of balls) ball.held = false;
  balls[i]!.held = true;
  balls[i]!.angle = Math.max(-CRADLE_MAX_ANGLE, Math.min(CRADLE_MAX_ANGLE, angle));
  const minGap = 2 * CRADLE_RADIUS;
  for (let j = i - 1; j >= 0 && balls[j + 1]!.held; j--) {
    const limit = ballX(balls, j + 1) - minGap;
    if (limit >= CRADLE_PIVOTS[j]!) break;
    balls[j]!.angle = Math.asin(clampUnit((limit - CRADLE_PIVOTS[j]!) / CRADLE_LENGTH));
    balls[j]!.held = true;
  }
  for (let j = i + 1; j < balls.length && balls[j - 1]!.held; j++) {
    const limit = ballX(balls, j - 1) + minGap;
    if (limit <= CRADLE_PIVOTS[j]!) break;
    balls[j]!.angle = Math.asin(clampUnit((limit - CRADLE_PIVOTS[j]!) / CRADLE_LENGTH));
    balls[j]!.held = true;
  }
  balls.forEach((ball, j) => {
    if (!ball.held) return;
    const hand = dt > 0 ? (ball.angle - before[j]!) / dt : 0;
    // Smoothed, so a jittery pointer does not throw the ball.
    ball.speed = clampSpeed(0.6 * ball.speed + 0.4 * hand);
  });
  separate(balls);
}

/**
 * Lets go of every ball. They keep the speed of the hand, unless the hand stood still
 * before letting go (still = true).
 */
export function releaseCradle(balls: Ball[], still = false) {
  for (const ball of balls) {
    if (ball.held && still) ball.speed = 0;
    ball.held = false;
  }
}

/** Highest throw: enough to reach about 80°, never over the top. */
const MAX_SPEED = 5;
function clampSpeed(x: number) {
  return Math.max(-MAX_SPEED, Math.min(MAX_SPEED, x));
}

function clampUnit(x: number) {
  return Math.max(-1, Math.min(1, x));
}

/** A tap: the ball gets a push away from the side it was hit on. */
export function pushBall(balls: Ball[], i: number, direction: -1 | 1) {
  balls[i]!.speed += direction * 2.4;
}
