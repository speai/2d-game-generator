/**
 * @games/kernel-physics-draw — 画线引路内核（0.32.0）
 *
 * 三个关卡包（涂鸦本 / 蓝图馆 / 霓虹港）× 两档墨量（标准 / 省墨），每包三关。
 * 玩家在球落下前用一笔画出一条折线斜坡，随后放球：小球在重力作用下落在
 * 墨线上滚落，最终落进底部同色星杯即过关；碰到尖刺或超时扣一颗心。
 * 物理使用 @games/physics 的静态多段线（addPolyline / trimPolyline）与圆刚体，
 * 每次 tick 从纯状态重建世界，确定、可回放、可单测。
 */
import {
  addBody,
  addPolyline,
  addSegment,
  createWorld,
  polylineLength,
  simplifyPolyline,
  stepWorld,
  trimPolyline,
  type Bounds,
  type PolylinePoint,
} from '@games/physics';

export type DrawPack = 'doodle' | 'blueprint' | 'neon';
export type DrawInkMode = 'normal' | 'tight';
export type DrawPhase = 'drawing' | 'running' | 'level-clear' | 'failed' | 'done';

export interface ConfigPhysicsDraw {
  pack: DrawPack;
  ink: DrawInkMode;
}

export interface DrawWallDef {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r?: number;
  /** 视觉/碰撞分类：peg 为装饰/静态障碍，platform 为平台。 */
  kind?: 'peg' | 'platform';
}

export interface DrawHazardDef {
  x: number;
  y: number;
  r: number;
}

export interface DrawLevelDef {
  id: string;
  name: string;
  subtitle: string;
  hint: string;
  start: { x: number; y: number; vx: number; vy: number };
  goal: { x1: number; x2: number; y: number };
  walls: DrawWallDef[];
  hazards: DrawHazardDef[];
  /** 参考解法（一条折线，长度不超过 par），用于提示与可解性测试。 */
  solution: PolylinePoint[];
  par: number;
  budgetNormal: number;
  budgetTight: number;
}

export interface DrawPackSpec {
  id: DrawPack;
  name: string;
  subtitle: string;
  seed: number;
}

export interface StatePhysicsDraw {
  seed: number;
  pack: DrawPack;
  ink: DrawInkMode;
  levelIndex: number;
  levelCount: number;
  phase: DrawPhase;
  endedReason: string;
  hearts: number;
  maxHearts: number;
  score: number;
  totalStars: number;
  levelStars: number;
  stroke: PolylinePoint[];
  inkUsed: number;
  inkBudget: number;
  par: number;
  levelTimeMs: number;
  ball: { x: number; y: number; vx: number; vy: number };
  lastEvent: string;
  lastReason: string;
}

export type DrawCommand =
  | { type: 'draw'; points: readonly PolylinePoint[] }
  | { type: 'erase' }
  | { type: 'launch' }
  | { type: 'tick'; ms: number }
  | { type: 'retry' }
  | { type: 'next' };

export type DrawEvent =
  | { type: 'draw'; length: number; points: number }
  | { type: 'erase' }
  | { type: 'launch' }
  | { type: 'clear'; level: number; stars: number; used: number; par: number; score: number }
  | { type: 'fail'; reason: 'hazard' | 'timeout'; hearts: number }
  | { type: 'retry' }
  | { type: 'next'; level: number }
  | { type: 'done'; cleared: boolean; score: number; stars: number }
  | { type: 'invalid'; reason: string };

export interface DrawResult {
  state: StatePhysicsDraw;
  events: DrawEvent[];
}

export interface DrawSummary {
  score: number;
  stars: number;
  hearts: number;
  levelsCleared: number;
  totalLevels: number;
  cleared: boolean;
}

export const DRAW_W = 360;
export const DRAW_H = 520;
export const DRAW_BOUNDS: Bounds = { left: 8, top: 8, right: 352, bottom: 512 };
export const DRAW_INK_BOUNDS: Bounds = { left: 14, top: 14, right: 346, bottom: 500 };
export const DRAW_BALL_R = 10;
export const DRAW_INK_R = 3.5;
export const DRAW_MAX_HEARTS = 3;
export const DRAW_LEVEL_TIME_MS = 10000;
export const DRAW_MIN_STROKE = 12;

