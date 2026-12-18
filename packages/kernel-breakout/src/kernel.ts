import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  Ball,
  Brick,
  BreakoutLayout,
  BreakoutSpeed,
  CommandBreakout,
  ConfigBreakout,
  Drop,
  EventBreakout,
  PowerupKind,
  StateBreakout,
} from './types';

export const KERNEL_ID = 'breakout';
export const KERNEL_VERSION = '1.0.0';
export const WORLD_W = 360;
export const WORLD_H = 640;
export const PADDLE_Y = 602;
export const PADDLE_H = 12;
export const BASE_PADDLE_W = 78;
export const BALL_R = 6;
export const COLS = 10;
export const ROWS = 6;
export const LIVES = 3;
export const WIDE_MS = 10_000;
export const WIDE_FACTOR = 1.5;
export const DROP_CHANCE = 0.16;
export const DROP_SIZE = 24;
export const DROP_SPEED = 130;
export const MAX_BALLS = 4;
export const PADDLE_SPEED = 1300;
export const LAUNCH_MAX_ANGLE = (35 * Math.PI) / 180;
export const PADDLE_MAX_ANGLE = (60 * Math.PI) / 180;

const BRICK_WALL = 8;
// Bricks sit flush horizontally: a 3px seam is narrower than the ball yet wide
// enough for its circle to overlap two bricks, which traps it between columns.
// Renderers draw an inset face for the visual gap; physics treats a row as solid.
const BRICK_GAP_X = 0;
const BRICK_GAP_Y = 4;
const BRICK_H = 18;
const BRICK_TOP = 58;
const MAX_SUBSTEP_MS = 6;

export const BREAKOUT_LAYOUTS: readonly BreakoutLayout[] = ['classic', 'diamond', 'fortress'];
export const BREAKOUT_SPEEDS: readonly BreakoutSpeed[] = ['easy', 'normal', 'hard'];
export const BALL_SPEEDS: Readonly<Record<BreakoutSpeed, number>> = { easy: 260, normal: 310, hard: 360 };

export interface NormalizedBreakoutConfig {
  readonly layout: BreakoutLayout;
  readonly speed: BreakoutSpeed;
  readonly powerups: boolean;
}

export function normalizeConfigBreakout(config: ConfigBreakout = {}): NormalizedBreakoutConfig {
  const layout: BreakoutLayout = config.layout && (BREAKOUT_LAYOUTS as readonly string[]).includes(config.layout) ? config.layout : 'classic';
  const speed: BreakoutSpeed = config.speed && (BREAKOUT_SPEEDS as readonly string[]).includes(config.speed) ? config.speed : 'normal';
  const powerups = config.powerups !== false;
  return { layout, speed, powerups };
}

/** Fixed brick geometry for column/row. */
export function brickRect(col: number, row: number): { x: number; y: number; w: number; h: number } {
  const usable = WORLD_W - BRICK_WALL * 2;
  const w = (usable - BRICK_GAP_X * (COLS - 1)) / COLS;
  return {
    x: BRICK_WALL + col * (w + BRICK_GAP_X),
    y: BRICK_TOP + row * (BRICK_H + BRICK_GAP_Y),
    w,
    h: BRICK_H,
  };
}

function cellFor(layout: BreakoutLayout, col: number, row: number): number {
  if (layout === 'classic') return row < 2 ? 3 : row < 4 ? 2 : 1;
  if (layout === 'diamond') {
    const half = 5 - Math.abs(row - 2.5);
    if (Math.abs(col - 4.5) > half) return 0;
    return Math.max(1, 3 - Math.floor(Math.abs(col - 4.5) / 1.6));
  }
  // fortress
  const border = row === 0 || row === ROWS - 1 || col === 0 || col === COLS - 1;
  const core = row >= 2 && row <= 3 && col >= 3 && col <= 6;
  if (border) return 3;
  if (core) return 2;
  return 0;
}

/** Total bricks a layout deals (for HUD / tests). */
export function layoutBrickCount(layout: BreakoutLayout): number {
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (cellFor(layout, c, r) > 0) n++;
  return n;
}

export function effectivePaddleW(state: Pick<StateBreakout, 'basePaddleW' | 'paddleWideMs'>): number {
  return state.paddleWideMs > 0 ? state.basePaddleW * WIDE_FACTOR : state.basePaddleW;
}

function buildBricks(layout: BreakoutLayout, startId: number): { bricks: Brick[]; nextId: number } {
  const bricks: Brick[] = [];
  let id = startId;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const hp = cellFor(layout, c, r);
      if (hp <= 0) continue;
      const rect = brickRect(c, r);
      bricks.push({ id: id++, col: c, row: r, x: rect.x, y: rect.y, w: rect.w, h: rect.h, hp, hpMax: hp });
    }
  }
  return { bricks, nextId: id };
}

