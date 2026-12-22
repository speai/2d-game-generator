/**
 * @games/kernel-rhythm-tap — 四轨节奏点击内核
 *
 * 四轨（A S D F / ← ↓ ↑ →）上落下的点击与长按音符：在判定窗口内按键，
 * 判定完美 / 不错 / 还行 / 错过，累计连击倍率、准确率与 S/A/B/C 评级。
 * 三首原创程序化曲目（不同 BPM / 密度 / 长按比例）× 三档难度（不同判定窗口），
 * 谱面由 @games/timing 的 buildRhythmChart 按确定性种子生成，不依赖任何外部曲库。
 * 纯函数状态机，零 DOM，随机只走 state.rngState。
 */
import {
  applyGrade,
  accuracyPercent,
  accuracyRank,
  buildRhythmChart,
  chartEndMs,
  createAccuracyState,
  createCombo,
  DEFAULT_WINDOWS,
  GRADE_LABEL,
  gradeQuality,
  isAllPerfect,
  isFullCombo,
  judgeHoldRelease,
  judgeOffset,
  judgeTap,
  recordAccuracy,
  worseGrade,
  type AccuracyState,
  type ComboState,
  type RhythmRank,
  type TimingGrade,
  type TimingWindows,
} from '@games/timing';

export type RhythmTapSong = 'dawn' | 'tide' | 'spark';
export type RhythmTapDifficulty = 'easy' | 'normal' | 'hard';
export type RhythmTapStatus = 'playing' | 'done';
export type RhythmTapEndedReason = '' | 'complete';
export type RhythmTapNoteStatus = 'pending' | 'active' | 'hit' | 'miss';

export interface ConfigRhythmTap {
  song: RhythmTapSong;
  difficulty: RhythmTapDifficulty;
}

export interface RhythmTapSongSpec {
  id: RhythmTapSong;
  name: string;
  subtitle: string;
  bpm: number;
  seed: number;
}

export interface RhythmTapDifficultySpec {
  id: RhythmTapDifficulty;
  name: string;
  hint: string;
  bars: number;
  density: number;
  holdChance: number;
  windows: TimingWindows;
  seedOffset: number;
}

export const RHYTHM_TAP_SONGS: Record<RhythmTapSong, RhythmTapSongSpec> = {
  dawn: { id: 'dawn', name: '晨光', subtitle: '轻快慢板 · 92 BPM', bpm: 92, seed: 1101 },
  tide: { id: 'tide', name: '潮汐', subtitle: '均衡律动 · 104 BPM', bpm: 104, seed: 1207 },
  spark: { id: 'spark', name: '星火', subtitle: '高速冲刺 · 118 BPM', bpm: 118, seed: 1319 },
};

export const RHYTHM_TAP_DIFFS: Record<RhythmTapDifficulty, RhythmTapDifficultySpec> = {
  easy: {
    id: 'easy',
    name: '轻松',
    hint: '4 轨 · 8 小节 · 宽松判定',
    bars: 8,
    density: 0.52,
    holdChance: 0.08,
    windows: { perfect: 70, good: 130, ok: 200 },
    seedOffset: 11,
  },
  normal: {
    id: 'normal',
    name: '标准',
    hint: '4 轨 · 9 小节 · 标准判定',
    bars: 9,
    density: 0.68,
    holdChance: 0.14,
    windows: DEFAULT_WINDOWS,
    seedOffset: 23,
  },
  hard: {
    id: 'hard',
    name: '挑战',
    hint: '4 轨 · 10 小节 · 严格判定',
    bars: 10,
    density: 0.82,
    holdChance: 0.2,
    windows: { perfect: 45, good: 90, ok: 145 },
    seedOffset: 37,
  },
};

export const RHYTHM_TAP_LANES = 4;
export const RHYTHM_TAP_LANE_KEYS: readonly string[] = ['A', 'S', 'D', 'F'];
export const RHYTHM_TAP_LANE_ARROWS: readonly string[] = ['←', '↓', '↑', '→'];
export const RHYTHM_TAP_LEAD_IN_MS = 3000;
export const RHYTHM_TAP_TAIL_MS = 1400;
export const RHYTHM_TAP_TAP_BASE = 100;
export const RHYTHM_TAP_HOLD_BASE = 160;

