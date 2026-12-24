/**
 * @games/kernel-rhythm-tiles — 下落音游内核（0.32.0）
 *
 * 三首原创曲目（极光漫游 / 脉冲街区 / 火箭跑道）× 三档流速（舒缓 / 标准 / 疾速）
 * × 两种模式（练习 / 挑战）。四轨下落式音符，支持长按与双押同步音符。
 * 与 rhythm-tap 的区别：流速会改变音符从顶部滑到判定线的时长；挑战模式有三颗心，
 * 漏接扣心并可能提前结束；曲谱使用 @games/timing 新增的 chordChance 生成双押。
 */
import {
  DEFAULT_WINDOWS,
  accuracyPercent,
  accuracyRank,
  buildRhythmChart,
  chartEndMs,
  createAccuracyState,
  judgeHoldRelease,
  judgeTap,
  recordAccuracy,
  worseGrade,
  type AccuracyState,
  type RhythmNote,
  type RhythmRank,
  type TimingGrade,
  type TimingWindows,
} from '@games/timing';

export type TilesSong = 'aurora' | 'pulse' | 'rocket';
export type TilesSpeed = 'relaxed' | 'standard' | 'turbo';
export type TilesMode = 'practice' | 'challenge';
export type TilesNoteStatus = 'pending' | 'holding' | 'done' | 'missed';
export type TilesPhase = 'playing' | 'done';

export interface ConfigRhythmTiles {
  song: TilesSong;
  speed: TilesSpeed;
  mode: TilesMode;
}

export interface TilesSongSpec {
  id: TilesSong;
  name: string;
  subtitle: string;
  bpm: number;
  bars: number;
  density: number;
  holdChance: number;
  chordChance: number;
  seed: number;
  music: string;
}

export interface TilesSpeedSpec {
  id: TilesSpeed;
  name: string;
  travelMs: number;
  scoreMultiplier: number;
  windowScale: number;
}

export interface TilesModeSpec {
  id: TilesMode;
  name: string;
  subtitle: string;
  failOnMiss: boolean;
  scoreMultiplier: number;
}

export interface TilesNote extends RhythmNote {
  status: TilesNoteStatus;
  grade: TimingGrade | null;
  awarded: number;
}

export interface TilesActiveHold {
  noteId: number;
  lane: number;
  startMs: number;
  endMs: number;
  startGrade: TimingGrade;
}

export interface StateRhythmTiles {
  seed: number;
  song: TilesSong;
  speed: TilesSpeed;
  mode: TilesMode;
  phase: TilesPhase;
  endedReason: string;
  timeMs: number;
  travelMs: number;
  windows: TimingWindows;
  notes: TilesNote[];
  held: boolean[];
  activeHolds: TilesActiveHold[];
  combo: number;
  maxCombo: number;
  score: number;
  hearts: number;
  maxHearts: number;
  counts: Record<TimingGrade, number>;
  strayTaps: number;
  accuracy: AccuracyState;
  accuracyPct: number;
  lastEvent: string;
  lastGrade: TimingGrade | null;
  lastPoints: number;
  lastCombo: number;
  endAtMs: number;
}

export type TilesCommand =
  | { type: 'tick'; ms: number }
  | { type: 'press'; lane: number }
  | { type: 'release'; lane: number };

export type TilesEvent =
  | { type: 'tap'; noteId: number; lane: number; grade: TimingGrade; points: number; combo: number }
  | { type: 'hold-start'; noteId: number; lane: number; grade: TimingGrade }
  | { type: 'hold-end'; noteId: number; lane: number; grade: TimingGrade; points: number; combo: number }
  | { type: 'miss'; noteId: number; lane: number; hearts: number }
  | { type: 'stray'; lane: number }
  | { type: 'heart'; hearts: number }
  | { type: 'done'; cleared: boolean; reason: string; score: number; rank: RhythmRank }
  | { type: 'invalid'; reason: string };

export interface TilesResult {
  state: StateRhythmTiles;
  events: TilesEvent[];
}

export interface TilesSummary {
  score: number;
  maxCombo: number;
  accuracy: number;
  rank: RhythmRank;
  counts: Record<TimingGrade, number>;
  fullCombo: boolean;
  allPerfect: boolean;
  cleared: boolean;
  endedReason: string;
  noteCount: number;
  hearts: number;
}

