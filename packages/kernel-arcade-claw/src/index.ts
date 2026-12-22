/**
 * @games/kernel-arcade-claw — 抓娃娃机内核
 *
 * 爪子在机台轨道上左右匀速摆动，看准时机落爪：爪子中心与目标娃娃越近，
 * 判定越准（完美 / 不错 / 还行），超出容差就扑空。一局 6 次机会，抓到的
 * 原创娃娃会进入该机台的图鉴（跨局保存，计数叠加）。
 * 三台原创机台（糖果 / 森林 / 星空）× 两档难度（标准爪 / 稳定爪）。
 * 纯函数状态机，零 DOM，判定复用 @games/timing 的 cycle01 / judgePosition。
 */
import {
  cycle01,
  gradeQuality,
  judgePosition,
  type TimingGrade,
  type ZoneSpec,
} from '@games/timing';

export type ClawMachine = 'candy' | 'forest' | 'space';
export type ClawMode = 'standard' | 'steady';
export type ClawPhase = 'aim' | 'drop' | 'done';

export const CLAW_TRIES = 6;
export const CLAW_SLOTS = 6;
export const CLAW_DROP_MS = 900;
export const CLAW_SWING_MIN = 0.08;
export const CLAW_SWING_MAX = 0.92;
export const CLAW_BASE_POINTS: Record<'perfect' | 'good' | 'ok', number> = { perfect: 100, good: 70, ok: 40 };
export const CLAW_NEW_BONUS = 50;

export type ClawPrizeKind =
  | 'bunny'
  | 'bear'
  | 'cat'
  | 'penguin'
  | 'squirrel'
  | 'hedgehog'
  | 'deer'
  | 'raccoon'
  | 'seal'
  | 'fox'
  | 'frog'
  | 'whale';

export interface ClawPrizeSpec {
  id: string;
  name: string;
  kind: ClawPrizeKind;
  rarity: 'common' | 'rare';
}

export interface ClawMachineSpec {
  id: ClawMachine;
  name: string;
  subtitle: string;
  prizes: readonly ClawPrizeSpec[];
  /** Six pit slots referencing prize indices (duplicates allowed). */
  layout: readonly number[];
}

export const CLAW_MACHINES: Record<ClawMachine, ClawMachineSpec> = {
  candy: {
    id: 'candy',
    name: '糖果乐园',
    subtitle: '粉蓝机台 · 软萌四宝',
    prizes: [
      { id: 'candy-bunny', name: '棉花糖兔', kind: 'bunny', rarity: 'common' },
      { id: 'candy-bear', name: '草莓熊', kind: 'bear', rarity: 'common' },
      { id: 'candy-cat', name: '布丁猫', kind: 'cat', rarity: 'rare' },
      { id: 'candy-penguin', name: '薄荷企鹅', kind: 'penguin', rarity: 'rare' },
    ],
    layout: [0, 1, 2, 3, 0, 2],
  },
  forest: {
    id: 'forest',
    name: '森林小屋',
    subtitle: '松果木屋 · 林间伙伴',
    prizes: [
      { id: 'forest-squirrel', name: '松果松鼠', kind: 'squirrel', rarity: 'common' },
      { id: 'forest-hedgehog', name: '蘑菇刺猬', kind: 'hedgehog', rarity: 'common' },
      { id: 'forest-deer', name: '橡果鹿', kind: 'deer', rarity: 'rare' },
      { id: 'forest-raccoon', name: '蜂蜜浣熊', kind: 'raccoon', rarity: 'rare' },
    ],
    layout: [0, 2, 1, 3, 0, 1],
  },
  space: {
    id: 'space',
    name: '星际补给',
    subtitle: '深蓝舱室 · 星海精灵',
    prizes: [
      { id: 'space-seal', name: '星云海豹', kind: 'seal', rarity: 'common' },
      { id: 'space-fox', name: '月牙狐', kind: 'fox', rarity: 'common' },
      { id: 'space-frog', name: '彗星蛙', kind: 'frog', rarity: 'rare' },
      { id: 'space-whale', name: '极光鲸', kind: 'whale', rarity: 'rare' },
    ],
    layout: [0, 1, 2, 3, 3, 1],
  },
};

export interface ClawModeSpec {
  id: ClawMode;
  name: string;
  hint: string;
  periodMs: number;
  zone: ZoneSpec;
}

