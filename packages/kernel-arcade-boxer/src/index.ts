/**
 * @games/kernel-arcade-boxer — 反应拳击 / 节奏出拳内核
 *
 * 对手随机亮出「左闪 / 右闪 / 出拳」提示：在反应窗口内按对动作即命中，
 * 完美 / 不错 / 还行分别造成 3 / 2 / 1 点伤害；按错或超时会被打掉一颗心。
 * 30 / 60 秒两档时长 × 三档难度（不同对手血量、出招间隔、反应窗口）。
 * 纯函数状态机，零 DOM；随机只走 state.rngState。判定复用 @games/timing。
 */
import {
  applyGrade,
  accuracyPercent,
  createAccuracyState,
  createCombo,
  judgeOffset,
  recordAccuracy,
  type AccuracyState,
  type ComboState,
  type TimingGrade,
  type TimingWindows,
} from '@games/timing';

export type BoxerDifficulty = 'easy' | 'normal' | 'hard';
export type BoxerDuration = '30' | '60';
export type BoxerAction = 'dodge-left' | 'dodge-right' | 'punch';
export type BoxerStatus = 'playing' | 'done';
export type BoxerEndedReason = '' | 'ko-win' | 'ko-loss' | 'time';

export const BOXER_ACTIONS: readonly BoxerAction[] = ['dodge-left', 'dodge-right', 'punch'];

export const BOXER_ACTION_LABEL: Record<BoxerAction, string> = {
  'dodge-left': '左闪',
  'dodge-right': '右闪',
  punch: '出拳',
};

export interface BoxerDifficultySpec {
  id: BoxerDifficulty;
  name: string;
  hint: string;
  opponentHp: number;
  intervalMs: number;
  windows: TimingWindows;
}

export const BOXER_LEAD_IN_MS = 1600;
export const BOXER_MAX_HEARTS = 3;
export const BOXER_BASE_POINTS = 100;
export const BOXER_DAMAGE: Record<TimingGrade, number> = { perfect: 3, good: 2, ok: 1, miss: 0 };

export const BOXER_DIFFS: Record<BoxerDifficulty, BoxerDifficultySpec> = {
  easy: {
    id: 'easy',
    name: '轻松',
    hint: '对手 18 血 · 出招慢 · 宽松反应窗口',
    opponentHp: 18,
    intervalMs: 1120,
    windows: { perfect: 450, good: 720, ok: 980 },
  },
  normal: {
    id: 'normal',
    name: '标准',
    hint: '对手 24 血 · 均衡节奏 · 标准反应窗口',
    opponentHp: 24,
    intervalMs: 900,
    windows: { perfect: 340, good: 560, ok: 800 },
  },
  hard: {
    id: 'hard',
    name: '挑战',
    hint: '对手 30 血 · 快速连攻 · 严格反应窗口',
    opponentHp: 30,
    intervalMs: 720,
    windows: { perfect: 240, good: 420, ok: 610 },
  },
};

export const BOXER_DURATION_MS: Record<BoxerDuration, number> = { '30': 30000, '60': 60000 };
export const BOXER_DURATION_LABEL: Record<BoxerDuration, string> = { '30': '30 秒快打', '60': '60 秒标准' };

export interface ConfigArcadeBoxer {
  difficulty: BoxerDifficulty;
  duration: BoxerDuration;
}

export interface BoxerCue {
  id: number;
  kind: BoxerAction;
  atMs: number;
}

export interface StateArcadeBoxer {
  seed: number;
  rngState: number;
  difficulty: BoxerDifficulty;
  duration: BoxerDuration;
  totalMs: number;
  windows: TimingWindows;
  intervalMs: number;
  leadInMs: number;
  opponentMaxHp: number;
  timeMs: number;
  nextCueAtMs: number;
  cueSeq: number;
  activeCue: BoxerCue | null;
  prevKind: BoxerAction | '';
  prev2Kind: BoxerAction | '';
  cuesSpawned: number;
  hits: number;
  misses: number;
  wrongs: number;
  perfects: number;
  goods: number;
  oks: number;
  opponentHp: number;
  hearts: number;
  maxHearts: number;
  accuracy: AccuracyState;
  combo: ComboState;
  score: number;
  reactionTotalMs: number;
  reactionCount: number;
  status: BoxerStatus;
  endedReason: BoxerEndedReason;
  won: boolean;
  lastEvent: string;
  lastCueId: number;
  lastAction: BoxerAction | '';
  lastKind: BoxerAction | '';
  lastGrade: TimingGrade | '';
  lastOffsetMs: number;
  lastPoints: number;
  lastDamage: number;
  lastAuto: number;
  lastHearts: number;
  lastOpponentHp: number;
}

