import {
  createProjectile,
  predictTrajectory,
  segmentCircleHit,
  segmentRectHit,
  stepProjectile,
} from '@games/physics';
import { clamp, normalizeVec } from '@games/kit';
import type {
  ActionSlingshot,
  ConfigSlingshot,
  EventSlingshot,
  PreviewPoint,
  ResolvedConfigSlingshot,
  ResultSlingshot,
  SlingBlock,
  SlingshotAmmo,
  SlingshotLayout,
  StateSlingshot,
} from './types';

export const WORLD_W = 360;
export const WORLD_H = 640;
export const GROUND_Y = 600;
export const GRAVITY = 1500;
export const ANCHOR = { x: 66, y: 522 } as const;
export const BALL_R = 10;
export const MAX_PULL = 112;
export const POWER = 10.5;
export const BOOM_RADIUS = 46;

const AMMO_OPTIONS: readonly SlingshotAmmo[] = [3, 5, 7];
const LAYOUT_OPTIONS: readonly SlingshotLayout[] = ['tower', 'bridge', 'fort'];

function block(id: string, x: number, y: number, w: number, h: number, hp: number, kind: SlingBlock['kind']): SlingBlock {
  return { id, x, y, w, h, hp, maxHp: hp, kind };
}

function layoutBlocks(layout: SlingshotLayout): SlingBlock[] {
  if (layout === 'tower') {
    return [
      block('t1', 236, 520, 44, 76, 1, 'wood'),
      block('t2', 288, 520, 44, 76, 1, 'wood'),
      block('t3', 252, 448, 64, 44, 2, 'stone'),
      block('t4', 264, 412, 40, 36, 1, 'gold'),
    ];
  }
  if (layout === 'bridge') {
    return [
      block('b1', 214, 520, 34, 76, 1, 'stone'),
      block('b2', 314, 520, 34, 76, 1, 'stone'),
      block('b3', 214, 486, 134, 30, 2, 'wood'),
      block('b4', 242, 444, 32, 42, 1, 'gold'),
      block('b5', 304, 444, 32, 42, 1, 'wood'),
    ];
  }
  return [
    block('f1', 206, 520, 36, 76, 2, 'stone'),
    block('f2', 250, 520, 36, 76, 1, 'wood'),
    block('f3', 294, 520, 36, 76, 2, 'stone'),
    block('f4', 206, 480, 124, 36, 2, 'stone'),
    block('f5', 226, 438, 38, 42, 1, 'wood'),
    block('f6', 280, 438, 38, 42, 1, 'gold'),
  ];
}

export function normalizeConfigSlingshot(config?: ConfigSlingshot): ResolvedConfigSlingshot {
  const layout: SlingshotLayout = config?.layout && LAYOUT_OPTIONS.includes(config.layout) ? config.layout : 'tower';
  const ammo: SlingshotAmmo = config?.ammo && AMMO_OPTIONS.includes(config.ammo) ? config.ammo : 5;
  return { layout, ammo };
}

export function createInitialState(seed: number, config?: ConfigSlingshot): StateSlingshot {
  const { layout, ammo } = normalizeConfigSlingshot(config);
  return {
    layout,
    ammo,
    status: 'aiming',
    blocks: layoutBlocks(layout).map((b) => ({ ...b })),
    shotsLeft: ammo,
    shotsUsed: 0,
    score: 0,
    aim: { pullX: 0, pullY: 0 },
    projectile: null,
    explosions: 0,
    seed,
  };
}

/** Converts a pull vector (anchor → pointer) into launch velocity; power is clamped. */
export function pullToVelocity(pullX: number, pullY: number): { vx: number; vy: number; length: number } {
  const len = Math.hypot(pullX, pullY);
  if (len < 8) return { vx: 0, vy: 0, length: len };
  const clamped = Math.min(len, MAX_PULL);
  const dir = normalizeVec(-pullX, -pullY);
  return { vx: dir.x * clamped * POWER, vy: dir.y * clamped * POWER, length: len };
}