export const RHYTHM_TAP_GRADE_LABEL: Record<TimingGrade, string> = GRADE_LABEL;
export const RHYTHM_TAP_RANK_LABEL: Record<RhythmRank, string> = {
  S: 'S · 天籁',
  A: 'A · 优秀',
  B: 'B · 合格',
  C: 'C · 继续练习',
};

export interface RhythmTapNote {
  id: number;
  lane: number;
  atMs: number;
  kind: 'tap' | 'hold';
  durationMs: number;
  status: RhythmTapNoteStatus;
  grade: TimingGrade | '';
  offsetMs: number;
}

export interface ActiveHold {
  noteId: number;
  lane: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  pressGrade: TimingGrade;
  pressOffsetMs: number;
}

export interface StateRhythmTap {
  seed: number;
  rngState: number;
  song: RhythmTapSong;
  difficulty: RhythmTapDifficulty;
  lanes: number;
  windows: TimingWindows;
  bpm: number;
  leadInMs: number;
  durationMs: number;
  finishAtMs: number;
  timeMs: number;
  notes: RhythmTapNote[];
  totalNotes: number;
  judged: number;
  activeHolds: ActiveHold[];
  laneHeld: boolean[];
  accuracy: AccuracyState;
  combo: ComboState;
  score: number;
  status: RhythmTapStatus;
  endedReason: RhythmTapEndedReason;
  lastEvent: string;
  lastNoteId: number;
  lastLane: number;
  lastGrade: TimingGrade | '';
  lastOffsetMs: number;
  lastPoints: number;
  lastAuto: number;
}

export type RhythmTapCommand =
  | { type: 'tick'; ms: number }
  | { type: 'press'; lane: number }
  | { type: 'release'; lane: number };

export type RhythmTapEvent =
  | { type: 'hit'; noteId: number; lane: number; grade: TimingGrade; offsetMs: number; points: number; combo: number; kind: 'tap' | 'hold' }
  | { type: 'hold-start'; noteId: number; lane: number; grade: TimingGrade; offsetMs: number }
  | { type: 'hold-end'; noteId: number; lane: number; grade: TimingGrade; offsetMs: number; points: number; combo: number }
  | { type: 'miss'; noteId: number; lane: number; auto: boolean; timeMs: number }
  | { type: 'empty'; lane: number }
  | { type: 'done'; score: number; rank: RhythmRank; accuracy: number; maxCombo: number; fullCombo: boolean; allPerfect: boolean }
  | { type: 'invalid'; reason: string };

export interface RhythmTapResult {
  state: StateRhythmTap;
  events: RhythmTapEvent[];
}

export function normalizeConfigRhythmTap(raw?: { song?: unknown; difficulty?: unknown } | null): ConfigRhythmTap {
  const songRaw = typeof raw?.song === 'string' ? raw.song : '';
  const song: RhythmTapSong = songRaw === 'tide' || songRaw === 'spark' ? songRaw : 'dawn';
  const diffRaw = typeof raw?.difficulty === 'string' ? raw.difficulty : '';
  const difficulty: RhythmTapDifficulty = diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'normal';
  return { song, difficulty };
}

export function rhythmTapSignature(state: Pick<StateRhythmTap, 'song' | 'difficulty' | 'totalNotes'>): string {
  return `${state.song}:${state.difficulty}:${state.totalNotes}`;
}

/** 谱面（纯函数，给定曲目与难度永远相同）。 */
export function rhythmTapChartFor(song: RhythmTapSong, difficulty: RhythmTapDifficulty) {
  const songSpec = RHYTHM_TAP_SONGS[song];
  const diff = RHYTHM_TAP_DIFFS[difficulty];
  return buildRhythmChart({
    bpm: songSpec.bpm,
    bars: diff.bars,
    lanes: RHYTHM_TAP_LANES,
    density: diff.density,
    holdChance: diff.holdChance,
    leadInMs: RHYTHM_TAP_LEAD_IN_MS,
    tailMs: RHYTHM_TAP_TAIL_MS,
    seed: songSpec.seed + diff.seedOffset,
  });
}