export const TILES_LANES = 4;
export const TILES_MAX_HEARTS = 3;
export const TILES_LANE_LABELS = ['D', 'F', 'J', 'K'] as const;
export const TILES_LANE_ARROWS = ['⇦', '⇩', '⇧', '⇨'] as const;
export const TILES_COUNT_LABELS: Record<TimingGrade, string> = {
  perfect: '完美',
  good: '很好',
  ok: '还行',
  miss: '漏接',
};

export const TILES_SONGS: Record<TilesSong, TilesSongSpec> = {
  aurora: {
    id: 'aurora',
    name: '极光漫游',
    subtitle: '88 BPM · 长条与星点',
    bpm: 88,
    bars: 10,
    density: 0.55,
    holdChance: 0.16,
    chordChance: 0.05,
    seed: 8101,
    music: 'calm',
  },
  pulse: {
    id: 'pulse',
    name: '脉冲街区',
    subtitle: '112 BPM · 双押开始出现',
    bpm: 112,
    bars: 10,
    density: 0.72,
    holdChance: 0.14,
    chordChance: 0.12,
    seed: 8209,
    music: 'upbeat',
  },
  rocket: {
    id: 'rocket',
    name: '火箭跑道',
    subtitle: '132 BPM · 疾速连打',
    bpm: 132,
    bars: 10,
    density: 0.86,
    holdChance: 0.12,
    chordChance: 0.18,
    seed: 8317,
    music: 'drive',
  },
};

export const TILES_SPEEDS: Record<TilesSpeed, TilesSpeedSpec> = {
  relaxed: { id: 'relaxed', name: '舒缓', travelMs: 1500, scoreMultiplier: 1, windowScale: 1.15 },
  standard: { id: 'standard', name: '标准', travelMs: 1120, scoreMultiplier: 1.15, windowScale: 1 },
  turbo: { id: 'turbo', name: '疾速', travelMs: 840, scoreMultiplier: 1.32, windowScale: 0.9 },
};

export const TILES_MODES: Record<TilesMode, TilesModeSpec> = {
  practice: { id: 'practice', name: '练习', subtitle: '不漏心，完整跑完整首曲子', failOnMiss: false, scoreMultiplier: 1 },
  challenge: { id: 'challenge', name: '挑战', subtitle: '三颗心，漏接扣心，归零提前结束', failOnMiss: true, scoreMultiplier: 1.1 },
};

const SONG_IDS: readonly TilesSong[] = ['aurora', 'pulse', 'rocket'];
const SPEED_IDS: readonly TilesSpeed[] = ['relaxed', 'standard', 'turbo'];

export function normalizeConfigRhythmTiles(
  raw?: { song?: unknown; speed?: unknown; mode?: unknown } | null,
): ConfigRhythmTiles {
  const song: TilesSong =
    typeof raw?.song === 'string' && (SONG_IDS as readonly string[]).includes(raw.song) ? (raw.song as TilesSong) : 'aurora';
  const speed: TilesSpeed =
    typeof raw?.speed === 'string' && (SPEED_IDS as readonly string[]).includes(raw.speed) ? (raw.speed as TilesSpeed) : 'standard';
  const mode: TilesMode = raw?.mode === 'challenge' ? 'challenge' : 'practice';
  return { song, speed, mode };
}

export function rhythmTilesSignature(state: Pick<StateRhythmTiles, 'song' | 'speed' | 'mode'>): string {
  return `${state.song}:${state.speed}:${state.mode}`;
}

function windowsFor(scale: number): TimingWindows {
  return {
    perfect: Math.round(DEFAULT_WINDOWS.perfect * scale),
    good: Math.round(DEFAULT_WINDOWS.good * scale),
    ok: Math.round(DEFAULT_WINDOWS.ok * scale),
  };
}

function buildNotes(song: TilesSong): RhythmNote[] {
  const spec = TILES_SONGS[song];
  return buildRhythmChart({
    seed: spec.seed,
    bpm: spec.bpm,
    bars: spec.bars,
    lanes: TILES_LANES,
    density: spec.density,
    holdChance: spec.holdChance,
    chordChance: spec.chordChance,
    leadInMs: 1800,
    tailMs: 1400,
  }).notes;
}

export function rhythmTilesChart(song: TilesSong): RhythmNote[] {
  return buildNotes(song);
}

