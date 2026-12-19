/**
 * kernel-pool — deterministic top-down pool / billiards table.
 * Cue ball (id 0) + 6 or 10 numbered object balls, six pockets, cushion and ball-ball
 * collisions, rolling friction and shot settlement. Pure data, no DOM.
 */

export type PoolBalls = 6 | 10;
export type PoolAssist = 'on' | 'off';

export interface ConfigPool {
  balls: PoolBalls;
  assist: PoolAssist;
}

export interface PoolBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  color: string;
}

export interface StatePool {
  config: ConfigPool;
  balls: PoolBall[];
  shots: number;
  potted: number;
  score: number;
  fouls: number;
  streak: number;
  bestStreak: number;
  status: 'aiming' | 'moving' | 'won';
  pottedThisShot: number;
  scratchThisShot: boolean;
}

export interface PoolPocket {
  x: number;
  y: number;
}

export type PoolCommand = { type: 'shoot'; dirX: number; dirY: number; power: number } | { type: 'tick'; ms: number };

export type PoolEvent =
  | { type: 'shoot'; power: number; speed: number }
  | { type: 'pocketed'; id: number; points: number; scratch: boolean; x: number; y: number }
  | { type: 'settled'; potted: number; scratch: boolean; streak: number; bonus: number; score: number }
  | { type: 'won'; score: number; shots: number; bonus: number };

export interface PoolStep {
  state: StatePool;
  events: PoolEvent[];
}

export interface PoolVec {
  x: number;
  y: number;
}

export interface PoolAimPreview {
  points: PoolVec[];
  bounce: boolean;
  hitId: number | null;
  ghost: PoolVec;
}

export const POOL_W = 360;
export const POOL_H = 240;
export const POOL_R = 8;
export const POOL_POCKET_R = 15;
export const POOL_START_X = 86;
export const POOL_START_Y = 120;
export const POOL_DECEL = 180;
export const POOL_STOP_SPEED = 4;
export const POOL_MIN_SPEED = 120;
export const POOL_MAX_SPEED = 620;
export const POOL_WALL_E = 0.72;
export const POOL_BALL_E = 0.96;
export const POOL_POCKETS: readonly PoolPocket[] = [
  { x: 4, y: 4 },
  { x: 356, y: 4 },
  { x: 4, y: 236 },
  { x: 356, y: 236 },
  { x: 180, y: 3 },
  { x: 180, y: 237 },
];

const BALL_COLORS = [
  '#f8fafc', // cue ball
  '#f59e0b',
  '#3b82f6',
  '#ef4444',
  '#8b5cf6',
  '#f97316',
  '#10b981',
  '#e11d48',
  '#0ea5e9',
  '#a855f7',
  '#84cc16',
];

export function normalizeConfigPool(raw?: { balls?: unknown; assist?: unknown } | null): ConfigPool {
  const ballsRaw = raw?.balls;
  const balls: PoolBalls = ballsRaw === 10 || ballsRaw === '10' ? 10 : 6;
  const assist: PoolAssist = raw?.assist === 'off' ? 'off' : 'on';
  return { balls, assist };
}

function makeRack(count: PoolBalls): PoolBall[] {
  const balls: PoolBall[] = [
    { id: 0, x: POOL_START_X, y: POOL_START_Y, vx: 0, vy: 0, pocketed: false, color: BALL_COLORS[0] as string },
  ];
  const apexX = 236;
  const gapX = POOL_R * 2 * 0.866 + 0.5;
  const gapY = POOL_R * 2 + 0.4;
  let id = 1;
  for (let row = 0; id <= count; row++) {
    for (let i = 0; i <= row && id <= count; i++) {
      balls.push({
        id,
        x: apexX + row * gapX,
        y: POOL_START_Y + (i - row / 2) * gapY,
        vx: 0,
        vy: 0,
        pocketed: false,
        color: BALL_COLORS[id] ?? '#94a3b8',
      });
      id += 1;
    }
  }
  return balls;
}

export function createStatePool(_seed: number, rawConfig?: { balls?: unknown; assist?: unknown } | null): StatePool {
  const config = normalizeConfigPool(rawConfig);
  return {
    config,
    balls: makeRack(config.balls),
    shots: 0,
    potted: 0,
    score: 0,
    fouls: 0,
    streak: 0,
    bestStreak: 0,
    status: 'aiming',
    pottedThisShot: 0,
    scratchThisShot: false,
  };
}

function cloneState(s: StatePool): StatePool {
  return { ...s, config: { ...s.config }, balls: s.balls.map((b) => ({ ...b })) };
}

export function cueBall(s: StatePool): PoolBall {
  return s.balls[0] as PoolBall;
}

