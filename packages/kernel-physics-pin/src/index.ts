/**
 * @games/kernel-physics-pin — 拔针解谜内核
 *
 * 三个关卡包（工坊 / 花园 / 星港）× 两档槽位（双槽 / 三槽），
 * 每包三关。彩色小球停在可拔插销上，滑动导板会改变下落方向，
 * 挡板会拦住去路：点对插销、留住导板，让每颗球落进同色槽位。
 * 物理使用 @games/physics 的圆刚体 + 静态线段碰撞（pin/guide/gate），
 * 每次 tick 由纯状态重建世界，保证确定性与可测试。
 */
import {
  addBody,
  addSegment,
  createWorld,
  stepWorld,
  type Bounds,
  type CircleBody,
  type SegmentBody,
} from '@games/physics';

export type PinPack = 'workshop' | 'garden' | 'cosmos';
export type PinSlots = 'two' | 'three';
export type PinColor = 'coral' | 'sky' | 'gold';
export type PinPhase = 'playing' | 'level-clear' | 'failed' | 'done';
export type PinKind = 'support' | 'guide' | 'gate';

export interface ConfigPhysicsPin {
  pack: PinPack;
  slots: PinSlots;
}

export interface PinPackSpec {
  id: PinPack;
  name: string;
  subtitle: string;
  seed: number;
}

export interface PinDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: PinKind;
}

export interface PinCupDef {
  color: PinColor;
  x1: number;
  x2: number;
}

export interface PinBallDef {
  id: string;
  color: PinColor;
  x: number;
  y: number;
  /** 对应颜色的目标槽位索引（由关卡自动推导）。 */
  targetCup: number;
}

export interface PinLevelDef {
  id: string;
  name: string;
  subtitle: string;
  pins: PinDef[];
  cups: [PinCupDef, PinCupDef, PinCupDef];
  balls: [PinBallDef, PinBallDef, PinBallDef];
  parThree: number;
  parTwo: number;
}

export interface PinLevelSpec {
  id: PinPack;
  name: string;
  subtitle: string;
  seed: number;
  levels: PinLevelDef[];
}

export interface PinBallState {
  id: string;
  color: PinColor;
  targetCup: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  cupId: number | null;
}

export interface StatePhysicsPin {
  seed: number;
  pack: PinPack;
  slots: PinSlots;
  levelIndex: number;
  levelCount: number;
  phase: PinPhase;
  endedReason: string;
  hearts: number;
  maxHearts: number;
  score: number;
  totalStars: number;
  removedPins: string[];
  pinsPulled: number;
  balls: PinBallState[];
  filledCups: (string | null)[];
  timeMs: number;
  levelPulls: number;
  levelStars: number;
  lastEvent: string;
  lastPinId: string;
  lastBallId: string;
  lastCup: number;
}

export type PinCommand =
  | { type: 'pull'; pinId: string }
  | { type: 'tick'; ms: number }
  | { type: 'retry' }
  | { type: 'next' };

export type PinEvent =
  | { type: 'pull'; pinId: string; kind: PinKind }
  | { type: 'landed'; ballId: string; cup: number; color: PinColor }
  | { type: 'wrong-cup'; ballId: string; cup: number; expected: number }
  | { type: 'clear'; level: number; stars: number; pulls: number; par: number; score: number }
  | { type: 'fail'; hearts: number }
  | { type: 'retry' }
  | { type: 'next'; level: number }
  | { type: 'done'; cleared: boolean; score: number; stars: number }
  | { type: 'invalid'; reason: string };

export interface PinResult {
  state: StatePhysicsPin;
  events: PinEvent[];
}

export interface PinSummary {
  score: number;
  stars: number;
  hearts: number;
  levelsCleared: number;
  totalLevels: number;
  cleared: boolean;
}

export const PIN_W = 360;
export const PIN_H = 520;
export const PIN_BOUNDS: Bounds = { left: 14, top: 20, right: 346, bottom: 512 };
export const PIN_BALL_R = 11;
export const PIN_RADIUS = 3.2;
export const PIN_FIXED_RESTITUTION = 0.08;
export const PIN_BODY_RESTITUTION = 0.1;
export const PIN_CUP_CHECK_Y = 478;
export const PIN_DIVIDER_TOP = 446;
export const PIN_DIVIDERS: readonly [number, number] = [124, 236];
export const PIN_MAX_HEARTS = 3;