export function createStateRhythmTiles(seed: number, raw?: Partial<ConfigRhythmTiles> | null): StateRhythmTiles {
  const cfg = normalizeConfigRhythmTiles(raw);
  const songSpec = TILES_SONGS[cfg.song];
  const speedSpec = TILES_SPEEDS[cfg.speed];
  const modeSpec = TILES_MODES[cfg.mode];
  const notes: TilesNote[] = buildNotes(cfg.song).map((n) => ({
    ...n,
    status: 'pending',
    grade: null,
    awarded: 0,
  }));
  const total = notes.length;
  const lastEnd = chartEndMs(notes);
  return {
    seed: ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ songSpec.seed) >>> 0,
    song: cfg.song,
    speed: cfg.speed,
    mode: cfg.mode,
    phase: 'playing',
    endedReason: '',
    timeMs: 0,
    travelMs: speedSpec.travelMs,
    windows: windowsFor(speedSpec.windowScale),
    notes,
    held: new Array<boolean>(TILES_LANES).fill(false),
    activeHolds: [],
    combo: 0,
    maxCombo: 0,
    score: 0,
    hearts: modeSpec.failOnMiss ? TILES_MAX_HEARTS : TILES_MAX_HEARTS,
    maxHearts: TILES_MAX_HEARTS,
    counts: { perfect: 0, good: 0, ok: 0, miss: 0 },
    strayTaps: 0,
    accuracy: createAccuracyState(total),
    accuracyPct: 0,
    lastEvent: '',
    lastGrade: null,
    lastPoints: 0,
    lastCombo: 0,
    endAtMs: lastEnd + 900,
  };
}

function speedMultiplier(state: StateRhythmTiles): number {
  return TILES_SPEEDS[state.speed].scoreMultiplier * TILES_MODES[state.mode].scoreMultiplier;
}

function comboFactor(combo: number): number {
  return 1 + Math.min(1, Math.max(0, combo) * 0.02);
}

function roundScore(v: number): number {
  return Math.max(0, Math.round(v));
}

function registerGrade(
  state: StateRhythmTiles,
  grade: TimingGrade,
  basePoints: number,
  preCombo: number,
): { score: number; points: number; combo: number; maxCombo: number; counts: Record<TimingGrade, number>; accuracy: AccuracyState; accuracyPct: number } {
  const counts = { ...state.counts, [grade]: state.counts[grade] + 1 };
  const accuracy = recordAccuracy(state.accuracy, grade);
  const accuracyPct = accuracyPercent(accuracy);
  if (grade === 'miss') {
    return { score: state.score, points: 0, combo: 0, maxCombo: state.maxCombo, counts, accuracy, accuracyPct };
  }
  const combo = preCombo + 1;
  const gradeMult = grade === 'perfect' ? 1 : grade === 'good' ? 0.8 : 0.5;
  const points = roundScore(basePoints * gradeMult * comboFactor(combo) * speedMultiplier(state));
  return {
    score: state.score + points,
    points,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    counts,
    accuracy,
    accuracyPct,
  };
}

function loseHeart(state: StateRhythmTiles, events: TilesEvent[]): StateRhythmTiles {
  if (!TILES_MODES[state.mode].failOnMiss) return state;
  const hearts = Math.max(0, state.hearts - 1);
  events.push({ type: 'heart', hearts });
  return { ...state, hearts };
}

function finishDone(state: StateRhythmTiles, cleared: boolean, reason: string, events: TilesEvent[]): StateRhythmTiles {
  const rank = accuracyRank(state.accuracy);
  const next: StateRhythmTiles = {
    ...state,
    phase: 'done',
    endedReason: reason,
    activeHolds: [],
    held: new Array<boolean>(TILES_LANES).fill(false),
    lastEvent: 'done',
  };
  events.push({ type: 'done', cleared, reason, score: next.score, rank });
  return next;
}

