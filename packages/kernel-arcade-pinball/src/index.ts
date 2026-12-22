/**
 * @games/kernel-arcade-pinball — 弹珠台内核
 *
 * 小球从顶部落下，撞击 fixed 圆形保险杠得分并弹开；左右挡板按住可把球弹回台面。
 * 连续撞击累积连击倍率（最高 ×5），球落到底部漏球口扣一颗球，球用完结算。
 * 纯函数状态机，使用 @games/physics 的固定刚体与圆碰撞；无随机。
 */
import {
  addBody,
  closestPointOnSegment,
  createWorld,
  stepWorld,
  type Bounds,
  type CircleBody,
} from '@games/physics';

export type PinballTableId = 'aurora' | 'candy';
export type PinballDifficulty = 'easy' | 'normal' | 'hard';

export interface ConfigArcadePinball {
  table: PinballTableId;
  difficulty: PinballDifficulty;
}

export interface PinballBumper {
  x: number;
  y: number;
  r: number;
  points: number;
}

export interface PinballTableSpec {
  id: PinballTableId;
  name: string;
  subtitle: string;
  bumpers: PinballBumper[];
}

export interface PinballDifficultySpec {
  name: string;
  balls: number;
  gravity: number;
  /** 挡板弹射的保证初速度（px/s） */
  flipKick: number;
}

export const PINBALL_BOUNDS: Bounds = { left: 16, top: 88, right: 344, bottom: 500 };
export const PINBALL_BALL_R = 9;
export const PINBALL_DRAIN_Y = 484;
export const PINBALL_FLIPPER_LENGTH = 64;
export const PINBALL_FLIPPER_REST_ANGLE = 0.5;
export const PINBALL_FLIPPER_ACTIVE_ANGLE = -0.34;
export const PINBALL_FLIPPER_PIVOTS = {
  left: { x: 112, y: 438 },
  right: { x: 248, y: 438 },
} as const;
export const PINBALL_BUMPER_COOLDOWN_MS = 160;
export const PINBALL_COMBO_WINDOW_MS = 1600;
export const PINBALL_MAX_COMBO = 5;
export const PINBALL_MAX_SPEED = 1350;
export const PINBALL_SUBSTEP_SEC = 0.004;
const PINBALL_MIN_IMPACT = 50;

export const PINBALL_TABLES: Record<PinballTableId, PinballTableSpec> = {
  aurora: {
    id: 'aurora',
    name: '极光台',
    subtitle: '中央高分弹柱，左右对称的星轨阵',
    bumpers: [
      { x: 180, y: 160, r: 24, points: 100 },
      { x: 96, y: 232, r: 20, points: 100 },
      { x: 264, y: 232, r: 20, points: 100 },
      { x: 180, y: 258, r: 16, points: 200 },
      { x: 130, y: 318, r: 18, points: 150 },
      { x: 230, y: 318, r: 18, points: 150 },
    ],
  },
  candy: {
    id: 'candy',
    name: '糖果台',
    subtitle: '大号夹心弹柱，连击窗口更值钱',
    bumpers: [
      { x: 180, y: 156, r: 20, points: 150 },
      { x: 90, y: 206, r: 18, points: 120 },
      { x: 270, y: 206, r: 18, points: 120 },
      { x: 180, y: 268, r: 28, points: 100 },
      { x: 118, y: 356, r: 18, points: 150 },
      { x: 242, y: 356, r: 18, points: 150 },
    ],
  },
};

export const PINBALL_TABLE_IDS: readonly PinballTableId[] = ['aurora', 'candy'];

export const PINBALL_DIFFICULTIES: Record<PinballDifficulty, PinballDifficultySpec> = {
  easy: { name: '轻松', balls: 5, gravity: 760, flipKick: 520 },
  normal: { name: '标准', balls: 4, gravity: 840, flipKick: 480 },
  hard: { name: '硬核', balls: 3, gravity: 940, flipKick: 440 },
};

export const PINBALL_DIFFICULTY_IDS: readonly PinballDifficulty[] = ['easy', 'normal', 'hard'];

export function normalizeConfigArcadePinball(raw?: { table?: unknown; difficulty?: unknown } | null): ConfigArcadePinball {
  const table: PinballTableId = raw?.table === 'candy' ? 'candy' : 'aurora';
  const difficulty: PinballDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  return { table, difficulty };
}

export function getPinballTable(id: PinballTableId): PinballTableSpec {
  return PINBALL_TABLES[id] ?? PINBALL_TABLES.aurora;
}

export function getPinballDifficulty(id: PinballDifficulty): PinballDifficultySpec {
  return PINBALL_DIFFICULTIES[id] ?? PINBALL_DIFFICULTIES.normal;
}