export const CLAW_MODES: Record<ClawMode, ClawModeSpec> = {
  standard: {
    id: 'standard',
    name: '标准爪',
    hint: '1.8 秒来回 · 容差 0.062',
    periodMs: 1800,
    zone: { center: 0.5, halfWidth: 0.062, perfectHalf: 0.022, goodHalf: 0.042 },
  },
  steady: {
    id: 'steady',
    name: '稳定爪',
    hint: '2.4 秒慢摆 · 容差 0.078',
    periodMs: 2400,
    zone: { center: 0.5, halfWidth: 0.078, perfectHalf: 0.032, goodHalf: 0.056 },
  },
};

export const CLAW_SLOT_X: readonly number[] = [0.14, 0.3, 0.46, 0.62, 0.78, 0.9];
export const CLAW_SLOT_Y: readonly number[] = [0.74, 0.62, 0.74, 0.62, 0.74, 0.62];

export interface ConfigArcadeClaw {
  machine: ClawMachine;
  mode: ClawMode;
}

export interface ClawSlot {
  index: number;
  prizeId: string;
  prizeName: string;
  kind: ClawPrizeKind;
  rarity: 'common' | 'rare';
  x: number;
  y: number;
  caught: boolean;
}

export interface ClawDrop {
  slot: number;
  prizeId: string;
  x: number;
  grade: TimingGrade;
  distance: number;
  timerMs: number;
  durationMs: number;
}

export interface StateArcadeClaw {
  seed: number;
  rngState: number;
  machine: ClawMachine;
  mode: ClawMode;
  phase: ClawPhase;
  timeMs: number;
  swingMs: number;
  swingPeriodMs: number;
  zoneHalfWidth: number;
  triesTotal: number;
  triesLeft: number;
  caught: number;
  newThisRound: number;
  score: number;
  slots: ClawSlot[];
  collection: Record<string, number>;
  drop: ClawDrop | null;
  lastEvent: string;
  lastGrade: TimingGrade | '';
  lastPrizeId: string;
  lastPrizeName: string;
  lastIsNew: number;
  lastPoints: number;
  lastCount: number;
  lastDropX: number;
  lastDistance: number;
}

export type ArcadeClawCommand = { type: 'tick'; ms: number } | { type: 'drop' };

export type ArcadeClawEvent =
  | { type: 'drop'; slot: number; prizeId: string; x: number; grade: TimingGrade; distance: number }
  | { type: 'catch'; slot: number; prizeId: string; prizeName: string; grade: TimingGrade; points: number; isNew: boolean; count: number; triesLeft: number; score: number }
  | { type: 'miss'; x: number; grade: 'miss'; triesLeft: number; score: number }
  | { type: 'done'; caught: number; score: number; collection: Record<string, number>; owned: number; total: number }
  | { type: 'invalid'; reason: string };

export interface ArcadeClawResult {
  state: StateArcadeClaw;
  events: ArcadeClawEvent[];
}

export function normalizeConfigArcadeClaw(raw?: { machine?: unknown; mode?: unknown } | null): ConfigArcadeClaw {
  const mRaw = typeof raw?.machine === 'string' ? raw.machine : '';
  const machine: ClawMachine = mRaw === 'forest' || mRaw === 'space' ? mRaw : 'candy';
  const modeRaw = typeof raw?.mode === 'string' ? raw.mode : '';
  const mode: ClawMode = modeRaw === 'steady' ? 'steady' : 'standard';
  return { machine, mode };
}

export function arcadeClawSignature(state: Pick<StateArcadeClaw, 'machine' | 'mode'>): string {
  return `${state.machine}:${state.mode}`;
}

function sanitizeCollection(raw: unknown, machine: ClawMachine): Record<string, number> {
  const out: Record<string, number> = {};
  const spec = CLAW_MACHINES[machine];
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const prize of spec.prizes) {
    const v = obj[prize.id];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[prize.id] = Math.floor(v);
  }
  return out;
}

export function clawSlotsFor(machine: ClawMachine): ClawSlot[] {
  const spec = CLAW_MACHINES[machine];
  return spec.layout.slice(0, CLAW_SLOTS).map((prizeIndex, index) => {
    const prize = spec.prizes[prizeIndex % spec.prizes.length]!;
    return {
      index,
      prizeId: prize.id,
      prizeName: prize.name,
      kind: prize.kind,
      rarity: prize.rarity,
      x: CLAW_SLOT_X[index] ?? 0.5,
      y: CLAW_SLOT_Y[index] ?? 0.7,
      caught: false,
    };
  });
}