export function objectBallsLeft(s: StatePool): number {
  let n = 0;
  for (const b of s.balls) if (b.id !== 0 && !b.pocketed) n += 1;
  return n;
}

function respotCue(s: StatePool): void {
  const cue = cueBall(s);
  cue.vx = 0;
  cue.vy = 0;
  cue.pocketed = false;
  for (let attempt = 0; attempt < 24; attempt++) {
    const x = POOL_START_X + attempt * 9;
    const y = POOL_START_Y;
    let clear = true;
    for (const b of s.balls) {
      if (b.id === 0 || b.pocketed) continue;
      if (Math.hypot(b.x - x, b.y - y) < POOL_R * 2 + 1.5) {
        clear = false;
        break;
      }
    }
    if (clear && x < POOL_W - POOL_R) {
      cue.x = x;
      cue.y = y;
      return;
    }
  }
  cue.x = POOL_START_X;
  cue.y = POOL_START_Y;
}

function stepPhysics(s: StatePool, dt: number, events: PoolEvent[]): void {
  const r = POOL_R;
  for (const b of s.balls) {
    if (b.pocketed) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp <= POOL_STOP_SPEED) {
      b.vx = 0;
      b.vy = 0;
    } else {
      const ns = Math.max(0, sp - POOL_DECEL * dt);
      const k = ns / sp;
      b.vx *= k;
      b.vy *= k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
  }

  for (const b of s.balls) {
    if (b.pocketed) continue;
    for (const p of POOL_POCKETS) {
      if (Math.hypot(b.x - p.x, b.y - p.y) <= POOL_POCKET_R) {
        b.pocketed = true;
        b.vx = 0;
        b.vy = 0;
        if (b.id === 0) {
          if (!s.scratchThisShot) s.fouls += 1;
          s.scratchThisShot = true;
          events.push({ type: 'pocketed', id: 0, points: 0, scratch: true, x: p.x, y: p.y });
        } else {
          s.potted += 1;
          s.pottedThisShot += 1;
          s.score += 10;
          events.push({ type: 'pocketed', id: b.id, points: 10, scratch: false, x: b.x, y: b.y });
        }
        break;
      }
    }
  }

  for (const b of s.balls) {
    if (b.pocketed) continue;
    if (b.x < r) {
      b.x = r;
      if (b.vx < 0) b.vx = -b.vx * POOL_WALL_E;
    } else if (b.x > POOL_W - r) {
      b.x = POOL_W - r;
      if (b.vx > 0) b.vx = -b.vx * POOL_WALL_E;
    }
    if (b.y < r) {
      b.y = r;
      if (b.vy < 0) b.vy = -b.vy * POOL_WALL_E;
    } else if (b.y > POOL_H - r) {
      b.y = POOL_H - r;
      if (b.vy > 0) b.vy = -b.vy * POOL_WALL_E;
    }
  }

  const minDist = r * 2;
  for (let i = 0; i < s.balls.length; i++) {
    const a = s.balls[i] as PoolBall;
    if (a.pocketed) continue;
    for (let j = i + 1; j < s.balls.length; j++) {
      const b = s.balls[j] as PoolBall;
      if (b.pocketed) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist >= minDist) continue;
      if (dist < 1e-6) {
        dx = 1;
        dy = 0;
        dist = 1;
      }
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const imp = (-(1 + POOL_BALL_E) * vn) / 2;
        a.vx -= imp * nx;
        a.vy -= imp * ny;
        b.vx += imp * nx;
        b.vy += imp * ny;
      }
    }
  }
}

function anyoneMoving(s: StatePool): boolean {
  for (const b of s.balls) {
    if (!b.pocketed && (b.vx !== 0 || b.vy !== 0)) return true;
  }
  return false;
}

function settleShot(s: StatePool, events: PoolEvent[]): void {
  const potted = s.pottedThisShot;
  const scratch = s.scratchThisShot;
  let bonus = 0;
  if (scratch) {
    s.score = Math.max(0, s.score - 5);
    s.streak = 0;
  } else if (potted > 0) {
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    if (potted >= 2) {
      bonus = potted * 5;
      s.score += bonus;
    }
  } else {
    s.streak = 0;
  }
  s.pottedThisShot = 0;
  s.scratchThisShot = false;
  if (scratch) respotCue(s);
  events.push({ type: 'settled', potted, scratch, streak: s.streak, bonus, score: s.score });
  if (objectBallsLeft(s) === 0) {
    const clearBonus = Math.max(0, 100 - s.shots * 3);
    s.score += clearBonus;
    s.status = 'won';
    events.push({ type: 'won', score: s.score, shots: s.shots, bonus: clearBonus });
  } else {
    s.status = 'aiming';
  }
}