export interface StateArcadePinball {
  seed: number;
  config: ConfigArcadePinball;
  ball: { x: number; y: number; vx: number; vy: number };
  flippers: { left: boolean; right: boolean };
  ballsLeft: number;
  ballsTotal: number;
  score: number;
  combo: number;
  comboMs: number;
  maxCombo: number;
  bumperHits: number;
  kicks: number;
  bumperCooldowns: number[];
  ballIndex: number;
  timeMs: number;
  status: 'playing' | 'over';
}

export type ArcadePinballEvent =
  | { type: 'flip'; side: 'left' | 'right'; down: boolean }
  | { type: 'bumper'; index: number; base: number; points: number; combo: number; score: number; x: number; y: number }
  | { type: 'kick'; side: 'left' | 'right'; x: number; y: number }
  | { type: 'drain'; ballsLeft: number }
  | { type: 'over'; score: number; ballsUsed: number; maxCombo: number; bumperHits: number };

export interface ArcadePinballResult {
  state: StateArcadePinball;
  events: ArcadePinballEvent[];
}

export type ArcadePinballCommand =
  | { type: 'flip'; side: 'left' | 'right'; down: boolean }
  | { type: 'setFlippers'; left: boolean; right: boolean };

function spawnBall(ballIndex: number): { x: number; y: number; vx: number; vy: number } {
  return {
    x: 180,
    y: 110,
    vx: ballIndex % 2 === 0 ? 72 : -72,
    vy: 40,
  };
}

export function createStateArcadePinball(seed: number, rawConfig?: Partial<ConfigArcadePinball> | null): StateArcadePinball {
  const config = normalizeConfigArcadePinball(rawConfig);
  const diff = getPinballDifficulty(config.difficulty);
  const table = getPinballTable(config.table);
  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 1;
  return {
    seed: safeSeed,
    config,
    ball: spawnBall(0),
    flippers: { left: false, right: false },
    ballsLeft: diff.balls,
    ballsTotal: diff.balls,
    score: 0,
    combo: 0,
    comboMs: 0,
    maxCombo: 0,
    bumperHits: 0,
    kicks: 0,
    bumperCooldowns: table.bumpers.map(() => 0),
    ballIndex: 0,
    timeMs: 0,
    status: 'playing',
  };
}

export function dispatchArcadePinball(state: StateArcadePinball, command: ArcadePinballCommand): ArcadePinballResult {
  if (state.status !== 'playing' || !command || typeof command !== 'object') return { state, events: [] };
  if (command.type === 'setFlippers') {
    const left = command.left === true;
    const right = command.right === true;
    if (left === state.flippers.left && right === state.flippers.right) return { state, events: [] };
    const events: ArcadePinballEvent[] = [];
    if (left !== state.flippers.left) events.push({ type: 'flip', side: 'left', down: left });
    if (right !== state.flippers.right) events.push({ type: 'flip', side: 'right', down: right });
    return { state: { ...state, flippers: { left, right } }, events };
  }
  if (command.type === 'flip') {
    if (command.side !== 'left' && command.side !== 'right') return { state, events: [] };
    const down = command.down === true;
    const prev = state.flippers[command.side];
    if (prev === down) return { state, events: [] };
    return {
      state: { ...state, flippers: { ...state.flippers, [command.side]: down } },
      events: [{ type: 'flip', side: command.side, down }],
    };
  }
  return { state, events: [] };
}