export function aimIsValid(pullX: number, pullY: number): boolean {
  return Math.hypot(pullX, pullY) >= 8;
}

export function previewTrajectory(state: StateSlingshot, steps = 34): PreviewPoint[] {
  if (state.status !== 'aiming') return [];
  const { vx, vy, length } = pullToVelocity(state.aim.pullX, state.aim.pullY);
  if (length < 8 || vx <= 0) return [];
  return [
    { x: ANCHOR.x, y: ANCHOR.y, t: 0 },
    ...predictTrajectory(
      { x: ANCHOR.x, y: ANCHOR.y, vx, vy, r: BALL_R, gravity: GRAVITY },
      {
        steps,
        dt: 0.045,
        bounds: { left: 0, top: 0, right: WORLD_W, bottom: GROUND_Y + BALL_R + 20 },
      },
    ).slice(1),
  ];
}

function explode(state: StateSlingshot, x: number, y: number, skipId: string | null, events: EventSlingshot[]): number {
  const destroyed: string[] = [];
  let gained = 0;
  const blocks: SlingBlock[] = [];
  for (const b of state.blocks) {
    if (b.id === skipId) continue;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const hit = segmentCircleHit(x, y, x, y, { x: cx, y: cy, r: Math.hypot(b.w, b.h) / 2 + BOOM_RADIUS * 0.55 });
    const dist = Math.hypot(cx - x, cy - y);
    if (hit.hit && dist <= BOOM_RADIUS + Math.max(b.w, b.h) * 0.35) {
      const hp = b.hp - 1;
      if (hp <= 0) {
        destroyed.push(b.id);
        gained += b.kind === 'gold' ? 250 : b.kind === 'stone' ? 180 : 120;
      } else {
        blocks.push({ ...b, hp });
      }
    } else {
      blocks.push({ ...b });
    }
  }
  if (destroyed.length > 0) {
    state.blocks = blocks;
    state.score += gained;
    state.explosions++;
    events.push({ type: 'boom', x, y, destroyed });
  }
  return gained;
}