export function createStateArcadeClaw(
  raw?: { machine?: unknown; mode?: unknown } | null,
  savedCollection?: unknown,
): StateArcadeClaw {
  const cfg = normalizeConfigArcadeClaw(raw);
  const modeSpec = CLAW_MODES[cfg.mode];
  const slots = clawSlotsFor(cfg.machine);
  return {
    seed: 0,
    rngState: 0,
    machine: cfg.machine,
    mode: cfg.mode,
    phase: 'aim',
    timeMs: 0,
    swingMs: 0,
    swingPeriodMs: modeSpec.periodMs,
    zoneHalfWidth: modeSpec.zone.halfWidth,
    triesTotal: CLAW_TRIES,
    triesLeft: CLAW_TRIES,
    caught: 0,
    newThisRound: 0,
    score: 0,
    slots,
    collection: sanitizeCollection(savedCollection, cfg.machine),
    drop: null,
    lastEvent: '',
    lastGrade: '',
    lastPrizeId: '',
    lastPrizeName: '',
    lastIsNew: 0,
    lastPoints: 0,
    lastCount: 0,
    lastDropX: 0,
    lastDistance: 0,
  };
}

/** Claw X position (0..1) after `swingMs` on the aim track. */
export function clawXAt(swingMs: number, periodMs: number): number {
  const c = cycle01(swingMs, periodMs, 0);
  return CLAW_SWING_MIN + c * (CLAW_SWING_MAX - CLAW_SWING_MIN);
}

export function clawCurrentX(state: StateArcadeClaw): number {
  if (state.drop) return state.drop.x;
  return clawXAt(state.swingMs, state.swingPeriodMs);
}

/** Drop animation progress 0 (just pressed) → 1 (finished). */
export function clawDropProgress(state: StateArcadeClaw): number {
  if (!state.drop || state.drop.durationMs <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - state.drop.timerMs / state.drop.durationMs));
}

/** Collection progress for a machine (how many of its four characters are owned). */
export function clawCollectionProgress(collection: Record<string, number>, machine: ClawMachine): { owned: number; total: number; catches: number } {
  const spec = CLAW_MACHINES[machine];
  let owned = 0;
  let catches = 0;
  for (const p of spec.prizes) {
    const c = collection[p.id] ?? 0;
    if (c > 0) owned += 1;
    catches += c;
  }
  return { owned, total: spec.prizes.length, catches };
}

function nearestSlot(slots: readonly ClawSlot[], x: number): { slot: ClawSlot; distance: number } | null {
  let best: ClawSlot | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const s of slots) {
    if (s.caught) continue;
    const d = Math.abs(x - s.x);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best ? { slot: best, distance: bestDist } : null;
}

function zoneForSlot(mode: ClawMode, x: number): ZoneSpec {
  const base = CLAW_MODES[mode].zone;
  return { center: x, halfWidth: base.halfWidth ?? 0.085, perfectHalf: base.perfectHalf, goodHalf: base.goodHalf };
}

function finishDrop(state: StateArcadeClaw, events: ArcadeClawEvent[]): StateArcadeClaw {
  const drop = state.drop;
  if (!drop) return state;
  const triesLeft = Math.max(0, state.triesLeft - 1);
  let next: StateArcadeClaw = {
    ...state,
    drop: null,
    swingMs: 0,
    triesLeft,
    lastDropX: drop.x,
    lastDistance: drop.distance,
    lastGrade: drop.grade,
  };
  if (drop.grade !== 'miss') {
    const slot = next.slots.find((s) => s.index === drop.slot);
    if (slot && !slot.caught) {
      const prev = next.collection[slot.prizeId] ?? 0;
      const isNew = prev === 0;
      const base = CLAW_BASE_POINTS[drop.grade];
      const points = base + (isNew ? CLAW_NEW_BONUS : 0);
      const count = prev + 1;
      const slots = next.slots.map((s) => (s.index === slot.index ? { ...s, caught: true } : s));
      const collection = { ...next.collection, [slot.prizeId]: count };
      next = {
        ...next,
        slots,
        collection,
        caught: next.caught + 1,
        newThisRound: next.newThisRound + (isNew ? 1 : 0),
        score: next.score + points,
        lastEvent: 'catch',
        lastPrizeId: slot.prizeId,
        lastPrizeName: slot.prizeName,
        lastIsNew: isNew ? 1 : 0,
        lastPoints: points,
        lastCount: count,
      };
      events.push({
        type: 'catch',
        slot: slot.index,
        prizeId: slot.prizeId,
        prizeName: slot.prizeName,
        grade: drop.grade,
        points,
        isNew,
        count,
        triesLeft,
        score: next.score,
      });
    }
  } else {
    next = {
      ...next,
      lastEvent: 'miss',
      lastPrizeId: '',
      lastPrizeName: '',
      lastIsNew: 0,
      lastPoints: 0,
      lastCount: 0,
    };
    events.push({ type: 'miss', x: drop.x, grade: 'miss', triesLeft, score: next.score });
  }
  const allCaught = next.slots.every((s) => s.caught);
  if (triesLeft <= 0 || allCaught) {
    const prog = clawCollectionProgress(next.collection, next.machine);
    next = { ...next, phase: 'done', lastEvent: 'done' };
    events.push({
      type: 'done',
      caught: next.caught,
      score: next.score,
      collection: next.collection,
      owned: prog.owned,
      total: prog.total,
    });
  } else {
    next = { ...next, phase: 'aim' };
  }
  return next;
}