export const PIN_PACKS: Record<PinPack, PinPackSpec> = {
  workshop: { id: 'workshop', name: '齿轮工坊', subtitle: '木箱与齿轮 · 从导板开始学起', seed: 3101 },
  garden: { id: 'garden', name: '暖阳花园', subtitle: '花架与藤蔓 · 拆掉挡路的横杆', seed: 3207 },
  cosmos: { id: 'cosmos', name: '星港舱室', subtitle: '失重与灯环 · 三层机关连解', seed: 3319 },
};

export const PIN_COLOR_LABEL: Record<PinColor, string> = {
  coral: '珊瑚红',
  sky: '晴空蓝',
  gold: '蜜糖金',
};

const PACK_IDS: readonly PinPack[] = ['workshop', 'garden', 'cosmos'];

export function normalizeConfigPhysicsPin(
  raw?: { pack?: unknown; slots?: unknown } | null,
): ConfigPhysicsPin {
  const pack =
    typeof raw?.pack === 'string' && (PACK_IDS as readonly string[]).includes(raw.pack)
      ? (raw.pack as PinPack)
      : 'workshop';
  const slots = raw?.slots === 'three' ? 'three' : raw?.slots === 'two' ? 'two' : 'two';
  return { pack, slots };
}

export function physicsPinSignature(state: Pick<StatePhysicsPin, 'pack' | 'slots'>): string {
  return `${state.pack}:${state.slots}`;
}

// ---------- 关卡模板 ----------
// 固定槽位：0=[14,124] 1=[124,236] 2=[236,346]，球心落点由导板决定。
const SUPPORT_Y_1 = 112;
const SUPPORT_Y_2 = 142;
const SUPPORT_Y_3 = 172;
const BALL_DROP_OFFSET = PIN_BALL_R + PIN_RADIUS + 0.4;

function supportBallY(pinY: number): number {
  return pinY - BALL_DROP_OFFSET;
}

function supportPin(id: string, x: number, y: number, half = 38): PinDef {
  return { id, x1: x - half, y1: y, x2: x + half, y2: y, kind: 'support' };
}

/** 布局 A（布局 B 的镜像）：左列→中槽（高导板），中列→左槽（低导板），右列直落右槽（有挡板）。 */
function layoutA(variant: 'base' | 'gate-center', idPrefix: string): PinLevelDef {
  const cups: [PinCupDef, PinCupDef, PinCupDef] = [
    { color: 'coral', x1: 14, x2: 124 },
    { color: 'sky', x1: 124, x2: 236 },
    { color: 'gold', x1: 236, x2: 346 },
  ];
  const pins: PinDef[] = [
    supportPin(`${idPrefix}-p1`, 67, SUPPORT_Y_1),
    supportPin(`${idPrefix}-p2`, 180, SUPPORT_Y_2),
    supportPin(`${idPrefix}-p3`, 290, SUPPORT_Y_3),
    { id: `${idPrefix}-g1`, x1: 34, y1: 196, x2: 124, y2: 250, kind: 'guide' },
    { id: `${idPrefix}-g2`, x1: 194, y1: 380, x2: 120, y2: 406, kind: 'guide' },
    { id: `${idPrefix}-g3`, x1: 248, y1: 368, x2: 336, y2: 368, kind: 'gate' },
  ];
  if (variant === 'gate-center') {
    pins.push({ id: `${idPrefix}-g4`, x1: 132, y1: 420, x2: 228, y2: 420, kind: 'gate' });
  }
  const balls: [PinBallDef, PinBallDef, PinBallDef] = [
    { id: 'b1', color: 'sky', x: 67, y: supportBallY(SUPPORT_Y_1), targetCup: 1 },
    { id: 'b2', color: 'coral', x: 180, y: supportBallY(SUPPORT_Y_2), targetCup: 0 },
    { id: 'b3', color: 'gold', x: 290, y: supportBallY(SUPPORT_Y_3), targetCup: 2 },
  ];
  return {
    id: `${idPrefix}-a`,
    name: variant === 'gate-center' ? '双层挡板' : '左右换位',
    subtitle: variant === 'gate-center' ? '中槽上方还有一根横杆，别漏拔' : '留住斜导板，三颗球各回同色槽',
    pins,
    cups,
    balls,
    parThree: variant === 'gate-center' ? 5 : 4,
    parTwo: variant === 'gate-center' ? 3 : 2,
  };
}