export const DRAW_PACKS: Record<DrawPack, DrawPackSpec> = {
  doodle: { id: 'doodle', name: '涂鸦本', subtitle: '铅笔与方格纸 · 从一条斜坡开始', seed: 4101 },
  blueprint: { id: 'blueprint', name: '蓝图馆', subtitle: '圆规与标尺 · 绕过挡墙和尖刺', seed: 4211 },
  neon: { id: 'neon', name: '霓虹港', subtitle: '夜光笔与回流灯 · 更窄的落点', seed: 4327 },
};

const PACK_IDS: readonly DrawPack[] = ['doodle', 'blueprint', 'neon'];

export function normalizeConfigPhysicsDraw(raw?: { pack?: unknown; ink?: unknown } | null): ConfigPhysicsDraw {
  const pack = typeof raw?.pack === 'string' && (PACK_IDS as readonly string[]).includes(raw.pack) ? (raw.pack as DrawPack) : 'doodle';
  const ink: DrawInkMode = raw?.ink === 'tight' ? 'tight' : 'normal';
  return { pack, ink };
}

export function physicsDrawSignature(state: Pick<StatePhysicsDraw, 'pack' | 'ink'>): string {
  return `${state.pack}:${state.ink}`;
}

function level(def: Omit<DrawLevelDef, 'par' | 'budgetNormal' | 'budgetTight'>): DrawLevelDef {
  const len = polylineLength(def.solution);
  const par = Math.ceil(len) + 6;
  return { ...def, par, budgetNormal: par + 42, budgetTight: par + 16 };
}

const LEVEL_POOL: Record<DrawPack, DrawLevelDef[]> = {
  doodle: [
    level({
      id: 'doodle-1',
      name: '第一笔斜坡',
      subtitle: '从左上滑到右下星杯',
      hint: '从左侧高处画一条向右下的斜线，让小球顺着墨线滚进星杯。',
      start: { x: 90, y: 76, vx: 0, vy: 0 },
      goal: { x1: 238, x2: 326, y: 446 },
      walls: [],
      hazards: [],
      solution: [
        { x: 24, y: 334 },
        { x: 205, y: 384 },
      ],
    }),
    level({
      id: 'doodle-2',
      name: '向左拐个弯',
      subtitle: '小球从右边出发，星杯在左边',
      hint: '从右上向左下画一条斜线，把球引到左侧星杯，别让它掉进中间尖刺。',
      start: { x: 270, y: 76, vx: 0, vy: 0 },
      goal: { x1: 36, x2: 124, y: 446 },
      walls: [],
      hazards: [{ x: 190, y: 488, r: 36 }],
      solution: [
        { x: 336, y: 300 },
        { x: 182, y: 372 },
      ],
    }),
    level({
      id: 'doodle-3',
      name: '两段折线',
      subtitle: '一段不够，就在指尖拐个弯',
      hint: '画一条三段折线：先缓、再缓、最后一小段变陡，把球送进右侧星杯。',
      start: { x: 80, y: 76, vx: 0, vy: 0 },
      goal: { x1: 250, x2: 334, y: 452 },
      walls: [{ x1: 150, y1: 196, x2: 214, y2: 196, r: 4, kind: 'platform' }],
      hazards: [{ x: 90, y: 490, r: 34 }],
      solution: [
        { x: 32, y: 250 },
        { x: 110, y: 300 },
        { x: 170, y: 326 },
      ],
    }),
  ],
  blueprint: [
    level({
      id: 'blueprint-1',
      name: '跨过标尺',
      subtitle: '斜线要压过左侧平台',
      hint: '从左边平台上方起笔，向右下画一条长斜线，让球越过下面的尖刺区。',
      start: { x: 172, y: 72, vx: 0, vy: 0 },
      goal: { x1: 250, x2: 330, y: 446 },
      walls: [{ x1: 28, y1: 396, x2: 116, y2: 396, r: 4, kind: 'platform' }],
      hazards: [{ x: 72, y: 482, r: 32 }],
      solution: [
        { x: 120, y: 300 },
        { x: 205, y: 350 },
      ],
    }),
    level({
      id: 'blueprint-2',
      name: '越过挡墙',
      subtitle: '挡墙从下方立起，墨线要从上方跨过',
      hint: '从左上向右下画一条略缓的斜线，让墨线保持在挡墙顶端之上。',
      start: { x: 60, y: 70, vx: 0, vy: 0 },
      goal: { x1: 250, x2: 334, y: 446 },
      walls: [{ x1: 150, y1: 320, x2: 150, y2: 480, r: 5, kind: 'peg' }],
      hazards: [{ x: 84, y: 486, r: 34 }],
      solution: [
        { x: 24, y: 230 },
        { x: 240, y: 282 },
      ],
    }),
    level({
      id: 'blueprint-3',
      name: '绕开双尖刺',
      subtitle: '中间和左边都有尖刺',
      hint: '用一条带弧度的折线从左上滑到右下，落点要越过后半段尖刺。',
      start: { x: 70, y: 70, vx: 0, vy: 0 },
      goal: { x1: 240, x2: 324, y: 452 },
      walls: [],
      hazards: [
        { x: 180, y: 486, r: 36 },
        { x: 84, y: 492, r: 30 },
      ],
      solution: [
        { x: 28, y: 260 },
        { x: 100, y: 296 },
        { x: 155, y: 326 },
      ],
    }),
  ],
  neon: [
    level({
      id: 'neon-1',
      name: '夜光长坡',
      subtitle: '右侧星杯，左侧尖刺池',
      hint: '从左侧高处画一条长斜坡，把球稳稳送进右侧星杯。',
      start: { x: 92, y: 70, vx: 0, vy: 0 },
      goal: { x1: 246, x2: 330, y: 448 },
      walls: [],
      hazards: [{ x: 100, y: 486, r: 40 }],
      solution: [
        { x: 24, y: 310 },
        { x: 220, y: 380 },
      ],
    }),
    level({
      id: 'neon-2',
      name: '折返霓虹',
      subtitle: '从右上折返到左下',
      hint: '从右上向左下画四段渐缓的折线，把球从右侧带回左侧星杯。',
      start: { x: 282, y: 70, vx: 0, vy: 0 },
      goal: { x1: 36, x2: 124, y: 452 },
      walls: [{ x1: 164, y1: 214, x2: 232, y2: 214, r: 4, kind: 'platform' }],
      hazards: [{ x: 286, y: 486, r: 38 }],
      solution: [
        { x: 330, y: 280 },
        { x: 260, y: 322 },
        { x: 168, y: 360 },
        { x: 130, y: 398 },
      ],
    }),
    level({
      id: 'neon-3',
      name: '最后一道弯',
      subtitle: '中间有立柱，两侧有回流灯',
      hint: '从球左侧起笔，先缓后陡地拐向右侧，让球落进右星杯。',
      start: { x: 180, y: 70, vx: 0, vy: 0 },
      goal: { x1: 250, x2: 334, y: 452 },
      walls: [{ x1: 150, y1: 336, x2: 150, y2: 480, r: 5, kind: 'peg' }],
      hazards: [
        { x: 82, y: 486, r: 34 },
        { x: 200, y: 492, r: 28 },
      ],
      solution: [
        { x: 100, y: 300 },
        { x: 210, y: 330 },
      ],
    }),
  ],
};