export function createStateRhythmTap(raw?: { song?: unknown; difficulty?: unknown } | null): StateRhythmTap {
  const cfg = normalizeConfigRhythmTap(raw);
  const chart = rhythmTapChartFor(cfg.song, cfg.difficulty);
  const diff = RHYTHM_TAP_DIFFS[cfg.difficulty];
  const notes: RhythmTapNote[] = chart.notes.map((n) => ({
    id: n.id,
    lane: n.lane,
    atMs: n.atMs,
    kind: n.kind,
    durationMs: n.durationMs,
    status: 'pending',
    grade: '',
    offsetMs: 0,
  }));
  const endMs = chartEndMs(chart.notes);
  const finishAtMs = Math.max(chart.durationMs, endMs + 700);
  return {
    seed: chart.seed,
    rngState: chart.seed,
    song: cfg.song,
    difficulty: cfg.difficulty,
    lanes: chart.lanes,
    windows: { ...diff.windows },
    bpm: chart.bpm,
    leadInMs: chart.leadInMs,
    durationMs: finishAtMs,
    finishAtMs,
    timeMs: 0,
    notes,
    totalNotes: notes.length,
    judged: 0,
    activeHolds: [],
    laneHeld: [false, false, false, false],
    accuracy: createAccuracyState(notes.length),
    combo: createCombo(),
    score: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastNoteId: 0,
    lastLane: 0,
    lastGrade: '',
    lastOffsetMs: 0,
    lastPoints: 0,
    lastAuto: 0,
  };
}

function withNote(state: StateRhythmTap, noteId: number, patch: Partial<RhythmTapNote>): RhythmTapNote[] {
  return state.notes.map((n) => (n.id === noteId ? { ...n, ...patch } : n));
}

function finishNote(
  state: StateRhythmTap,
  noteId: number,
  lane: number,
  grade: TimingGrade,
  offsetMs: number,
  base: number,
  events: RhythmTapEvent[],
  kind: 'tap' | 'hold',
  holdEnd = false,
): StateRhythmTap {
  const accuracy = recordAccuracy(state.accuracy, grade, 1);
  const scored = applyGrade(state.combo, grade, base);
  const next: StateRhythmTap = {
    ...state,
    notes: withNote(state, noteId, { status: grade === 'miss' ? 'miss' : 'hit', grade, offsetMs }),
    judged: state.judged + 1,
    accuracy,
    combo: scored.state,
    score: scored.state.total,
    lastEvent: holdEnd ? 'hold-end' : 'hit',
    lastNoteId: noteId,
    lastLane: lane,
    lastGrade: grade,
    lastOffsetMs: Math.round(offsetMs),
    lastPoints: scored.gained,
    lastAuto: 0,
  };
  if (grade === 'miss') {
    next.lastEvent = 'miss';
    events.push({ type: 'miss', noteId, lane, auto: false, timeMs: state.timeMs });
  } else if (holdEnd) {
    events.push({ type: 'hold-end', noteId, lane, grade, offsetMs: Math.round(offsetMs), points: scored.gained, combo: scored.state.combo });
  } else {
    events.push({ type: 'hit', noteId, lane, grade, offsetMs: Math.round(offsetMs), points: scored.gained, combo: scored.state.combo, kind });
  }
  return next;
}

function maybeDone(state: StateRhythmTap, events: RhythmTapEvent[]): StateRhythmTap {
  if (state.status === 'done') return state;
  if (state.timeMs < state.finishAtMs) return state;
  if (state.judged < state.totalNotes || state.activeHolds.length > 0) return state;
  const accuracy = accuracyPercent(state.accuracy);
  const rank = accuracyRank(state.accuracy);
  const full = isFullCombo(state.accuracy);
  const perfect = isAllPerfect(state.accuracy);
  events.push({
    type: 'done',
    score: state.score,
    rank,
    accuracy,
    maxCombo: state.combo.best,
    fullCombo: full,
    allPerfect: perfect,
  });
  return {
    ...state,
    status: 'done',
    endedReason: 'complete',
    lastEvent: 'done',
    lastAuto: 0,
  };
}