export function dispatchPool(state: StatePool, command: PoolCommand): PoolStep {
  const events: PoolEvent[] = [];
  const next = cloneState(state);

  if (command.type === 'shoot') {
    if (next.status !== 'aiming') return { state: next, events };
    const len = Math.hypot(command.dirX, command.dirY);
    const power = Math.max(0, Math.min(1, command.power));
    if (len < 1e-6 || power <= 0.02) return { state: next, events };
    const speed = POOL_MIN_SPEED + power * (POOL_MAX_SPEED - POOL_MIN_SPEED);
    const cue = cueBall(next);
    cue.vx = (command.dirX / len) * speed;
    cue.vy = (command.dirY / len) * speed;
    next.shots += 1;
    next.pottedThisShot = 0;
    next.scratchThisShot = false;
    next.status = 'moving';
    events.push({ type: 'shoot', power, speed });
    return { state: next, events };
  }

  if (command.type === 'tick') {
    if (next.status !== 'moving') return { state: next, events };
    const total = Math.max(0, Math.min(120, command.ms));
    if (total <= 0) return { state: next, events };
    const steps = Math.max(1, Math.ceil(total / (1000 / 120)));
    const dt = total / 1000 / steps;
    for (let i = 0; i < steps; i++) {
      stepPhysics(next, dt, events);
      if (!anyoneMoving(next)) {
        settleShot(next, events);
        break;
      }
    }
    return { state: next, events };
  }

  return { state: next, events };
}

function wallRay(ox: number, oy: number, dx: number, dy: number): { t: number; nx: number; ny: number } {
  const r = POOL_R;
  let bestT = Infinity;
  let nx = 0;
  let ny = 0;
  if (dx < -1e-9) {
    const t = (r - ox) / dx;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      nx = 1;
      ny = 0;
    }
  } else if (dx > 1e-9) {
    const t = (POOL_W - r - ox) / dx;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      nx = -1;
      ny = 0;
    }
  }
  if (dy < -1e-9) {
    const t = (r - oy) / dy;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      nx = 0;
      ny = 1;
    }
  } else if (dy > 1e-9) {
    const t = (POOL_H - r - oy) / dy;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      nx = 0;
      ny = -1;
    }
  }
  return { t: bestT, nx, ny };
}

/**
 * Predicts the cue-ball aim path: the first object ball contact (ghost-ball centre + hit)
 * or a cushion bounce and (optionally) the reflected segment to the next cushion.
 */
export function aimPool(state: StatePool, dirX: number, dirY: number, bounces = 1): PoolAimPreview | null {
  if (state.status !== 'aiming') return null;
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-6) return null;
  const ux = dirX / len;
  const uy = dirY / len;
  const cue = cueBall(state);
  if (cue.pocketed) return null;
  const ox = cue.x;
  const oy = cue.y;

  let ballT = Infinity;
  let hitId: number | null = null;
  for (const b of state.balls) {
    if (b.id === 0 || b.pocketed) continue;
    const fx = ox - b.x;
    const fy = oy - b.y;
    const c = fx * fx + fy * fy - (POOL_R * 2) * (POOL_R * 2);
    const bb = fx * ux + fy * uy;
    const disc = bb * bb - c;
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    const t1 = -bb - sq;
    const t2 = -bb + sq;
    const t = t1 > 0.01 ? t1 : t2 > 0.01 ? t2 : Infinity;
    if (t < ballT) {
      ballT = t;
      hitId = b.id;
    }
  }

  const wall = wallRay(ox, oy, ux, uy);
  if (hitId !== null && ballT <= wall.t) {
    const ghost = { x: ox + ux * ballT, y: oy + uy * ballT };
    return { points: [{ x: ox, y: oy }, ghost], bounce: false, hitId, ghost };
  }

  const wx = ox + ux * wall.t;
  const wy = oy + uy * wall.t;
  const points: PoolVec[] = [{ x: ox, y: oy }, { x: wx, y: wy }];
  if (bounces > 0 && Number.isFinite(wall.t)) {
    const dot = ux * wall.nx + uy * wall.ny;
    const rx = ux - 2 * dot * wall.nx;
    const ry = uy - 2 * dot * wall.ny;
    const nextWall = wallRay(wx + rx * 0.5, wy + ry * 0.5, rx, ry);
    if (Number.isFinite(nextWall.t)) {
      points.push({ x: wx + rx * 0.5 + rx * nextWall.t, y: wy + ry * 0.5 + ry * nextWall.t });
    }
  }
  return { points, bounce: true, hitId: null, ghost: { x: wx, y: wy } };
}