export const DRAW_LEVELS: Record<DrawPack, DrawLevelDef[]> = LEVEL_POOL;

export function physicsDrawLevel(pack: DrawPack, levelIndex: number): DrawLevelDef {
  const list = LEVEL_POOL[pack];
  const i = Math.max(0, Math.min(list.length - 1, Math.floor(levelIndex)));
  return list[i] as DrawLevelDef;
}

/** 参考解法（返回副本，供“提示”虚线与单测使用）。 */
export function physicsDrawSolution(pack: DrawPack, levelIndex: number): PolylinePoint[] {
  return physicsDrawLevel(pack, levelIndex).solution.map((p) => ({ ...p }));
}

function inkBudgetFor(def: DrawLevelDef, ink: DrawInkMode): number {
  return ink === 'tight' ? def.budgetTight : def.budgetNormal;
}

function makeLevelState(
  pack: DrawPack,
  ink: DrawInkMode,
  levelIndex: number,
  carry: Pick<StatePhysicsDraw, 'seed' | 'hearts' | 'maxHearts' | 'score' | 'totalStars'>,
): StatePhysicsDraw {
  const def = physicsDrawLevel(pack, levelIndex);
  return {
    seed: carry.seed,
    pack,
    ink,
    levelIndex,
    levelCount: LEVEL_POOL[pack].length,
    phase: 'drawing',
    endedReason: '',
    hearts: carry.hearts,
    maxHearts: carry.maxHearts,
    score: carry.score,
    totalStars: carry.totalStars,
    levelStars: 0,
    stroke: [],
    inkUsed: 0,
    inkBudget: inkBudgetFor(def, ink),
    par: def.par,
    levelTimeMs: 0,
    ball: { x: def.start.x, y: def.start.y, vx: def.start.vx, vy: def.start.vy },
    lastEvent: '',
    lastReason: '',
  };
}