export type ArcadeBoxerCommand =
  | { type: 'tick'; ms: number }
  | { type: 'act'; action: BoxerAction };

export type ArcadeBoxerEvent =
  | { type: 'spawn'; cueId: number; kind: BoxerAction; atMs: number }
  | { type: 'hit'; cueId: number; action: BoxerAction; grade: TimingGrade; offsetMs: number; points: number; combo: number; damage: number; opponentHp: number }
  | { type: 'miss'; cueId: number; expected: BoxerAction; auto: boolean; hearts: number; timeMs: number }
  | { type: 'wrong'; cueId: number; action: BoxerAction; expected: BoxerAction; hearts: number; timeMs: number }
  | { type: 'empty'; action: BoxerAction }
  | { type: 'done'; reason: Exclude<BoxerEndedReason, ''>; won: boolean; score: number; accuracy: number; maxCombo: number; opponentHp: number; hearts: number }
  | { type: 'invalid'; reason: string };

export interface ArcadeBoxerResult {
  state: StateArcadeBoxer;
  events: ArcadeBoxerEvent[];
}

export function normalizeConfigArcadeBoxer(raw?: { difficulty?: unknown; duration?: unknown } | null): ConfigArcadeBoxer {
  const dRaw = typeof raw?.difficulty === 'string' ? raw.difficulty : '';
  const difficulty: BoxerDifficulty = dRaw === 'easy' || dRaw === 'hard' ? dRaw : 'normal';
  const tRaw = typeof raw?.duration === 'string' ? raw.duration : '';
  const duration: BoxerDuration = tRaw === '60' ? '60' : '30';
  return { difficulty, duration };
}

export function arcadeBoxerSignature(state: Pick<StateArcadeBoxer, 'difficulty' | 'duration'>): string {
  return `${state.difficulty}:${state.duration}`;
}

function randomStep(seed: number): { value: number; state: number } {
  const state = (seed + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state };
}

function nextCueKind(rngState: number, prev: BoxerAction | '', prev2: BoxerAction | ''): { kind: BoxerAction; rngState: number } {
  let r = randomStep(rngState);
  let idx = Math.min(BOXER_ACTIONS.length - 1, Math.floor(r.value * BOXER_ACTIONS.length));
  let kind = BOXER_ACTIONS[idx]!;
  // Avoid three identical prompts in a row so the player cannot autopilot one key.
  if (prev && prev === prev2 && kind === prev) {
    r = randomStep(r.state);
    const others = BOXER_ACTIONS.filter((a) => a !== prev);
    kind = others[Math.min(others.length - 1, Math.floor(r.value * others.length))]!;
  }
  return { kind, rngState: r.state };
}

export function createStateArcadeBoxer(raw?: { difficulty?: unknown; duration?: unknown } | null, seed = 20260401): StateArcadeBoxer {
  const cfg = normalizeConfigArcadeBoxer(raw);
  const spec = BOXER_DIFFS[cfg.difficulty];
  const safeSeed = (Number.isFinite(seed) ? Math.floor(seed) : 20260401) >>> 0;
  return {
    seed: safeSeed,
    rngState: safeSeed,
    difficulty: cfg.difficulty,
    duration: cfg.duration,
    totalMs: BOXER_DURATION_MS[cfg.duration],
    windows: { ...spec.windows },
    intervalMs: spec.intervalMs,
    leadInMs: BOXER_LEAD_IN_MS,
    opponentMaxHp: spec.opponentHp,
    timeMs: 0,
    nextCueAtMs: BOXER_LEAD_IN_MS,
    cueSeq: 0,
    activeCue: null,
    prevKind: '',
    prev2Kind: '',
    cuesSpawned: 0,
    hits: 0,
    misses: 0,
    wrongs: 0,
    perfects: 0,
    goods: 0,
    oks: 0,
    opponentHp: spec.opponentHp,
    hearts: BOXER_MAX_HEARTS,
    maxHearts: BOXER_MAX_HEARTS,
    accuracy: createAccuracyState(0),
    combo: createCombo(),
    score: 0,
    reactionTotalMs: 0,
    reactionCount: 0,
    status: 'playing',
    endedReason: '',
    won: false,
    lastEvent: '',
    lastCueId: 0,
    lastAction: '',
    lastKind: '',
    lastGrade: '',
    lastOffsetMs: 0,
    lastPoints: 0,
    lastDamage: 0,
    lastAuto: 0,
    lastHearts: BOXER_MAX_HEARTS,
    lastOpponentHp: spec.opponentHp,
  };
}