/** 布局 B：左列直落左槽（有挡板），中列→右槽（低导板），右列→中槽（高导板）。 */
function layoutB(variant: 'base' | 'gate-center', idPrefix: string): PinLevelDef {
  const cups: [PinCupDef, PinCupDef, PinCupDef] = [
    { color: 'sky', x1: 14, x2: 124 },
    { color: 'gold', x1: 124, x2: 236 },
    { color: 'coral', x1: 236, x2: 346 },
  ];
  const pins: PinDef[] = [
    supportPin(`${idPrefix}-p0`, 67, SUPPORT_Y_1),
    supportPin(`${idPrefix}-p1`, 180, SUPPORT_Y_2),
    supportPin(`${idPrefix}-p2`, 290, SUPPORT_Y_3),
    { id: `${idPrefix}-g0`, x1: 24, y1: 368, x2: 112, y2: 368, kind: 'gate' },
    { id: `${idPrefix}-g1`, x1: 166, y1: 380, x2: 242, y2: 406, kind: 'guide' },
    { id: `${idPrefix}-g2`, x1: 326, y1: 196, x2: 236, y2: 250, kind: 'guide' },
  ];
  if (variant === 'gate-center') {
    pins.push({ id: `${idPrefix}-g3`, x1: 132, y1: 420, x2: 228, y2: 420, kind: 'gate' });
  }
  const balls: [PinBallDef, PinBallDef, PinBallDef] = [
    { id: 'b1', color: 'sky', x: 67, y: supportBallY(SUPPORT_Y_1), targetCup: 0 },
    { id: 'b2', color: 'coral', x: 180, y: supportBallY(SUPPORT_Y_2), targetCup: 2 },
    { id: 'b3', color: 'gold', x: 290, y: supportBallY(SUPPORT_Y_3), targetCup: 1 },
  ];
  return {
    id: `${idPrefix}-b`,
    name: variant === 'gate-center' ? '双挡板交错' : '对角导流',
    subtitle: variant === 'gate-center' ? '两根挡板都要拔，斜导板一根都别动' : '两块斜导板交叉引流，左槽横杆要先拔',
    pins,
    cups,
    balls,
    parThree: variant === 'gate-center' ? 5 : 4,
    parTwo: variant === 'gate-center' ? 3 : 3,
  };
}

const LEVEL_POOL: Record<PinPack, PinLevelDef[]> = {
  workshop: [layoutA('base', 'ws1'), layoutB('base', 'ws2'), layoutA('gate-center', 'ws3')],
  garden: [layoutB('base', 'gd1'), layoutA('base', 'gd2'), layoutB('gate-center', 'gd3')],
  cosmos: [layoutA('base', 'cs1'), layoutB('gate-center', 'cs2'), layoutA('gate-center', 'cs3')],
};

export const PIN_LEVELS: Record<PinPack, PinLevelSpec> = {
  workshop: { ...PIN_PACKS.workshop, levels: LEVEL_POOL.workshop },
  garden: { ...PIN_PACKS.garden, levels: LEVEL_POOL.garden },
  cosmos: { ...PIN_PACKS.cosmos, levels: LEVEL_POOL.cosmos },
};

export function pinLevelDef(state: Pick<StatePhysicsPin, 'pack' | 'levelIndex'>): PinLevelDef {
  const levels = LEVEL_POOL[state.pack];
  const i = Math.min(Math.max(0, state.levelIndex), levels.length - 1);
  return levels[i] as PinLevelDef;
}

export function activeBallDefs(def: PinLevelDef, slots: PinSlots): PinBallDef[] {
  return slots === 'two' ? def.balls.slice(0, 2) : def.balls.slice();
}