export function dispatch(state: StateSlingshot, action: ActionSlingshot): ResultSlingshot {
  const events: EventSlingshot[] = [];
  if (action.type === 'reset') {
    return { state: createInitialState(state.seed, { layout: state.layout, ammo: state.ammo }), events };
  }
  if (action.type === 'aim') {
    if (state.status !== 'aiming') return { state, events: [{ type: 'invalid' }] };
    const pullX = clamp(action.pullX, -MAX_PULL, MAX_PULL);
    const pullY = clamp(action.pullY, -MAX_PULL, MAX_PULL);
    return { state: { ...state, aim: { pullX, pullY } }, events };
  }
  if (action.type === 'cancelAim') {
    if (state.status !== 'aiming') return { state, events: [{ type: 'invalid' }] };
    return { state: { ...state, aim: { pullX: 0, pullY: 0 } }, events };
  }
  if (action.type === 'launch') {
    if (state.status !== 'aiming' || state.shotsLeft <= 0) return { state, events: [{ type: 'invalid' }] };
    const { vx, vy, length } = pullToVelocity(action.pullX, action.pullY);
    if (length < 8 || vx <= 0) return { state, events: [{ type: 'invalid' }] };
    const projectile = createProjectile({ x: ANCHOR.x, y: ANCHOR.y, vx, vy, r: BALL_R, gravity: GRAVITY });
    events.push({ type: 'launch', vx, vy });
    return {
      state: {
        ...state,
        status: 'flying',
        shotsLeft: state.shotsLeft - 1,
        shotsUsed: state.shotsUsed + 1,
        projectile,
        aim: { pullX: 0, pullY: 0 },
      },
      events,
    };
  }

  // tick
  if (state.status !== 'flying' || !state.projectile) return { state, events };
  const dtSec = Math.max(0, Math.min(action.dtMs / 1000, 0.05));
  const p = { ...state.projectile };
  const prevX = p.x;
  const prevY = p.y;
  stepProjectile(p, dtSec);

  const next: StateSlingshot = { ...state, projectile: p };

  // ceiling bounce
  if (p.y - p.r < 0 && p.vy < 0) {
    p.y = p.r;
    p.vy = -p.vy * 0.5;
    events.push({ type: 'bounce', side: 'top' });
  }

  // blocks: first hit along the movement segment
  let hitBlock: SlingBlock | null = null;
  for (const b of state.blocks) {
    const hit = segmentRectHit(prevX, prevY, p.x, p.y, b);
    if (hit.hit) {
      if (!hitBlock || hit.t < segmentRectHit(prevX, prevY, p.x, p.y, hitBlock).t) hitBlock = b;
    }
  }

  if (hitBlock) {
    const hx = p.x;
    const hy = p.y;
    const hp = hitBlock.hp - 1;
    let scoreGain = 0;
    next.blocks = state.blocks.slice();
    if (hp <= 0) {
      scoreGain = hitBlock.kind === 'gold' ? 250 : hitBlock.kind === 'stone' ? 180 : 120;
      next.blocks = next.blocks.filter((b) => b.id !== hitBlock!.id);
      events.push({ type: 'hit', blockId: hitBlock.id, x: hx, y: hy, destroyed: true, score: scoreGain });
      next.score = state.score + scoreGain;
    } else {
      next.blocks = next.blocks.map((b) => (b.id === hitBlock!.id ? { ...b, hp } : b));
      events.push({ type: 'hit', blockId: hitBlock.id, x: hx, y: hy, destroyed: false, score: 0 });
    }
    next.explosions = state.explosions;
    next.projectile = { ...p, vx: 0, vy: 0 };
    next.status = 'aiming';
    const boomGain = explode(next, hx, hy, null, events);
    if (boomGain > 0) next.score += boomGain;
    next.projectile = null;
    if (next.blocks.length === 0) {
      next.score += next.shotsLeft * 150;
      next.status = 'won';
      events.push({ type: 'win', score: next.score });
    } else if (next.shotsLeft <= 0) {
      next.status = 'lost';
      events.push({ type: 'lose', score: next.score });
    }
    return { state: next, events };
  }

  // ground / right wall / left exit
  if (p.y + p.r >= GROUND_Y) {
    const hx = p.x;
    const hy = GROUND_Y;
    next.projectile = null;
    next.status = 'aiming';
    next.explosions = state.explosions;
    next.blocks = state.blocks.slice();
    events.push({ type: 'land', x: hx, y: hy });
    explode(next, hx, hy, null, events);
    if (next.blocks.length === 0) {
      next.score += next.shotsLeft * 150;
      next.status = 'won';
      events.push({ type: 'win', score: next.score });
    } else if (next.shotsLeft <= 0) {
      next.status = 'lost';
      events.push({ type: 'lose', score: next.score });
    }
    return { state: next, events };
  }
  if (p.x + p.r >= WORLD_W) {
    p.x = WORLD_W - p.r;
    p.vx = -p.vx * 0.55;
    events.push({ type: 'bounce', side: 'right' });
  }
  if (p.x + p.r < -20 || p.y > WORLD_H + 40) {
    next.projectile = null;
    next.status = 'aiming';
    if (next.shotsLeft <= 0) {
      next.status = 'lost';
      events.push({ type: 'lose', score: next.score });
    }
    return { state: next, events };
  }

  return { state: next, events };
}

/** Cheap helper used by tests and tutorial overlays to estimate arc apex. */
export function arcApex(points: readonly PreviewPoint[]): { x: number; y: number } | null {
  if (points.length === 0) return null;
  let best = points[0] as PreviewPoint;
  for (const pt of points) if (pt.y < best.y) best = pt;
  return { x: best.x, y: best.y };
}