function dispatchTick(state: StateRhythmTap, ms: number): RhythmTapResult {
  if (!Number.isFinite(ms) || ms <= 0) {
    return { state, events: [{ type: 'invalid', reason: 'tick' }] };
  }
  if (state.status === 'done') return { state, events: [] };
  const newTime = state.timeMs + ms;
  const events: RhythmTapEvent[] = [];
  let next: StateRhythmTap = { ...state, timeMs: newTime };
  const held = next.laneHeld.slice();
  let active = next.activeHolds.slice();

  // 1) Complete active holds that reached their scheduled end while still held.
  const remaining: ActiveHold[] = [];
  for (const h of active) {
    if (newTime >= h.endMs && held[h.lane]) {
      next = finishNote(next, h.noteId, h.lane, h.pressGrade, h.pressOffsetMs, RHYTHM_TAP_HOLD_BASE, events, 'hold', true);
    } else if (newTime >= h.endMs + next.windows.ok && !held[h.lane]) {
      next = finishNote(next, h.noteId, h.lane, 'miss', h.endMs - newTime, RHYTHM_TAP_HOLD_BASE, events, 'hold', true);
      next = { ...next, lastEvent: 'miss', lastAuto: 1 };
      events[events.length - 1] = { type: 'miss', noteId: h.noteId, lane: h.lane, auto: true, timeMs: newTime };
    } else {
      remaining.push(h);
    }
  }
  active = remaining;

  // 2) Auto-miss pending notes whose ok window has passed (in timeline order).
  const missedIds = new Set<number>();
  for (const n of next.notes) {
    if (n.status !== 'pending') continue;
    if (newTime > n.atMs + next.windows.ok) {
      next = finishNote(next, n.id, n.lane, 'miss', newTime - n.atMs, n.kind === 'hold' ? RHYTHM_TAP_HOLD_BASE : RHYTHM_TAP_TAP_BASE, events, n.kind);
      next = { ...next, lastEvent: 'miss', lastAuto: 1 };
      events[events.length - 1] = { type: 'miss', noteId: n.id, lane: n.lane, auto: true, timeMs: newTime };
      missedIds.add(n.id);
    }
  }
  if (missedIds.size > 0) {
    active = active.filter((h) => !missedIds.has(h.noteId));
  }

  next = { ...next, activeHolds: active, laneHeld: held };
  next = maybeDone(next, events);
  return { state: next, events };
}

function dispatchPress(state: StateRhythmTap, lane: number): RhythmTapResult {
  if (!Number.isInteger(lane) || lane < 0 || lane >= state.lanes) {
    return { state, events: [{ type: 'invalid', reason: 'lane' }] };
  }
  if (state.status === 'done') return { state, events: [{ type: 'invalid', reason: 'done' }] };
  if (state.laneHeld[lane]) return { state, events: [{ type: 'empty', lane }] };
  const held = state.laneHeld.slice();
  held[lane] = true;

  // Pick the unjudged note in this lane with the smallest absolute offset within the ok window.
  let candidate: RhythmTapNote | null = null;
  let bestAbs = Number.POSITIVE_INFINITY;
  for (const n of state.notes) {
    if (n.lane !== lane || n.status !== 'pending') continue;
    const offset = state.timeMs - n.atMs;
    if (offset < -state.windows.ok || offset > state.windows.ok) continue;
    const abs = Math.abs(offset);
    if (abs < bestAbs) {
      bestAbs = abs;
      candidate = n;
    }
  }
  if (!candidate) {
    return {
      state: { ...state, laneHeld: held, lastEvent: 'empty', lastAuto: 0 },
      events: [{ type: 'empty', lane }],
    };
  }
  const judged = judgeTap(state.timeMs, candidate.atMs, state.windows);
  const grade = judged.grade;
  if (candidate.kind === 'tap') {
    const next = finishNote({ ...state, laneHeld: held }, candidate.id, lane, grade, judged.offsetMs, RHYTHM_TAP_TAP_BASE, [], 'tap');
    return { state: next, events: lastEventOf(next, candidate.id, lane, grade, judged.offsetMs, next.lastPoints, next.combo.combo, 'tap') };
  }
  // Hold starts now and is graded when it reaches its end (or on early release).
  const note: Partial<RhythmTapNote> = { status: 'active', grade, offsetMs: Math.round(judged.offsetMs) };
  const activeHold: ActiveHold = {
    noteId: candidate.id,
    lane,
    startMs: candidate.atMs,
    endMs: candidate.atMs + candidate.durationMs,
    durationMs: candidate.durationMs,
    pressGrade: grade,
    pressOffsetMs: judged.offsetMs,
  };
  return {
    state: {
      ...state,
      laneHeld: held,
      notes: withNote(state, candidate.id, note),
      activeHolds: [...state.activeHolds, activeHold],
      lastEvent: 'hold-start',
      lastNoteId: candidate.id,
      lastLane: lane,
      lastGrade: grade,
      lastOffsetMs: Math.round(judged.offsetMs),
      lastPoints: 0,
      lastAuto: 0,
    },
    events: [{ type: 'hold-start', noteId: candidate.id, lane, grade, offsetMs: Math.round(judged.offsetMs) }],
  };
}