export function parForLevel(def: PinLevelDef, slots: PinSlots): number {
  return slots === 'two' ? def.parTwo : def.parThree;
}

function cupsFilledMap(balls: PinBallState[]): (string | null)[] {
  return balls.map((b) => (b.landed ? b.id : null));
}

function makeLevelState(
  pack: PinPack,
  slots: PinSlots,
  levelIndex: number,
  carry: Pick<StatePhysicsPin, 'seed' | 'hearts' | 'maxHearts' | 'score' | 'totalStars' | 'timeMs'>,
): StatePhysicsPin {
  const def = pinLevelDef({ pack, levelIndex });
  const balls: PinBallState[] = activeBallDefs(def, slots).map((b) => ({
    id: b.id,
    color: b.color,
    targetCup: b.targetCup,
    x: b.x,
    y: b.y,
    vx: 0,
    vy: 0,
    landed: false,
    cupId: null,
  }));
  return {
    seed: carry.seed,
    pack,
    slots,
    levelIndex,
    levelCount: LEVEL_POOL[pack].length,
    phase: 'playing',
    endedReason: '',
    hearts: carry.hearts,
    maxHearts: carry.maxHearts,
    score: carry.score,
    totalStars: carry.totalStars,
    removedPins: [],
    pinsPulled: 0,
    balls,
    filledCups: cupsFilledMap(balls),
    timeMs: carry.timeMs,
    levelPulls: 0,
    levelStars: 0,
    lastEvent: '',
    lastPinId: '',
    lastBallId: '',
    lastCup: -1,
  };
}

export function createStatePhysicsPin(seed: number, raw?: Partial<ConfigPhysicsPin> | null): StatePhysicsPin {
  const cfg = normalizeConfigPhysicsPin(raw);
  const pack = PIN_PACKS[cfg.pack];
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ pack.seed) >>> 0;
  return makeLevelState(cfg.pack, cfg.slots, 0, {
    seed: baseSeed,
    hearts: PIN_MAX_HEARTS,
    maxHearts: PIN_MAX_HEARTS,
    score: 0,
    totalStars: 0,
    timeMs: 0,
  });
}

function cupAtX(x: number): number {
  if (x < PIN_DIVIDERS[0]) return 0;
  if (x < PIN_DIVIDERS[1]) return 1;
  return 2;
}

interface WorldBundle {
  world: ReturnType<typeof createWorld>;
  bodies: Map<string, CircleBody>;
  segments: SegmentBody[];
}

function buildWorld(state: StatePhysicsPin, def: PinLevelDef): WorldBundle {
  const world = createWorld(PIN_BOUNDS, {
    gravity: 1500,
    restitution: PIN_FIXED_RESTITUTION,
    wallRestitution: 0.24,
    damping: 0.08,
    iterations: 5,
  });
  const removed = new Set(state.removedPins);
  const segments: SegmentBody[] = [];
  for (const pin of def.pins) {
    if (removed.has(pin.id)) continue;
    segments.push(
      addSegment(world, {
        x1: pin.x1,
        y1: pin.y1,
        x2: pin.x2,
        y2: pin.y2,
        r: PIN_RADIUS,
        restitution: pin.kind === 'support' ? 0.03 : 0.1,
        tag: pin.id,
      }),
    );
  }
  // 槽位分隔板（固定）与两侧外壁。
  segments.push(
    addSegment(world, { x1: PIN_DIVIDERS[0], y1: PIN_DIVIDER_TOP, x2: PIN_DIVIDERS[0], y2: 516, r: 3, restitution: 0.1, tag: 'divider' }),
    addSegment(world, { x1: PIN_DIVIDERS[1], y1: PIN_DIVIDER_TOP, x2: PIN_DIVIDERS[1], y2: 516, r: 3, restitution: 0.1, tag: 'divider' }),
    addSegment(world, { x1: PIN_BOUNDS.left, y1: PIN_DIVIDER_TOP - 22, x2: PIN_BOUNDS.left, y2: 516, r: 3, restitution: 0.1, tag: 'rim' }),
    addSegment(world, { x1: PIN_BOUNDS.right, y1: PIN_DIVIDER_TOP - 22, x2: PIN_BOUNDS.right, y2: 516, r: 3, restitution: 0.1, tag: 'rim' }),
  );
  // 中槽上方导向竖壁：把高导板送来的球稳稳挡进中槽，不冲进另一侧槽位。
  if (def.id.endsWith('-b')) {
    segments.push(
      addSegment(world, { x1: PIN_DIVIDERS[0], y1: 290, x2: PIN_DIVIDERS[0], y2: 432, r: 2.5, restitution: 0.05, tag: 'chute' }),
    );
  } else {
    segments.push(
      addSegment(world, { x1: PIN_DIVIDERS[1], y1: 290, x2: PIN_DIVIDERS[1], y2: 432, r: 2.5, restitution: 0.05, tag: 'chute' }),
    );
  }
  const bodies = new Map<string, CircleBody>();
  for (const ball of state.balls) {
    const body = addBody(world, {
      x: ball.x,
      y: ball.y,
      r: PIN_BALL_R,
      vx: ball.landed ? 0 : ball.vx,
      vy: ball.landed ? 0 : ball.vy,
      restitution: PIN_BODY_RESTITUTION,
      mass: 1,
      tag: ball.id,
    });
    if (ball.landed) body.fixed = true;
    bodies.set(ball.id, body);
  }
  return { world, bodies, segments };
}