export function createStatePhysicsDraw(seed: number, raw?: Partial<ConfigPhysicsDraw> | null): StatePhysicsDraw {
  const cfg = normalizeConfigPhysicsDraw(raw);
  const spec = DRAW_PACKS[cfg.pack];
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ spec.seed) >>> 0;
  return makeLevelState(cfg.pack, cfg.ink, 0, {
    seed: baseSeed,
    hearts: DRAW_MAX_HEARTS,
    maxHearts: DRAW_MAX_HEARTS,
    score: 0,
    totalStars: 0,
  });
}

function sanitizeStroke(points: readonly PolylinePoint[], budget: number): PolylinePoint[] {
  if (!Array.isArray(points)) return [];
  const clamped: PolylinePoint[] = [];
  for (const p of points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const x = Math.max(DRAW_INK_BOUNDS.left, Math.min(DRAW_INK_BOUNDS.right, p.x));
    const y = Math.max(DRAW_INK_BOUNDS.top, Math.min(DRAW_INK_BOUNDS.bottom, p.y));
    clamped.push({ x, y });
  }
  return trimPolyline(clamped, budget);
}

function starsFor(used: number, par: number, budget: number): number {
  if (used <= par) return 3;
  const twoStarCeil = par + Math.max(1, (budget - par) * 0.55);
  return used <= twoStarCeil ? 2 : 1;
}

function finishClear(state: StatePhysicsDraw, def: DrawLevelDef, events: DrawEvent[]): StatePhysicsDraw {
  const stars = starsFor(state.inkUsed, def.par, state.inkBudget);
  const bonus = 100 + stars * 60;
  const next: StatePhysicsDraw = {
    ...state,
    phase: 'level-clear',
    levelStars: stars,
    score: state.score + bonus,
    totalStars: state.totalStars + stars,
    lastEvent: 'clear',
    lastReason: '',
  };
  events.push({ type: 'clear', level: state.levelIndex, stars, used: Math.round(state.inkUsed), par: def.par, score: state.score });
  return next;
}

function finishFail(state: StatePhysicsDraw, reason: 'hazard' | 'timeout', events: DrawEvent[]): StatePhysicsDraw {
  const hearts = Math.max(0, state.hearts - 1);
  const noHearts = hearts <= 0;
  const next: StatePhysicsDraw = {
    ...state,
    phase: noHearts ? 'done' : 'failed',
    endedReason: noHearts ? 'no-hearts' : reason,
    hearts,
    lastEvent: 'fail',
    lastReason: reason,
  };
  events.push({ type: 'fail', reason, hearts });
  if (noHearts) events.push({ type: 'done', cleared: false, score: next.score, stars: next.totalStars });
  return next;
}

function stepRun(state: StatePhysicsDraw, ms: number, events: DrawEvent[]): StatePhysicsDraw {
  const def = physicsDrawLevel(state.pack, state.levelIndex);
  const world = createWorld(DRAW_BOUNDS, {
    gravity: 1500,
    gravityX: 0,
    restitution: 0.1,
    wallRestitution: 0.22,
    damping: 0.05,
    iterations: 5,
  });
  // 关卡静态障碍。
  for (const w of def.walls) {
    addSegment(world, { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, r: w.r ?? 4, restitution: 0.2, tag: w.kind ?? 'wall' });
  }
  // 星杯左右挡壁：球从上方落入后不会轻易弹出。
  addSegment(world, { x1: def.goal.x1, y1: def.goal.y - 2, x2: def.goal.x1, y2: 512, r: 3, restitution: 0.08, tag: 'goal-wall' });
  addSegment(world, { x1: def.goal.x2, y1: def.goal.y - 2, x2: def.goal.x2, y2: 512, r: 3, restitution: 0.08, tag: 'goal-wall' });
  // 玩家墨线。真实手指/鼠标一笔会产生大量几像素间隔的点，先按 1.2px 容差抽稀，
  // 让碰撞多段线与参考解的两点斜坡行为一致（保留形状，避免相邻胶囊叠加推挤导致过冲）。
  addPolyline(world, simplifyPolyline(state.stroke, 1.2), { r: DRAW_INK_R, restitution: 0.03, tag: 'ink' });
  const ball = addBody(world, {
    x: state.ball.x,
    y: state.ball.y,
    r: DRAW_BALL_R,
    vx: state.ball.vx,
    vy: state.ball.vy,
    mass: 1,
    restitution: 0.12,
    tag: 'ball',
  });

  let next: StatePhysicsDraw = {
    ...state,
    ball: { ...state.ball },
  };
  let remaining = ms;
  const stepMs = 1000 / 120;
  while (remaining > 1e-6 && next.phase === 'running') {
    const chunk = Math.min(remaining, stepMs);
    remaining -= chunk;
    stepWorld(world, chunk / 1000);
    next.levelTimeMs += chunk;
    next.ball = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };

    // 进入星杯（球心进入杯口下方且落在杯口范围内）。
    if (ball.y >= def.goal.y + 4 && ball.x >= def.goal.x1 + 2 && ball.x <= def.goal.x2 - 2) {
      next = finishClear(next, def, events);
      break;
    }
    // 碰到尖刺。
    let hazardHit = false;
    for (const h of def.hazards) {
      if (Math.hypot(ball.x - h.x, ball.y - h.y) <= h.r) {
        hazardHit = true;
        break;
      }
    }
    if (hazardHit) {
      next = finishFail(next, 'hazard', events);
      break;
    }
    if (next.levelTimeMs >= DRAW_LEVEL_TIME_MS) {
      next = finishFail(next, 'timeout', events);
      break;
    }
  }
  return next;
}

