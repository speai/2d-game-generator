import { createProjectile, segmentCircleHit, stepProjectile, type Projectile } from '@games/physics';

export type HoopDistance = 'near' | 'mid' | 'far';
export type HoopMode = 'timed' | 'streak';

export const HOOP_W = 360;
export const HOOP_H = 520;
export const HOOP_BALL_R = 12;
export const HOOP_FLOOR_Y = 462;
export const HOOP_START_X = 62;
export const HOOP_START_Y = 430;
export const HOOP_GRAVITY = 900;
export const HOOP_RIM_HALF = 24;
export const HOOP_TIME_MS = 60000;

export interface ConfigHoop {
  distance: HoopDistance;
  mode: HoopMode;
}

export interface HoopSpec {
  x: number;
  y: number;
  rimHalf: number;
  boardX: number;
  boardTop: number;
  boardBottom: number;
  points: number;
}

export interface HoopBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface StateHoop {
  config: ConfigHoop;
  hoop: HoopSpec;
  ball: HoopBall;
  score: number;
  attempts: number;
  made: number;
  streak: number;
  bestStreak: number;
  timeLeftMs: number;
  status: 'playing' | 'over';
  shotActive: boolean;
  resolved: boolean;
  resetMs: number;
}

export type HoopEvent =
  | { type: 'shoot' }
  | { type: 'made'; points: number; x: number; y: number; streak: number; perfect: boolean }
  | { type: 'miss'; x: number }
  | { type: 'reset' }
  | { type: 'over'; reason: 'time' | 'miss'; score: number; made: number; attempts: number; bestStreak: number };

export type HoopCommand = { type: 'shoot'; vx: number; vy: number };

export interface HoopStep {
  state: StateHoop;
  events: HoopEvent[];
}

const DIST: Record<HoopDistance, { x: number; y: number; points: number }> = {
  near: { x: 240, y: 222, points: 2 },
  mid: { x: 274, y: 202, points: 2 },
  far: { x: 304, y: 182, points: 3 },
};

export function normalizeConfigHoop(raw?: { distance?: unknown; mode?: unknown } | null): ConfigHoop {
  const distance: HoopDistance =
    raw?.distance === 'near' || raw?.distance === 'mid' || raw?.distance === 'far' ? raw.distance : 'mid';
  const mode: HoopMode = raw?.mode === 'timed' || raw?.mode === 'streak' ? raw.mode : 'timed';
  return { distance, mode };
}

export function hoopSpec(config: ConfigHoop): HoopSpec {
  const d = DIST[config.distance];
  return {
    x: d.x,
    y: d.y,
    rimHalf: HOOP_RIM_HALF,
    boardX: d.x + HOOP_RIM_HALF,
    boardTop: d.y - 86,
    boardBottom: d.y + 16,
    points: d.points,
  };
}

export function createStateHoop(_seed: number, rawConfig?: { distance?: unknown; mode?: unknown } | null): StateHoop {
  const config = normalizeConfigHoop(rawConfig);
  return {
    config,
    hoop: hoopSpec(config),
    ball: { x: HOOP_START_X, y: HOOP_START_Y, vx: 0, vy: 0, r: HOOP_BALL_R },
    score: 0,
    attempts: 0,
    made: 0,
    streak: 0,
    bestStreak: 0,
    timeLeftMs: config.mode === 'timed' ? HOOP_TIME_MS : 0,
    status: 'playing',
    shotActive: false,
    resolved: false,
    resetMs: 0,
  };
}

/** Converts a drag vector into a clamped launch velocity. */
export function aimHoopVelocity(ballX: number, ballY: number, aimX: number, aimY: number): { vx: number; vy: number } {
  let vx = (aimX - ballX) * 2.6;
  let vy = (aimY - ballY) * 2.6;
  const speed = Math.hypot(vx, vy);
  const cap = 940;
  if (speed > cap) {
    vx = (vx / speed) * cap;
    vy = (vy / speed) * cap;
  }
  return { vx, vy };
}

function resetBall(s: StateHoop): void {
  s.ball = { x: HOOP_START_X, y: HOOP_START_Y, vx: 0, vy: 0, r: HOOP_BALL_R };
  s.shotActive = false;
  s.resolved = false;
  s.resetMs = 0;
}