interface FlipperSegment {
  side: 'left' | 'right';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function flipperSegments(flippers: { left: boolean; right: boolean }): [FlipperSegment, FlipperSegment] {
  const make = (side: 'left' | 'right', active: boolean): FlipperSegment => {
    const pivot = PINBALL_FLIPPER_PIVOTS[side];
    const angle = active ? PINBALL_FLIPPER_ACTIVE_ANGLE : PINBALL_FLIPPER_REST_ANGLE;
    const dir = side === 'left' ? 1 : -1;
    return {
      side,
      x1: pivot.x,
      y1: pivot.y,
      x2: pivot.x + dir * Math.cos(angle) * PINBALL_FLIPPER_LENGTH,
      y2: pivot.y + Math.sin(angle) * PINBALL_FLIPPER_LENGTH,
    };
  };
  return [make('left', flippers.left), make('right', flippers.right)];
}

function capSpeed(vx: number, vy: number, max: number): { vx: number; vy: number } {
  const speed = Math.hypot(vx, vy);
  if (speed <= max || speed < 1e-9) return { vx, vy };
  const k = max / speed;
  return { vx: vx * k, vy: vy * k };
}

function flipperSegment(side: 'left' | 'right', active: boolean): FlipperSegment {
  const pivot = PINBALL_FLIPPER_PIVOTS[side];
  const angle = active ? PINBALL_FLIPPER_ACTIVE_ANGLE : PINBALL_FLIPPER_REST_ANGLE;
  const dir = side === 'left' ? 1 : -1;
  return {
    side,
    x1: pivot.x,
    y1: pivot.y,
    x2: pivot.x + dir * Math.cos(angle) * PINBALL_FLIPPER_LENGTH,
    y2: pivot.y + Math.sin(angle) * PINBALL_FLIPPER_LENGTH,
  };
}

function contactOn(seg: FlipperSegment, x: number, y: number): { x: number; y: number; distance: number } {
  const c = closestPointOnSegment(x, y, seg.x1, seg.y1, seg.x2, seg.y2);
  return { x: c.x, y: c.y, distance: c.distance };
}

function resolveFlippers(
  ball: { x: number; y: number; vx: number; vy: number },
  flippers: { left: boolean; right: boolean },
  flipKick: number,
  events: ArcadePinballEvent[],
): void {
  for (const side of ['left', 'right'] as const) {
    const active = flippers[side];
    const rest = flipperSegment(side, false);
    const raised = flipperSegment(side, true);
    const current = active ? raised : rest;
    let seg = current;
    let hit = contactOn(current, ball.x, ball.y);
    if (active) {
      // The flipper sweeps upward through its rest pose; catch a ball resting there too.
      const low = contactOn(rest, ball.x, ball.y);
      if (low.distance < hit.distance) {
        hit = low;
        seg = rest;
      }
    }
    if (hit.distance >= PINBALL_BALL_R) continue;
    const dx = ball.x - hit.x;
    const dy = ball.y - hit.y;
    let nx: number;
    let ny: number;
    if (hit.distance > 1e-6) {
      nx = dx / hit.distance;
      ny = dy / hit.distance;
    } else {
      nx = 0;
      ny = -1;
    }
    const vn = ball.vx * nx + ball.vy * ny;
    const before = ball.vy;
    if (active) {
      // Upward normal of the flipper segment so the kick always sends the ball back into play.
      const sdx = seg.x2 - seg.x1;
      const sdy = seg.y2 - seg.y1;
      const slen = Math.hypot(sdx, sdy) || 1;
      let kx = (Math.sign(sdx) || 1) * (sdy / slen);
      let ky = -Math.abs(sdx / slen);
      if (ky > -0.2) {
        kx = 0;
        ky = -1;
      }
      ball.x = hit.x + kx * (PINBALL_BALL_R + 0.2);
      ball.y = hit.y + ky * (PINBALL_BALL_R + 0.2);
      if (vn < 0) {
        const e = 0.45;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
      }
      if (ball.vy > -flipKick) ball.vy = -flipKick;
      ball.vx += (side === 'left' ? 1 : -1) * 42;
      const capped = capSpeed(ball.vx, ball.vy, PINBALL_MAX_SPEED);
      ball.vx = capped.vx;
      ball.vy = capped.vy;
      if (vn < -20 || before > -flipKick * 0.6) {
        events.push({ type: 'kick', side, x: ball.x, y: ball.y });
      }
    } else {
      ball.x = hit.x + nx * (PINBALL_BALL_R + 0.2);
      ball.y = hit.y + ny * (PINBALL_BALL_R + 0.2);
      if (vn < 0) {
        const e = 0.32;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
        const capped = capSpeed(ball.vx, ball.vy, PINBALL_MAX_SPEED);
        ball.vx = capped.vx;
        ball.vy = capped.vy;
      }
    }
  }
}

export function tickArcadePinball(state: StateArcadePinball, dtMs: number): ArcadePinballResult {
  if (state.status !== 'playing' || !(dtMs > 0) || !Number.isFinite(dtMs)) return { state, events: [] };
  const events: ArcadePinballEvent[] = [];
  const diff = getPinballDifficulty(state.config.difficulty);
  const table = getPinballTable(state.config.table);
  const totalSec = Math.min(dtMs, 250) / 1000;

  let combo = state.combo;
  let comboMs = Math.max(0, state.comboMs - totalSec * 1000);
  if (comboMs <= 0) combo = 0;
  const cooldowns = state.bumperCooldowns.slice();
  let ball = { ...state.ball };
  let score = state.score;
  let bumperHits = state.bumperHits;
  let kicks = state.kicks;
  let maxCombo = state.maxCombo;
  let remaining = totalSec;

  for (let guard = 0; remaining > 1e-7 && guard < 80; guard++) {
    const sec = Math.min(PINBALL_SUBSTEP_SEC, remaining);
    remaining -= sec;
    const world = createWorld(PINBALL_BOUNDS, {
      gravity: diff.gravity,
      restitution: 0.5,
      wallRestitution: 0.68,
      damping: 0.06,
      iterations: 3,
    });
    addBody(world, {
      x: ball.x,
      y: ball.y,
      r: PINBALL_BALL_R,
      vx: ball.vx,
      vy: ball.vy,
      restitution: 0.9,
      tag: 'ball',
    });
    const bodyIds: number[] = [];
    for (let i = 0; i < table.bumpers.length; i++) {
      const b = table.bumpers[i] as PinballBumper;
      const body = addBody(world, { x: b.x, y: b.y, r: b.r, fixed: true, restitution: 0.98, tag: `b${i}` });
      bodyIds.push(body.id);
    }
    const res = stepWorld(world, sec);
    const ballBody = world.bodies[0] as CircleBody;
    ball = { x: ballBody.x, y: ballBody.y, vx: ballBody.vx, vy: ballBody.vy };

    for (const col of res.collisions) {
      if (col.impact < PINBALL_MIN_IMPACT) continue;
      let bumperIndex = -1;
      if (bodyIds.includes(col.a)) bumperIndex = bodyIds.indexOf(col.a);
      else if (bodyIds.includes(col.b)) bumperIndex = bodyIds.indexOf(col.b);
      if (bumperIndex < 0) continue;
      if ((cooldowns[bumperIndex] ?? 0) > 0) continue;
      const bumper = table.bumpers[bumperIndex] as PinballBumper;
      combo = Math.min(PINBALL_MAX_COMBO, combo + 1);
      comboMs = PINBALL_COMBO_WINDOW_MS;
      maxCombo = Math.max(maxCombo, combo);
      const points = bumper.points * combo;
      score += points;
      bumperHits += 1;
      cooldowns[bumperIndex] = PINBALL_BUMPER_COOLDOWN_MS;
      events.push({
        type: 'bumper',
        index: bumperIndex,
        base: bumper.points,
        points,
        combo,
        score,
        x: col.x,
        y: col.y,
      });
    }

    resolveFlippers(ball, state.flippers, diff.flipKick, events);
    kicks = 0;
    for (const ev of events) if (ev.type === 'kick') kicks += 1;

    // Safety clamp inside the field.
    const minX = PINBALL_BOUNDS.left + PINBALL_BALL_R;
    const maxX = PINBALL_BOUNDS.right - PINBALL_BALL_R;
    const minY = PINBALL_BOUNDS.top + PINBALL_BALL_R;
    const maxY = PINBALL_BOUNDS.bottom - PINBALL_BALL_R;
    if (ball.x < minX) {
      ball.x = minX;
      ball.vx = Math.abs(ball.vx) * 0.5;
    } else if (ball.x > maxX) {
      ball.x = maxX;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
    if (ball.y < minY) {
      ball.y = minY;
      ball.vy = Math.abs(ball.vy) * 0.5;
    } else if (ball.y > maxY) {
      ball.y = maxY;
    }
  }

  for (let i = 0; i < cooldowns.length; i++) {
    cooldowns[i] = Math.max(0, (cooldowns[i] ?? 0) - totalSec * 1000);
  }

  let next: StateArcadePinball = {
    ...state,
    ball,
    score,
    combo,
    comboMs: combo > 0 ? comboMs : 0,
    maxCombo,
    bumperHits,
    kicks: state.kicks + kicks,
    bumperCooldowns: cooldowns,
    timeMs: state.timeMs + totalSec * 1000,
  };

  // Drain: below the flippers. Each ball is one life; respawn until none remain.
  if (ball.y > PINBALL_DRAIN_Y) {
    const ballsLeft = next.ballsLeft - 1;
    events.push({ type: 'drain', ballsLeft });
    if (ballsLeft <= 0) {
      events.push({
        type: 'over',
        score: next.score,
        ballsUsed: next.ballsTotal,
        maxCombo: next.maxCombo,
        bumperHits: next.bumperHits,
      });
      return {
        state: {
          ...next,
          ballsLeft: 0,
          ballIndex: next.ballIndex + 1,
          combo: 0,
          comboMs: 0,
          flippers: { left: false, right: false },
          status: 'over',
        },
        events,
      };
    }
    const ballIndex = next.ballIndex + 1;
    next = {
      ...next,
      ballsLeft,
      ballIndex,
      ball: spawnBall(ballIndex),
      combo: 0,
      comboMs: 0,
      flippers: { left: false, right: false },
    };
  }

  return { state: next, events };
}