function completeHold(state: StateRhythmTiles, hold: TilesActiveHold, releaseMs: number, events: TilesEvent[]): StateRhythmTiles {
  const noteIndex = state.notes.findIndex((n) => n.id === hold.noteId);
  const note = noteIndex >= 0 ? state.notes[noteIndex] : undefined;
  if (!note) return state;
  let releaseGrade: TimingGrade;
  if (releaseMs >= hold.endMs - 1) {
    releaseGrade = 'perfect';
  } else {
    releaseGrade = judgeHoldRelease(releaseMs, hold.endMs, note.durationMs, state.windows).grade;
  }
  const finalGrade = worseGrade(hold.startGrade, releaseGrade);
  const preCombo = state.combo;
  const reg = registerGrade(state, finalGrade, 160, preCombo);
  let next: StateRhythmTiles = {
    ...state,
    notes: state.notes.map((n, i) =>
      i === noteIndex ? { ...n, status: finalGrade === 'miss' ? 'missed' : 'done', grade: finalGrade, awarded: reg.points } : n,
    ),
    activeHolds: state.activeHolds.filter((h) => h.noteId !== hold.noteId),
    // 长条完成即释放该轨（即使按键仍按住），避免后续音符被锁死。
    held: state.held.map((h, i) => (i === hold.lane ? false : h)),
    combo: reg.combo,
    maxCombo: reg.maxCombo,
    score: reg.score,
    counts: reg.counts,
    accuracy: reg.accuracy,
    accuracyPct: reg.accuracyPct,
    lastEvent: 'hold-end',
    lastGrade: finalGrade,
    lastPoints: reg.points,
    lastCombo: reg.combo,
  };
  events.push({ type: 'hold-end', noteId: hold.noteId, lane: hold.lane, grade: finalGrade, points: reg.points, combo: reg.combo });
  if (finalGrade === 'miss') {
    next = loseHeart(next, events);
    if (next.hearts <= 0) next = finishDone(next, false, 'no-hearts', events);
  }
  return next;
}

function pressLane(state: StateRhythmTiles, lane: number, events: TilesEvent[]): StateRhythmTiles {
  if (state.phase !== 'playing') return state;
  if (!state.held[lane]) {
    // 若该轨已有长条正在按住，重复按下忽略；否则先吃掉最接近判定线的待判音符。
    const candidate = state.notes
      .filter((n) => n.lane === lane && n.status === 'pending')
      .sort((a, b) => a.atMs - b.atMs)[0];
    let next: StateRhythmTiles = { ...state, held: state.held.map((h, i) => (i === lane ? true : h)) };
    if (!candidate) {
      next = { ...next, strayTaps: state.strayTaps + 1, combo: 0, lastEvent: 'stray', lastGrade: null, lastPoints: 0, lastCombo: 0 };
      events.push({ type: 'stray', lane });
      return next;
    }
    const judge = judgeTap(state.timeMs, candidate.atMs, state.windows);
    if (judge.grade === 'miss') {
      next = { ...next, strayTaps: state.strayTaps + 1, combo: 0, lastEvent: 'stray', lastGrade: null, lastPoints: 0, lastCombo: 0 };
      events.push({ type: 'stray', lane });
      return next;
    }
    if (candidate.kind === 'hold') {
      const hold: TilesActiveHold = {
        noteId: candidate.id,
        lane,
        startMs: candidate.atMs,
        endMs: candidate.atMs + candidate.durationMs,
        startGrade: judge.grade,
      };
      next = {
        ...next,
        notes: next.notes.map((n) => (n.id === candidate.id ? { ...n, status: 'holding', grade: judge.grade } : n)),
        activeHolds: [...next.activeHolds, hold],
        lastEvent: 'hold-start',
        lastGrade: judge.grade,
        lastPoints: 0,
        lastCombo: next.combo,
      };
      events.push({ type: 'hold-start', noteId: candidate.id, lane, grade: judge.grade });
      return next;
    }
    const reg = registerGrade(next, judge.grade, 100, next.combo);
    next = {
      ...next,
      notes: next.notes.map((n) =>
        n.id === candidate.id ? { ...n, status: 'done', grade: judge.grade, awarded: reg.points } : n,
      ),
      combo: reg.combo,
      maxCombo: reg.maxCombo,
      score: reg.score,
      counts: reg.counts,
      accuracy: reg.accuracy,
      accuracyPct: reg.accuracyPct,
      lastEvent: 'tap',
      lastGrade: judge.grade,
      lastPoints: reg.points,
      lastCombo: reg.combo,
    };
    events.push({ type: 'tap', noteId: candidate.id, lane, grade: judge.grade, points: reg.points, combo: reg.combo });
    return next;
  }
  return state;
}

function releaseLane(state: StateRhythmTiles, lane: number, events: TilesEvent[]): StateRhythmTiles {
  if (state.phase !== 'playing') return state;
  if (!state.held[lane]) return state;
  let next: StateRhythmTiles = { ...state, held: state.held.map((h, i) => (i === lane ? false : h)) };
  const hold = next.activeHolds.find((h) => h.lane === lane);
  if (hold) next = completeHold(next, hold, next.timeMs, events);
  return next;
}