function attachedBall(id: number, paddleX: number): Ball {
  return { id, x: paddleX, y: PADDLE_Y - BALL_R, vx: 0, vy: 0, r: BALL_R, attached: true };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function invalid(state: StateBreakout, reason: Extract<EventBreakout, { type: 'invalid' }>['reason']): StepResult<StateBreakout, EventBreakout> {
  return { state, events: [{ type: 'invalid', reason }] };
}

export function createBreakoutState(seed: number, config: ConfigBreakout = {}): StateBreakout {
  const cfg = normalizeConfigBreakout(config);
  const rng = new Rng(seed >>> 0);
  const { bricks, nextId } = buildBricks(cfg.layout, 1);
  const paddleX = WORLD_W / 2;
  const ball = attachedBall(nextId, paddleX);
  return {
    layout: cfg.layout,
    speed: cfg.speed,
    powerups: cfg.powerups,
    status: 'ready',
    paddle: { x: paddleX, y: PADDLE_Y, w: BASE_PADDLE_W, h: PADDLE_H, targetX: paddleX },
    balls: [ball],
    bricks,
    drops: [],
    basePaddleW: BASE_PADDLE_W,
    paddleWideMs: 0,
    lives: LIVES,
    score: 0,
    bricksBroken: 0,
    elapsedMs: 0,
    ballSpeed: BALL_SPEEDS[cfg.speed],
    nextId: nextId + 1,
    rngState: rng.state,
  };
}

function movePaddle(state: StateBreakout, dtMs: number): StateBreakout {
  const target = clamp(state.paddle.targetX, state.paddle.w / 2, WORLD_W - state.paddle.w / 2);
  const maxStep = (PADDLE_SPEED * dtMs) / 1000;
  const dx = clamp(target - state.paddle.x, -maxStep, maxStep);
  if (dx === 0) return state;
  return { ...state, paddle: { ...state.paddle, x: state.paddle.x + dx } };
}

function launchBall(state: StateBreakout): StepResult<StateBreakout, EventBreakout> {
  const ball = state.balls.find((b) => b.attached);
  if (state.status !== 'ready' || !ball) return invalid(state, 'not-ready');
  const rng = new Rng(state.rngState);
  const rel = rng.next() * 2 - 1;
  const angle = rel * LAUNCH_MAX_ANGLE;
  const speed = state.ballSpeed;
  const launched: Ball = {
    ...ball,
    attached: false,
    x: state.paddle.x,
    y: PADDLE_Y - BALL_R,
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
  };
  return {
    state: {
      ...state,
      status: 'playing',
      balls: state.balls.map((b) => (b.id === ball.id ? launched : b)),
      rngState: rng.state,
    },
    events: [{ type: 'launch' }],
  };
}

interface StepAcc {
  state: StateBreakout;
  events: EventBreakout[];
}

function stepBalls(acc: StepAcc, dtMs: number): void {
  const dt = dtMs / 1000;
  let state = acc.state;
  const events = acc.events;

  // --- move existing drops & resolve catches ---
  if (state.drops.length > 0) {
    let wideApplied = false;
    let newBalls: Ball[] | null = null;
    let pid = state.nextId;
    let pWideMs = state.paddleWideMs;
    const nextDrops: Drop[] = [];
    for (const drop of state.drops) {
      const moved: Drop = { ...drop, y: drop.y + drop.vy * dt };
      const pad = state.paddle;
      const hit =
        moved.x + moved.w / 2 > pad.x - pad.w / 2 &&
        moved.x - moved.w / 2 < pad.x + pad.w / 2 &&
        moved.y + moved.h / 2 > pad.y &&
        moved.y - moved.h / 2 < pad.y + pad.h;
      if (hit) {
        if (drop.kind === 'wide') {
          pWideMs = WIDE_MS;
          wideApplied = true;
        } else {
          // multiball: duplicate from the first moving ball (or the attached one)
          const src = state.balls.find((b) => !b.attached) ?? state.balls[0];
          if (src) {
            const list: Ball[] = newBalls ? [...newBalls] : [...state.balls];
            const room = MAX_BALLS - list.length;
            const speed = Math.hypot(src.vx, src.vy) || state.ballSpeed;
            const baseAngle = Math.atan2(src.vy, src.vx);
            for (let k = 0; k < Math.min(2, Math.max(0, room)); k++) {
              const ang = baseAngle + (k === 0 ? -0.38 : 0.38);
              list.push({
                id: pid++,
                x: src.x,
                y: src.y,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                r: BALL_R,
                attached: false,
              });
            }
            newBalls = list;
          }
        }
        events.push({ type: 'drop', kind: drop.kind });
        continue;
      }
      if (moved.y - moved.h / 2 > WORLD_H) continue; // expired below the floor
      nextDrops.push(moved);
    }
    state = { ...state, drops: nextDrops };
    if (wideApplied || pWideMs !== state.paddleWideMs) {
      const w = pWideMs > 0 ? state.basePaddleW * WIDE_FACTOR : state.basePaddleW;
      state = { ...state, paddleWideMs: pWideMs, paddle: { ...state.paddle, w, x: clamp(state.paddle.x, w / 2, WORLD_W - w / 2) } };
    }
    if (newBalls) state = { ...state, balls: newBalls, nextId: pid };
  }

  // --- paddle wide timer ---
  if (state.paddleWideMs > 0) {
    const left = state.paddleWideMs - dtMs;
    if (left <= 0) {
      const w = state.basePaddleW;
      state = {
        ...state,
        paddleWideMs: 0,
        paddle: { ...state.paddle, w, x: clamp(state.paddle.x, w / 2, WORLD_W - w / 2) },
      };
    } else {
      state = { ...state, paddleWideMs: left };
    }
  }

  // --- move balls with collisions ---
  const rng = new Rng(state.rngState);
  let bricks: Brick[] = state.bricks.map((b) => b);
  let balls: Ball[] = state.balls.map((b) => b);
  const drops: Drop[] = [...state.drops];
  let nextId = state.nextId;
  let score = state.score;
  let broken = state.bricksBroken;
  let pad = state.paddle;

  for (let bi = 0; bi < balls.length; bi++) {
    const start = balls[bi] as Ball;
    if (start.attached) continue;
    let { x, y, vx, vy } = start;
    const r = start.r;
    x += vx * dt;
    y += vy * dt;

    // side walls
    if (x - r < 0) {
      x = r;
      vx = Math.abs(vx);
      events.push({ type: 'wall' });
    } else if (x + r > WORLD_W) {
      x = WORLD_W - r;
      vx = -Math.abs(vx);
      events.push({ type: 'wall' });
    }
    if (y - r < 0) {
      y = r;
      vy = Math.abs(vy);
      events.push({ type: 'wall' });
    }

    // paddle
    if (vy > 0) {
      const padLeft = pad.x - pad.w / 2;
      const padRight = pad.x + pad.w / 2;
      if (x + r > padLeft && x - r < padRight && y + r > pad.y && y - r < pad.y + pad.h) {
        const rel = clamp((x - pad.x) / (pad.w / 2), -1, 1);
        const speed = Math.hypot(vx, vy) || state.ballSpeed;
        const angle = rel * PADDLE_MAX_ANGLE;
        vx = Math.sin(angle) * speed;
        vy = -Math.cos(angle) * speed;
        y = pad.y - r;
        events.push({ type: 'paddle' });
      }
    }

    // bricks
    if (bricks.length > 0) {
      for (let k = 0; k < bricks.length; k++) {
        const b = bricks[k] as Brick;
        if (x + r <= b.x || x - r >= b.x + b.w || y + r <= b.y || y - r >= b.y + b.h) continue;
        // resolve on the axis with the smaller penetration
        const dx = x < b.x + b.w / 2 ? b.x - r - x : b.x + b.w + r - x;
        const dy = y < b.y + b.h / 2 ? b.y - r - y : b.y + b.h + r - y;
        if (Math.abs(dx) <= Math.abs(dy)) {
          x += dx;
          vx = -vx;
        } else {
          y += dy;
          vy = -vy;
        }
        const hp = b.hp - 1;
        const destroyed = hp <= 0;
        const gained = destroyed ? 10 * b.hpMax : 5;
        score += gained;
        events.push({ type: 'brick', brickId: b.id, destroyed, gained, score });
        if (destroyed) {
          broken += 1;
          bricks = bricks.filter((it) => it.id !== b.id);
          if (state.powerups && drops.length < 3 && rng.next() < DROP_CHANCE) {
            const kind: PowerupKind = rng.next() < 0.5 ? 'wide' : 'multi';
            drops.push({
              id: nextId++,
              kind,
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              w: DROP_SIZE,
              h: DROP_SIZE,
              vy: DROP_SPEED,
            });
          }
        } else {
          bricks[k] = { ...b, hp };
        }
        break;
      }
    }

    balls[bi] = { ...start, x, y, vx, vy };
  }

  // --- dropped balls (fell below the floor) ---
  const alive = balls.filter((b) => b.y - b.r <= WORLD_H);
  state = {
    ...state,
    balls: alive,
    bricks,
    drops,
    score,
    bricksBroken: broken,
    nextId,
    paddle: pad,
    rngState: rng.state,
  };

  if (bricks.length === 0 && (state.status === 'playing' || alive.length > 0)) {
    state = { ...state, status: 'won' };
    events.push({ type: 'win', score });
    acc.state = state;
    return;
  }

  if (alive.length === 0 && state.status === 'playing') {
    const lives = state.lives - 1;
    events.push({ type: 'lifeLost', lives });
    if (lives <= 0) {
      state = { ...state, lives: 0, status: 'lost' };
      events.push({ type: 'lose', score });
    } else {
      const w = state.basePaddleW;
      const paddleX = clamp(state.paddle.x, w / 2, WORLD_W - w / 2);
      state = {
        ...state,
        lives,
        status: 'ready',
        balls: [attachedBall(nextId++, paddleX)],
        drops: [],
        paddleWideMs: 0,
        paddle: { ...state.paddle, w, x: paddleX },
      };
    }
  }
  acc.state = state;
}

function tickPlaying(state: StateBreakout, dtMs: number): StepResult<StateBreakout, EventBreakout> {
  const acc: StepAcc = { state, events: [] };
  let remaining = dtMs;
  while (remaining > 1e-6 && acc.state.status === 'playing') {
    const step = Math.min(MAX_SUBSTEP_MS, remaining);
    remaining -= step;
    const moved = movePaddle(acc.state, step);
    acc.state = { ...moved, elapsedMs: moved.elapsedMs + step };
    stepBalls(acc, step);
  }
  return { state: acc.state, events: acc.events };
}

export const kernelBreakout: GameKernel<StateBreakout, CommandBreakout, EventBreakout, ConfigBreakout> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'real-time',

  createInitialState(seed: number, config?: ConfigBreakout): StateBreakout {
    return createBreakoutState(seed, config);
  },

  dispatch(state: StateBreakout, cmd: CommandBreakout): StepResult<StateBreakout, EventBreakout> {
    if (state.status === 'won' || state.status === 'lost') return invalid(state, 'finished');
    if (cmd.type === 'launch') return launchBall(state);
    if (cmd.type === 'movePaddle') {
      if (typeof cmd.x !== 'number' || !Number.isFinite(cmd.x)) return invalid(state, 'range');
      const w = state.paddle.w;
      const targetX = clamp(cmd.x, w / 2, WORLD_W - w / 2);
      return { state: { ...state, paddle: { ...state.paddle, targetX } }, events: [] };
    }
    return invalid(state, 'range');
  },

  tick(state: StateBreakout, dtMs: number): StepResult<StateBreakout, EventBreakout> {
    if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
    if (state.status === 'won' || state.status === 'lost') return { state, events: [] };
    const dt = Math.min(dtMs, 100);
    if (state.status === 'ready') {
      let moved = movePaddle(state, dt);
      const ball = moved.balls[0];
      if (ball && ball.attached) {
        moved = {
          ...moved,
          balls: [{ ...ball, x: moved.paddle.x, y: PADDLE_Y - BALL_R }, ...moved.balls.slice(1)],
        };
      }
      return { state: moved, events: [] };
    }
    return tickPlaying(state, dt);
  },

  isTerminal(state: StateBreakout): boolean {
    return state.status === 'won' || state.status === 'lost';
  },

  score(state: StateBreakout): number {
    return state.score;
  },

  checksum(state: StateBreakout): string {
    const f = (n: number): string => n.toFixed(2);
    const sig = [
      'brk',
      state.layout,
      state.speed,
      state.powerups ? 1 : 0,
      state.status,
      state.lives,
      state.score,
      state.bricksBroken,
      f(state.paddle.x),
      f(state.paddle.w),
      f(state.paddle.targetX),
      state.paddleWideMs.toFixed(0),
      state.balls.map((b) => `${b.id}:${f(b.x)}:${f(b.y)}:${f(b.vx)}:${f(b.vy)}:${b.attached ? 1 : 0}`).join(';'),
      state.bricks.map((b) => `${b.id}:${b.hp}`).join(','),
      state.drops.map((d) => `${d.id}:${d.kind}:${f(d.x)}:${f(d.y)}`).join(';'),
      state.nextId,
      state.rngState,
    ].join('|');
    return fnv1a(sig);
  },
};