function lastEventOf(
  after: StateRhythmTap,
  noteId: number,
  lane: number,
  grade: TimingGrade,
  offsetMs: number,
  points: number,
  combo: number,
  kind: 'tap' | 'hold',
): RhythmTapEvent[] {
  if (grade === 'miss') return [{ type: 'miss', noteId, lane, auto: false, timeMs: after.timeMs }];
  return [{ type: 'hit', noteId, lane, grade, offsetMs: Math.round(offsetMs), points, combo, kind }];
}

function dispatchRelease(state: StateRhythmTap, lane: number): RhythmTapResult {
  if (!Number.isInteger(lane) || lane < 0 || lane >= state.lanes) {
    return { state, events: [{ type: 'invalid', reason: 'lane' }] };
  }
  if (state.status === 'done') return { state, events: [{ type: 'invalid', reason: 'done' }] };
  if (!state.laneHeld[lane]) return { state, events: [] };
  const held = state.laneHeld.slice();
  held[lane] = false;
  const active = state.activeHolds.find((h) => h.lane === lane);
  if (!active) {
    return { state: { ...state, laneHeld: held, lastAuto: 0 }, events: [] };
  }
  const release = judgeHoldRelease(state.timeMs, active.endMs, active.durationMs, state.windows);
  const grade = worseGrade(active.pressGrade, release.grade);
  const events: RhythmTapEvent[] = [];
  const next = finishNote(
    { ...state, laneHeld: held, activeHolds: state.activeHolds.filter((h) => h.noteId !== active.noteId) },
    active.noteId,
    lane,
    grade,
    release.offsetMs,
    RHYTHM_TAP_HOLD_BASE,
    events,
    'hold',
    true,
  );
  // finishNote already emitted hold-end or miss; normalise its event list to the hold-end/miss shape.
  return { state: next, events };
}

export function dispatchRhythmTap(state: StateRhythmTap, cmd: RhythmTapCommand): RhythmTapResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'tick':
      return dispatchTick(state, cmd.ms);
    case 'press':
      return dispatchPress(state, cmd.lane);
    case 'release':
      return dispatchRelease(state, cmd.lane);
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export interface RhythmTapSummary {
  score: number;
  accuracy: number;
  rank: RhythmRank;
  maxCombo: number;
  fullCombo: boolean;
  allPerfect: boolean;
  counts: AccuracyState['counts'];
  judged: number;
  totalNotes: number;
  progress: number;
  holdCount: number;
  tapCount: number;
}

export function rhythmTapSummary(state: StateRhythmTap): RhythmTapSummary {
  return {
    score: state.score,
    accuracy: accuracyPercent(state.accuracy),
    rank: accuracyRank(state.accuracy),
    maxCombo: state.combo.best,
    fullCombo: isFullCombo(state.accuracy),
    allPerfect: isAllPerfect(state.accuracy),
    counts: state.accuracy.counts,
    judged: state.judged,
    totalNotes: state.totalNotes,
    progress: state.durationMs > 0 ? Math.max(0, Math.min(1, state.timeMs / state.durationMs)) : 0,
    holdCount: state.notes.filter((n) => n.kind === 'hold').length,
    tapCount: state.notes.filter((n) => n.kind === 'tap').length,
  };
}

/** 供渲染层判断当前长按进度（找不到 active hold 时返回 0）。 */
export function activeHoldProgress(state: StateRhythmTap, noteId: number): number {
  const h = state.activeHolds.find((x) => x.noteId === noteId);
  if (!h) return 0;
  if (h.endMs <= h.startMs) return 1;
  return Math.max(0, Math.min(1, (state.timeMs - h.startMs) / (h.endMs - h.startMs)));
}

/** 判定窗口上限（给 UI 画判定线收缩提示用）。 */
export function rhythmTapGradeQuality(grade: TimingGrade): number {
  return gradeQuality(grade);
}

export function rhythmTapJudgeOffset(offsetMs: number, windows: TimingWindows = DEFAULT_WINDOWS): TimingGrade {
  return judgeOffset(offsetMs, windows);
}