function finishLevelClear(state: StatePhysicsPin, def: PinLevelDef, events: PinEvent[]): StatePhysicsPin {
  const par = parForLevel(def, state.slots);
  const stars = state.pinsPulled <= par ? 3 : state.pinsPulled <= par + 1 ? 2 : 1;
  const bonus = 120 + stars * 60;
  const next: StatePhysicsPin = {
    ...state,
    phase: 'level-clear',
    score: state.score + bonus,
    totalStars: state.totalStars + stars,
    levelStars: stars,
    lastEvent: 'clear',
  };
  events.push({
    type: 'clear',
    level: state.levelIndex,
    stars,
    pulls: state.pinsPulled,
    par,
    score: state.score,
  });
  return next;
}

function finishFail(state: StatePhysicsPin, ballId: string, cup: number, expected: number, events: PinEvent[]): StatePhysicsPin {
  const hearts = Math.max(0, state.hearts - 1);
  const noHearts = hearts <= 0;
  const next: StatePhysicsPin = {
    ...state,
    phase: noHearts ? 'done' : 'failed',
    endedReason: noHearts ? 'no-hearts' : 'wrong-cup',
    hearts,
    lastEvent: 'wrong-cup',
    lastBallId: ballId,
    lastCup: cup,
  };
  events.push({ type: 'wrong-cup', ballId, cup, expected });
  events.push({ type: 'fail', hearts });
  if (noHearts) {
    events.push({ type: 'done', cleared: false, score: next.score, stars: next.totalStars });
  }
  return next;
}

function stepPhysics(state: StatePhysicsPin, ms: number, events: PinEvent[]): { state: StatePhysicsPin; failed: boolean } {
  const def = pinLevelDef(state);
  const bundle = buildWorld(state, def);
  let next: StatePhysicsPin = { ...state, balls: state.balls.map((b) => ({ ...b })) };
  let remaining = ms;
  let failed = false;
  const stepMs = 1000 / 120;
  while (remaining > 1e-6 && next.phase === 'playing') {
    const chunk = Math.min(remaining, stepMs);
    remaining -= chunk;
    stepWorld(bundle.world, chunk / 1000);
    next.timeMs += chunk;

    for (const ball of next.balls) {
      if (ball.landed) continue;
      const body = bundle.bodies.get(ball.id);
      if (!body) continue;
      ball.x = body.x;
      ball.y = body.y;
      ball.vx = body.vx;
      ball.vy = body.vy;
      if (ball.y > PIN_CUP_CHECK_Y) {
        const cup = cupAtX(ball.x);
        const already = next.balls.some((b) => b !== ball && b.landed && b.cupId === cup);
        if (cup === ball.targetCup && !already) {
          ball.landed = true;
          ball.cupId = cup;
          ball.vx = 0;
          ball.vy = 0;
          body.fixed = true;
          body.vx = 0;
          body.vy = 0;
          next.filledCups[cup] = ball.id;
          next.score += 100;
          next.lastEvent = 'landed';
          next.lastBallId = ball.id;
          next.lastCup = cup;
          events.push({ type: 'landed', ballId: ball.id, cup, color: ball.color });
        } else {
          failed = true;
          next = finishFail(next, ball.id, cup, ball.targetCup, events);
          break;
        }
      }
    }
    if (failed) break;

    if (next.balls.every((b) => b.landed)) {
      next = finishLevelClear(next, def, events);
      break;
    }
  }
  return { state: next, failed };
}