function endRound(state: StateArcadeBoxer, reason: Exclude<BoxerEndedReason, ''>, events: ArcadeBoxerEvent[]): StateArcadeBoxer {
  if (state.status === 'done') return state;
  const won = reason === 'ko-win' || (reason === 'time' && state.opponentHp <= Math.floor(state.opponentMaxHp * 0.4));
  const doneState: StateArcadeBoxer = {
    ...state,
    status: 'done',
    endedReason: reason,
    won,
    activeCue: null,
    lastEvent: 'done',
    lastAuto: 0,
  };
  events.push({
    type: 'done',
    reason,
    won,
    score: doneState.score,
    accuracy: accuracyPercent(doneState.accuracy),
    maxCombo: doneState.combo.best,
    opponentHp: doneState.opponentHp,
    hearts: doneState.hearts,
  });
  return doneState;
}

function finishCueMiss(state: StateArcadeBoxer, cue: BoxerCue, auto: boolean, events: ArcadeBoxerEvent[]): StateArcadeBoxer {
  const accuracy = recordAccuracy(state.accuracy, 'miss', 1);
  const combo = applyGrade(state.combo, 'miss', BOXER_BASE_POINTS).state;
  const hearts = Math.max(0, state.hearts - 1);
  let next: StateArcadeBoxer = {
    ...state,
    activeCue: null,
    accuracy,
    combo,
    hearts,
    misses: state.misses + 1,
    wrongs: state.wrongs + (auto ? 0 : 1),
    lastEvent: auto ? 'miss' : 'wrong',
    lastCueId: cue.id,
    lastKind: cue.kind,
    lastGrade: 'miss',
    lastAction: auto ? '' : state.lastAction,
    lastOffsetMs: 0,
    lastPoints: 0,
    lastDamage: 0,
    lastAuto: auto ? 1 : 0,
    lastHearts: hearts,
    lastOpponentHp: state.opponentHp,
  };
  if (auto) {
    events.push({ type: 'miss', cueId: cue.id, expected: cue.kind, auto: true, hearts, timeMs: state.timeMs });
  } else {
    events.push({
      type: 'wrong',
      cueId: cue.id,
      action: (state.lastAction || 'punch') as BoxerAction,
      expected: cue.kind,
      hearts,
      timeMs: state.timeMs,
    });
  }
  if (hearts <= 0) next = endRound(next, 'ko-loss', events);
  return next;
}

function handleAct(state: StateArcadeBoxer, action: BoxerAction): ArcadeBoxerResult {
  if (!(BOXER_ACTIONS as readonly string[]).includes(action)) {
    return { state, events: [{ type: 'invalid', reason: 'action' }] };
  }
  if (state.status === 'done') return { state, events: [{ type: 'invalid', reason: 'done' }] };
  const cue = state.activeCue;
  if (!cue) return { state, events: [{ type: 'empty', action }] };
  if (action !== cue.kind) {
    const events: ArcadeBoxerEvent[] = [];
    const next = finishCueMiss({ ...state, lastAction: action }, cue, false, events);
    return { state: next, events };
  }
  const offset = Math.max(0, state.timeMs - cue.atMs);
  const grade = judgeOffset(state.timeMs - cue.atMs, state.windows);
  const accuracy = recordAccuracy(state.accuracy, grade, 1);
  const scored = applyGrade(state.combo, grade, BOXER_BASE_POINTS);
  const damage = BOXER_DAMAGE[grade];
  const opponentHp = Math.max(0, state.opponentHp - damage);
  const events: ArcadeBoxerEvent[] = [];
  let next: StateArcadeBoxer = {
    ...state,
    activeCue: null,
    accuracy,
    combo: scored.state,
    score: scored.state.total,
    opponentHp,
    hits: state.hits + 1,
    perfects: state.perfects + (grade === 'perfect' ? 1 : 0),
    goods: state.goods + (grade === 'good' ? 1 : 0),
    oks: state.oks + (grade === 'ok' ? 1 : 0),
    reactionTotalMs: state.reactionTotalMs + offset,
    reactionCount: state.reactionCount + 1,
    lastEvent: 'hit',
    lastCueId: cue.id,
    lastAction: action,
    lastKind: cue.kind,
    lastGrade: grade,
    lastOffsetMs: Math.round(offset),
    lastPoints: scored.gained,
    lastDamage: damage,
    lastAuto: 0,
    lastHearts: state.hearts,
    lastOpponentHp: opponentHp,
  };
  events.push({
    type: 'hit',
    cueId: cue.id,
    action,
    grade,
    offsetMs: Math.round(offset),
    points: scored.gained,
    combo: scored.state.combo,
    damage,
    opponentHp,
  });
  if (opponentHp <= 0) next = endRound(next, 'ko-win', events);
  return { state: next, events };
}