function handleTick(state: StateArcadeClaw, ms: number): ArcadeClawResult {
  if (!Number.isFinite(ms) || ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
  if (state.phase === 'done') return { state, events: [] };
  if (state.phase === 'aim') {
    return {
      state: { ...state, timeMs: state.timeMs + ms, swingMs: state.swingMs + ms },
      events: [],
    };
  }
  // Dropping: count down, then resolve exactly once.
  const events: ArcadeClawEvent[] = [];
  const remaining = (state.drop?.timerMs ?? 0) - ms;
  if (remaining > 0) {
    return {
      state: {
        ...state,
        timeMs: state.timeMs + ms,
        drop: state.drop ? { ...state.drop, timerMs: remaining } : null,
      },
      events,
    };
  }
  const next: StateArcadeClaw = {
    ...state,
    timeMs: state.timeMs + Math.max(0, ms),
    drop: state.drop ? { ...state.drop, timerMs: 0 } : null,
  };
  return { state: finishDrop(next, events), events };
}

function handleDrop(state: StateArcadeClaw): ArcadeClawResult {
  if (state.phase === 'done') return { state, events: [{ type: 'invalid', reason: 'done' }] };
  if (state.phase !== 'aim' || state.drop) return { state, events: [{ type: 'invalid', reason: 'busy' }] };
  const x = clawCurrentX(state);
  const near = nearestSlot(state.slots, x);
  if (!near) return { state, events: [{ type: 'invalid', reason: 'empty' }] };
  const zone = zoneForSlot(state.mode, near.slot.x);
  const grade = judgePosition(x, zone);
  const drop: ClawDrop = {
    slot: near.slot.index,
    prizeId: near.slot.prizeId,
    x,
    grade,
    distance: near.distance,
    timerMs: CLAW_DROP_MS,
    durationMs: CLAW_DROP_MS,
  };
  const next: StateArcadeClaw = {
    ...state,
    phase: 'drop',
    drop,
    lastEvent: 'drop',
    lastGrade: grade,
    lastDropX: x,
    lastDistance: near.distance,
    lastPrizeId: near.slot.prizeId,
    lastPrizeName: near.slot.prizeName,
    lastIsNew: 0,
    lastPoints: 0,
    lastCount: 0,
  };
  return {
    state: next,
    events: [{ type: 'drop', slot: near.slot.index, prizeId: near.slot.prizeId, x, grade, distance: near.distance }],
  };
}

export function dispatchArcadeClaw(state: StateArcadeClaw, cmd: ArcadeClawCommand): ArcadeClawResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'tick':
      return handleTick(state, cmd.ms);
    case 'drop':
      return handleDrop(state);
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export interface ArcadeClawSummary {
  score: number;
  caught: number;
  triesLeft: number;
  triesTotal: number;
  owned: number;
  total: number;
  catches: number;
  newThisRound: number;
  progress: number;
  x: number;
}

export function arcadeClawSummary(state: StateArcadeClaw): ArcadeClawSummary {
  const prog = clawCollectionProgress(state.collection, state.machine);
  return {
    score: state.score,
    caught: state.caught,
    triesLeft: state.triesLeft,
    triesTotal: state.triesTotal,
    owned: prog.owned,
    total: prog.total,
    catches: prog.catches,
    newThisRound: state.newThisRound,
    progress: state.triesTotal > 0 ? Math.max(0, Math.min(1, 1 - state.triesLeft / state.triesTotal)) : 0,
    x: clawCurrentX(state),
  };
}

/** Grade quality helper for UI colour/score hints. */
export function clawGradeQuality(grade: TimingGrade): number {
  return gradeQuality(grade);
}