function autoMiss(state: StateRhythmTiles, noteId: number, events: TilesEvent[]): StateRhythmTiles {
  const idx = state.notes.findIndex((n) => n.id === noteId);
  const note = idx >= 0 ? state.notes[idx] : undefined;
  if (!note || note.status !== 'pending') return state;
  const reg = registerGrade(state, 'miss', 0, state.combo);
  let next: StateRhythmTiles = {
    ...state,
    notes: state.notes.map((n, i) => (i === idx ? { ...n, status: 'missed', grade: 'miss', awarded: 0 } : n)),
    combo: 0,
    counts: reg.counts,
    accuracy: reg.accuracy,
    accuracyPct: reg.accuracyPct,
    lastEvent: 'miss',
    lastGrade: 'miss',
    lastPoints: 0,
    lastCombo: 0,
  };
  events.push({ type: 'miss', noteId: note.id, lane: note.lane, hearts: next.hearts });
  next = loseHeart(next, events);
  if (next.hearts <= 0) next = finishDone(next, false, 'no-hearts', events);
  return next;
}

function tickState(state: StateRhythmTiles, ms: number, events: TilesEvent[]): StateRhythmTiles {
  if (state.phase !== 'playing') return state;
  let next: StateRhythmTiles = { ...state, timeMs: state.timeMs + ms };

  // 长按到达尾部自动完成。
  for (const hold of [...next.activeHolds]) {
    if (next.timeMs >= hold.endMs) {
      next = completeHold(next, hold, hold.endMs, events);
      if (next.phase !== 'playing') return next;
    }
  }

  // 超过 ok 窗口仍未处理的音符自动判漏。
  const expired = next.notes.filter((n) => n.status === 'pending' && next.timeMs > n.atMs + next.windows.ok);
  for (const n of expired) {
    next = autoMiss(next, n.id, events);
    if (next.phase !== 'playing') return next;
  }

  // 所有音符处理完并越过曲尾 → 完整跑完。
  const unresolved = next.notes.some((n) => n.status === 'pending' || n.status === 'holding');
  if (!unresolved && next.timeMs >= next.endAtMs) {
    return finishDone(next, true, 'complete', events);
  }
  return next;
}

export function dispatchRhythmTiles(state: StateRhythmTiles, cmd: TilesCommand): TilesResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  const events: TilesEvent[] = [];
  switch (cmd.type) {
    case 'tick': {
      if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
      return { state: tickState(state, cmd.ms, events), events };
    }
    case 'press': {
      if (!Number.isInteger(cmd.lane) || cmd.lane < 0 || cmd.lane >= TILES_LANES) {
        return { state, events: [{ type: 'invalid', reason: 'lane' }] };
      }
      return { state: pressLane(state, cmd.lane, events), events };
    }
    case 'release': {
      if (!Number.isInteger(cmd.lane) || cmd.lane < 0 || cmd.lane >= TILES_LANES) {
        return { state, events: [{ type: 'invalid', reason: 'lane' }] };
      }
      return { state: releaseLane(state, cmd.lane, events), events };
    }
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export function rhythmTilesSummary(state: StateRhythmTiles): TilesSummary {
  const cleared = state.phase === 'done' && state.endedReason === 'complete';
  const judged = state.counts.perfect + state.counts.good + state.counts.ok + state.counts.miss;
  const fullCombo = cleared && state.counts.miss === 0 && judged === state.notes.length;
  const allPerfect = cleared && judged === state.notes.length && state.counts.perfect === judged;
  return {
    score: state.score,
    maxCombo: state.maxCombo,
    accuracy: Math.round(state.accuracyPct * 10) / 10,
    rank: accuracyRank(state.accuracy),
    counts: { ...state.counts },
    fullCombo,
    allPerfect,
    cleared,
    endedReason: state.endedReason,
    noteCount: state.notes.length,
    hearts: state.hearts,
  };
}

/** 供界面计算进度（0..1）：从第一颗音符生成到曲尾。 */
export function rhythmTilesProgress(state: StateRhythmTiles): number {
  const firstSpawn = Math.max(0, (state.notes[0]?.atMs ?? state.endAtMs) - state.travelMs);
  const span = Math.max(1, state.endAtMs - firstSpawn);
  return Math.max(0, Math.min(1, (state.timeMs - firstSpawn) / span));
}