export function dispatchPhysicsPin(state: StatePhysicsPin, cmd: PinCommand): PinResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'pull': {
      if (state.phase !== 'playing') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const def = pinLevelDef(state);
      const pin = def.pins.find((p) => p.id === cmd.pinId);
      if (!pin || state.removedPins.includes(pin.id)) {
        return { state, events: [{ type: 'invalid', reason: 'pin' }] };
      }
      const next: StatePhysicsPin = {
        ...state,
        removedPins: [...state.removedPins, pin.id],
        pinsPulled: state.pinsPulled + 1,
        levelPulls: state.levelPulls + 1,
        lastEvent: 'pull',
        lastPinId: pin.id,
      };
      return { state: next, events: [{ type: 'pull', pinId: pin.id, kind: pin.kind }] };
    }
    case 'tick': {
      if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
      if (state.phase !== 'playing') return { state, events: [] };
      const events: PinEvent[] = [];
      const { state: next } = stepPhysics(state, cmd.ms, events);
      return { state: next, events };
    }
    case 'retry': {
      if (state.phase !== 'failed') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const reset = makeLevelState(state.pack, state.slots, state.levelIndex, state);
      reset.lastEvent = 'retry';
      return { state: reset, events: [{ type: 'retry' }] };
    }
    case 'next': {
      if (state.phase !== 'level-clear') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.levelIndex + 1 >= state.levelCount) {
        const done: StatePhysicsPin = {
          ...state,
          phase: 'done',
          endedReason: 'all-clear',
          lastEvent: 'done',
        };
        return {
          state: done,
          events: [{ type: 'done', cleared: true, score: done.score, stars: done.totalStars }],
        };
      }
      const nextLevel = state.levelIndex + 1;
      const next = makeLevelState(state.pack, state.slots, nextLevel, state);
      next.lastEvent = 'next';
      return { state: next, events: [{ type: 'next', level: nextLevel }] };
    }
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export function pinSummary(state: StatePhysicsPin): PinSummary {
  const cleared = state.phase === 'done' && state.endedReason === 'all-clear';
  const levelsCleared = cleared ? state.levelCount : state.levelIndex;
  return {
    score: state.score,
    stars: state.totalStars,
    hearts: state.hearts,
    levelsCleared,
    totalLevels: state.levelCount,
    cleared,
  };
}

/** 推荐解法（供「提示」按钮显示本次应拔的插销 id）。 */
export function pinSolutionIds(pack: PinPack, levelIndex: number, slots: PinSlots): string[] {
  const def = pinLevelDef({ pack, levelIndex });
  const active = activeBallDefs(def, slots);
  const activeColors = new Set(active.map((b) => b.color));
  const needed = new Set<string>();
  for (const pin of def.pins) {
    if (pin.kind === 'support') {
      const ball = active.find((b) => Math.abs(b.x - (pin.x1 + pin.x2) / 2) < 20);
      if (ball) needed.add(pin.id);
    }
  }
  // 挡板：需要按槽位/路径判断，这里直接根据空间位置与球的目标槽位给出保守解法。
  for (const pin of def.pins) {
    if (pin.kind !== 'gate') continue;
    const cx = (pin.x1 + pin.x2) / 2;
    const cup = cupAtX(cx);
    // 中槽挡板只影响落点在中槽的球；右槽/左槽挡板影响对应槽位。
    if ([...activeColors].some((c) => def.cups[cup]?.color === c)) needed.add(pin.id);
  }
  // 布局 A 的右槽挡板（x>240）只有三槽时才会用到。
  return def.pins.filter((p) => needed.has(p.id)).map((p) => p.id);
}