function bounceOffSegment(p: HoopBall, sx1: number, sy1: number, sx2: number, sy2: number, restitution: number): boolean {
  const hit = segmentCircleHit(sx1, sy1, sx2, sy2, { x: p.x, y: p.y, r: p.r });
  if (!hit.hit) return false;
  let nx = p.x - hit.x;
  let ny = p.y - hit.y;
  const nl = Math.hypot(nx, ny);
  if (nl < 1e-5) {
    nx = -1;
    ny = 0;
  } else {
    nx /= nl;
    ny /= nl;
  }
  const push = p.r - hit.distance + 0.35;
  p.x += nx * push;
  p.y += ny * push;
  const vn = p.vx * nx + p.vy * ny;
  if (vn < 0) {
    p.vx -= (1 + restitution) * vn * nx;
    p.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

export function dispatchHoop(state: StateHoop, command: HoopCommand): HoopStep {
  if (state.status !== 'playing' || command.type !== 'shoot' || state.shotActive || state.resetMs > 0) {
    return { state, events: [] };
  }
  let vx = Number.isFinite(command.vx) ? command.vx : 0;
  let vy = Number.isFinite(command.vy) ? command.vy : 0;
  const speed = Math.hypot(vx, vy);
  if (speed < 80) return { state, events: [] };
  const cap = 940;
  if (speed > cap) {
    vx = (vx / speed) * cap;
    vy = (vy / speed) * cap;
  }
  const ball: HoopBall = {
    x: HOOP_START_X,
    y: HOOP_START_Y,
    vx,
    vy,
    r: HOOP_BALL_R,
  };
  const next: StateHoop = {
    ...state,
    ball,
    shotActive: true,
    resolved: false,
    attempts: state.attempts + 1,
  };
  return { state: next, events: [{ type: 'shoot' }] };
}

export function tickHoop(state: StateHoop, dtMs: number): HoopStep {
  if (state.status !== 'playing' || !(dtMs > 0)) return { state, events: [] };
  const events: HoopEvent[] = [];
  const s: StateHoop = { ...state, ball: { ...state.ball }, config: { ...state.config }, hoop: { ...state.hoop } };
  let remaining = Math.min(dtMs, 200);
  let guard = 0;
  while (remaining > 0 && s.status === 'playing' && guard < 60) {
    guard += 1;
    const stepMs = Math.min(4, remaining);
    remaining -= stepMs;

    if (s.config.mode === 'timed') {
      s.timeLeftMs = Math.max(0, s.timeLeftMs - stepMs);
      if (s.timeLeftMs <= 0) {
        s.status = 'over';
        events.push({
          type: 'over',
          reason: 'time',
          score: s.score,
          made: s.made,
          attempts: s.attempts,
          bestStreak: s.bestStreak,
        });
        break;
      }
    }

    if (s.resetMs > 0) {
      s.resetMs -= stepMs;
      if (s.resetMs <= 0) {
        resetBall(s);
        events.push({ type: 'reset' });
      }
    }

    if (!s.shotActive) continue;

    const prevY = s.ball.y;
    const proj: Projectile = createProjectile({
      x: s.ball.x,
      y: s.ball.y,
      vx: s.ball.vx,
      vy: s.ball.vy,
      r: s.ball.r,
      gravity: HOOP_GRAVITY,
    });
    stepProjectile(proj, stepMs / 1000);
    const p: HoopBall = { x: proj.x, y: proj.y, vx: proj.vx, vy: proj.vy, r: HOOP_BALL_R };

    // Court walls / ceiling.
    if (p.x - p.r < 0) {
      p.x = p.r;
      p.vx = Math.abs(p.vx) * 0.72;
    } else if (p.x + p.r > HOOP_W) {
      p.x = HOOP_W - p.r;
      p.vx = -Math.abs(p.vx) * 0.72;
    }
    if (p.y - p.r < 0) {
      p.y = p.r;
      p.vy = Math.abs(p.vy) * 0.5;
    }

    // Score when the ball center drops through the rim plane between the lips.
    if (
      !s.resolved &&
      prevY <= s.hoop.y &&
      p.y > s.hoop.y &&
      p.vy > 0 &&
      Math.abs(p.x - s.hoop.x) <= s.hoop.rimHalf - 4
    ) {
      const perfect = Math.abs(p.x - s.hoop.x) <= 5;
      const points = s.hoop.points + (perfect ? 1 : 0);
      s.score += points;
      s.made += 1;
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.resolved = true;
      s.resetMs = 560;
      events.push({ type: 'made', points, x: p.x, y: p.y, streak: s.streak, perfect });
    }

    // Rim lip (left) and backboard collisions.
    bounceOffSegment(p, s.hoop.x - s.hoop.rimHalf - 12, s.hoop.y, s.hoop.x - s.hoop.rimHalf, s.hoop.y, 0.55);
    bounceOffSegment(p, s.hoop.boardX, s.hoop.boardTop, s.hoop.boardX, s.hoop.boardBottom, 0.6);

    const floorY = HOOP_FLOOR_Y - p.r;
    if (p.y >= floorY) {
      p.y = floorY;
      p.vy = -Math.abs(p.vy) * 0.4;
      p.vx *= 0.72;
      if (!s.resolved) {
        s.resolved = true;
        s.streak = 0;
        events.push({ type: 'miss', x: p.x });
        if (s.config.mode === 'streak') {
          s.status = 'over';
          events.push({
            type: 'over',
            reason: 'miss',
            score: s.score,
            made: s.made,
            attempts: s.attempts,
            bestStreak: s.bestStreak,
          });
          break;
        }
        s.resetMs = 520;
      }
    }

    s.ball = p;
  }
  return { state: s, events };
}