function handleTick(state: StateArcadeBoxer, ms: number): ArcadeBoxerResult {
  if (!Number.isFinite(ms) || ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
  if (state.status === 'done') return { state, events: [] };
  const target = Math.min(state.timeMs + ms, state.totalMs);
  let cur = state.timeMs;
  let s: StateArcadeBoxer = { ...state };
  const events: ArcadeBoxerEvent[] = [];
  let guard = 0;
  while (s.status === 'playing' && guard < 5000) {
    guard += 1;
    if (s.activeCue) {
      const expireAt = s.activeCue.atMs + s.windows.ok;
      if (cur >= expireAt) {
        s = { ...s, timeMs: cur };
        s = finishCueMiss(s, s.activeCue!, true, events);
        continue;
      }
      if (cur >= target) break;
      const slice = Math.min(target - cur, expireAt - cur);
      cur += slice;
      s = { ...s, timeMs: cur };
      if (s.status === 'playing' && cur >= expireAt && s.activeCue) {
        s = finishCueMiss(s, s.activeCue, true, events);
      }
      continue;
    }
    // No active cue: spawn the next one as soon as its scheduled time is reached
    // (including exactly at the end of this tick).
    if (s.nextCueAtMs < s.totalMs && cur >= s.nextCueAtMs) {
      const picked = nextCueKind(s.rngState, s.prevKind, s.prev2Kind);
      const cue: BoxerCue = { id: s.cueSeq + 1, kind: picked.kind, atMs: s.nextCueAtMs };
      s = {
        ...s,
        rngState: picked.rngState,
        cueSeq: s.cueSeq + 1,
        cuesSpawned: s.cuesSpawned + 1,
        activeCue: cue,
        prev2Kind: s.prevKind,
        prevKind: picked.kind,
        nextCueAtMs: s.nextCueAtMs + s.intervalMs,
        lastEvent: 'spawn',
        lastCueId: cue.id,
        lastKind: cue.kind,
        lastAction: '',
        lastGrade: '',
        lastOffsetMs: 0,
        lastPoints: 0,
        lastDamage: 0,
        lastAuto: 0,
        lastHearts: s.hearts,
        lastOpponentHp: s.opponentHp,
      };
      events.push({ type: 'spawn', cueId: cue.id, kind: cue.kind, atMs: cue.atMs });
      continue;
    }
    if (cur >= target) break;
    const nextBoundary = s.nextCueAtMs < s.totalMs ? Math.min(target, s.nextCueAtMs) : target;
    cur = Math.max(cur, nextBoundary);
    s = { ...s, timeMs: cur };
  }
  s = { ...s, timeMs: Math.min(cur, s.totalMs) };
  if (s.status === 'playing' && s.timeMs >= s.totalMs) {
    s = endRound(s, 'time', events);
  }
  return { state: s, events };
}

export function dispatchArcadeBoxer(state: StateArcadeBoxer, cmd: ArcadeBoxerCommand): ArcadeBoxerResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'tick':
      return handleTick(state, cmd.ms);
    case 'act':
      return handleAct(state, cmd.action);
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export interface ArcadeBoxerSummary {
  score: number;
  accuracy: number;
  maxCombo: number;
  hits: number;
  misses: number;
  wrongs: number;
  totalCues: number;
  perfects: number;
  goods: number;
  oks: number;
  opponentHp: number;
  opponentMaxHp: number;
  hearts: number;
  maxHearts: number;
  avgOffsetMs: number;
  progress: number;
  damageDealt: number;
  won: boolean;
}

export function arcadeBoxerSummary(state: StateArcadeBoxer): ArcadeBoxerSummary {
  const totalCues = state.accuracy.judged;
  return {
    score: state.score,
    accuracy: accuracyPercent(state.accuracy),
    maxCombo: state.combo.best,
    hits: state.hits,
    misses: state.misses,
    wrongs: state.wrongs,
    totalCues,
    perfects: state.perfects,
    goods: state.goods,
    oks: state.oks,
    opponentHp: state.opponentHp,
    opponentMaxHp: state.opponentMaxHp,
    hearts: state.hearts,
    maxHearts: state.maxHearts,
    avgOffsetMs: state.reactionCount > 0 ? Math.round(state.reactionTotalMs / state.reactionCount) : 0,
    progress: state.totalMs > 0 ? Math.max(0, Math.min(1, state.timeMs / state.totalMs)) : 0,
    damageDealt: state.opponentMaxHp - state.opponentHp,
    won: state.won,
  };
}