export function dispatchPhysicsDraw(state: StatePhysicsDraw, cmd: DrawCommand): DrawResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'draw': {
      if (state.phase !== 'drawing') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const stroke = sanitizeStroke(cmd.points, state.inkBudget);
      const length = polylineLength(stroke);
      if (stroke.length < 2 || length < DRAW_MIN_STROKE) return { state, events: [{ type: 'invalid', reason: 'stroke' }] };
      const next: StatePhysicsDraw = {
        ...state,
        stroke,
        inkUsed: Math.round(length * 10) / 10,
        lastEvent: 'draw',
        lastReason: '',
      };
      return { state: next, events: [{ type: 'draw', length: next.inkUsed, points: stroke.length }] };
    }
    case 'erase': {
      if (state.phase !== 'drawing') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.stroke.length === 0) return { state, events: [{ type: 'invalid', reason: 'empty' }] };
      return {
        state: { ...state, stroke: [], inkUsed: 0, lastEvent: 'erase' },
        events: [{ type: 'erase' }],
      };
    }
    case 'launch': {
      if (state.phase !== 'drawing') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.stroke.length < 2 || state.inkUsed < DRAW_MIN_STROKE) {
        return { state, events: [{ type: 'invalid', reason: 'no-stroke' }] };
      }
      const def = physicsDrawLevel(state.pack, state.levelIndex);
      const next: StatePhysicsDraw = {
        ...state,
        phase: 'running',
        levelTimeMs: 0,
        ball: { x: def.start.x, y: def.start.y, vx: def.start.vx, vy: def.start.vy },
        lastEvent: 'launch',
        lastReason: '',
      };
      return { state: next, events: [{ type: 'launch' }] };
    }
    case 'tick': {
      if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
      if (state.phase !== 'running') return { state, events: [] };
      const events: DrawEvent[] = [];
      return { state: stepRun(state, cmd.ms, events), events };
    }
    case 'retry': {
      if (state.phase !== 'failed') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const reset = makeLevelState(state.pack, state.ink, state.levelIndex, state);
      reset.lastEvent = 'retry';
      return { state: reset, events: [{ type: 'retry' }] };
    }
    case 'next': {
      if (state.phase !== 'level-clear') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.levelIndex + 1 >= state.levelCount) {
        const done: StatePhysicsDraw = { ...state, phase: 'done', endedReason: 'all-clear', lastEvent: 'done' };
        return {
          state: done,
          events: [{ type: 'done', cleared: true, score: done.score, stars: done.totalStars }],
        };
      }
      const nextIndex = state.levelIndex + 1;
      const next = makeLevelState(state.pack, state.ink, nextIndex, state);
      next.lastEvent = 'next';
      return { state: next, events: [{ type: 'next', level: nextIndex }] };
    }
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export function physicsDrawSummary(state: StatePhysicsDraw): DrawSummary {
  const cleared = state.phase === 'done' && state.endedReason === 'all-clear';
  return {
    score: state.score,
    stars: state.totalStars,
    hearts: state.hearts,
    levelsCleared: cleared ? state.levelCount : state.levelIndex,
    totalLevels: state.levelCount,
    cleared,
  };
}

