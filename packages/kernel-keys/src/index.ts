/**
 * kernel-keys — four-lane falling-note rhythm kernel.
 *
 * Charts are original procedural lane patterns (no external melodies or lyrics); the app maps
 * lanes to a major-pentatonic scale for its own tones. Timing grades mirror @games/timing
 * windows (perfect 55 ms, good 110 ms, ok 170 ms). Zero runtime dependencies, no DOM.
 */

export type KeysTrackId = 'dawn' | 'starlight' | 'breeze';
export type KeysSpeed = 'slow' | 'normal' | 'fast';
export type KeysGrade = 'perfect' | 'good' | 'ok' | 'miss';
export type KeysStatus = 'ready' | 'playing' | 'over';

export interface KeysConfig {
  track: KeysTrackId;
  speed: KeysSpeed;
}

export interface KeysNote {
  id: number;
  lane: number;
  timeMs: number;
  judged: boolean;
  grade: KeysGrade | null;
  offsetMs: number;
}

export interface KeysCounts {
  perfect: number;
  good: number;
  ok: number;
  miss: number;
}

export interface StateKeys {
  config: KeysConfig;
  track: KeysTrackId;
  speed: KeysSpeed;
  status: KeysStatus;
  timeMs: number;
  notes: KeysNote[];
  nextMissIndex: number;
  totalNotes: number;
  resolved: number;
  score: number;
  combo: number;
  maxCombo: number;
  counts: KeysCounts;
  endMs: number;
  overEmitted: boolean;
  lastGrade: KeysGrade | null;
  lastOffsetMs: number;
}

export const KEYS_LANES = 4;
export const KEYS_LEAD_IN_MS = 1800;
export const KEYS_END_PAD_MS = 1500;
export const KEYS_PERFECT_MS = 55;
export const KEYS_GOOD_MS = 110;
export const KEYS_OK_MS = 170;
export const KEYS_LATE_MS = 185;
export const KEYS_BASE_POINTS: Record<Exclude<KeysGrade, 'miss'>, number> = {
  perfect: 100,
  good: 72,
  ok: 42,
};
export const KEYS_GRADE_LABEL: Record<KeysGrade, string> = {
  perfect: '完美',
  good: '不错',
  ok: '还行',
  miss: '漏拍',
};

export const KEYS_TRACKS: Record<KeysTrackId, { id: KeysTrackId; name: string; seed: number; bpm: number; notes: number; hint: string }> = {
  dawn: { id: 'dawn', name: '晨光', seed: 1021, bpm: 92, notes: 46, hint: '舒缓起步，单拍与半拍交替' },
  starlight: { id: 'starlight', name: '星夜', seed: 7331, bpm: 104, notes: 54, hint: '中速流动，跨轨小跳增多' },
  breeze: { id: 'breeze', name: '清风', seed: 9127, bpm: 118, notes: 62, hint: '明快短句，连续切轨' },
};

export const KEYS_SPEED_MULT: Record<KeysSpeed, number> = {
  slow: 1.32,
  normal: 1.0,
  fast: 0.78,
};
export const KEYS_SPEED_LABEL: Record<KeysSpeed, string> = {
  slow: '慢速',
  normal: '标准',
  fast: '快速',
};

export function normalizeConfigKeys(raw?: { track?: unknown; speed?: unknown } | null): KeysConfig {
  const t = raw?.track;
  const track: KeysTrackId = t === 'dawn' || t === 'breeze' ? t : 'starlight';
  const s = raw?.speed;
  const speed: KeysSpeed = s === 'slow' || s === 'fast' ? s : 'normal';
  return { track, speed };
}

function makeRng(seed: number): () => number {
  let value = (seed >>> 0) || 1;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/**
 * Builds an original chart from a seeded lane generator. Steps are eighth-note units; gaps
 * favour one unit with occasional two-unit breaths, and lane runs never repeat three times.
 */
export function buildKeysChart(track: KeysTrackId, speed: KeysSpeed): KeysNote[] {
  const meta = KEYS_TRACKS[track];
  const beatMs = (60000 / meta.bpm) * KEYS_SPEED_MULT[speed];
  const unitMs = beatMs / 2;
  const rng = makeRng(meta.seed);
  const notes: KeysNote[] = [];
  let unit = 0;
  let prevLane = -1;
  let prevPrevLane = -1;
  for (let i = 0; i < meta.notes; i++) {
    let lane = Math.floor(rng() * KEYS_LANES);
    const r = rng();
    if (lane === prevLane && lane === prevPrevLane) {
      lane = (lane + 1 + Math.floor(rng() * (KEYS_LANES - 1))) % KEYS_LANES;
    }
    // Every fourth note leans into a mirrored or stepped phrase for musical shape.
    if (i > 0 && i % 8 === 4) lane = KEYS_LANES - 1 - prevLane;
    if (i > 0 && i % 8 === 7) lane = (prevLane + 1) % KEYS_LANES;
    const timeMs = Math.round(KEYS_LEAD_IN_MS + unit * unitMs);
    notes.push({ id: i, lane, timeMs, judged: false, grade: null, offsetMs: 0 });
    prevPrevLane = prevLane;
    prevLane = lane;
    // Rhythmic spacing: mostly an eighth note, sometimes a quarter note; phrase ends breathe.
    let gap = r < 0.68 ? 1 : r < 0.92 ? 2 : 3;
    if (i % 8 === 7) gap = 2;
    unit += gap;
  }
  return notes;
}

export function keysEndMs(notes: readonly KeysNote[]): number {
  const last = notes.length ? (notes[notes.length - 1] as KeysNote).timeMs : KEYS_LEAD_IN_MS;
  return last + KEYS_END_PAD_MS;
}

export function createStateKeys(seedOrConfig?: unknown, rawConfig?: { track?: unknown; speed?: unknown } | null): StateKeys {
  void seedOrConfig;
  const config = normalizeConfigKeys(rawConfig);
  const notes = buildKeysChart(config.track, config.speed);
  return {
    config,
    track: config.track,
    speed: config.speed,
    status: 'ready',
    timeMs: 0,
    notes,
    nextMissIndex: 0,
    totalNotes: notes.length,
    resolved: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    counts: { perfect: 0, good: 0, ok: 0, miss: 0 },
    endMs: keysEndMs(notes),
    overEmitted: false,
    lastGrade: null,
    lastOffsetMs: 0,
  };
}

function cloneState(s: StateKeys): StateKeys {
  return {
    ...s,
    config: { ...s.config },
    notes: s.notes.map((n) => ({ ...n })),
    counts: { ...s.counts },
  };
}

export function keysJudgeOffset(absMs: number): KeysGrade {
  if (!Number.isFinite(absMs) || absMs > KEYS_OK_MS) return 'miss';
  if (absMs <= KEYS_PERFECT_MS) return 'perfect';
  if (absMs <= KEYS_GOOD_MS) return 'good';
  return 'ok';
}

/** Every ten combo adds +0.5x score, capped at 4x. */
export function keysMultiplier(combo: number): number {
  const c = Math.max(0, Math.floor(combo));
  return 1 + Math.min(3, Math.floor(c / 10) * 0.5);
}

export function keysAccuracy(counts: KeysCounts): number {
  const total = counts.perfect + counts.good + counts.ok + counts.miss;
  if (total <= 0) return 0;
  return (counts.perfect + counts.good * 0.72 + counts.ok * 0.42) / total;
}

export type KeysCommand = { type: 'start' } | { type: 'hit'; lane: number } | { type: 'tick'; dtMs: number };
export type KeysEvent =
  | { type: 'start'; firstNoteMs: number; endMs: number }
  | { type: 'hit'; noteId: number; lane: number; grade: Exclude<KeysGrade, 'miss'>; offsetMs: number; points: number; combo: number; multiplier: number }
  | { type: 'miss'; noteId: number | null; lane: number; stray: boolean }
  | { type: 'over'; score: number; maxCombo: number; accuracy: number; counts: KeysCounts; totalNotes: number };

export interface KeysStep {
  state: StateKeys;
  events: KeysEvent[];
}

function applyAutoMisses(state: StateKeys, events: KeysEvent[]): void {
  for (let i = state.nextMissIndex; i < state.notes.length; i++) {
    const note = state.notes[i] as KeysNote;
    if (note.judged) continue;
    if (state.timeMs - note.timeMs > KEYS_LATE_MS) {
      note.judged = true;
      note.grade = 'miss';
      note.offsetMs = state.timeMs - note.timeMs;
      state.nextMissIndex = i + 1;
      state.resolved += 1;
      state.counts.miss += 1;
      state.combo = 0;
      state.lastGrade = 'miss';
      state.lastOffsetMs = note.offsetMs;
      events.push({ type: 'miss', noteId: note.id, lane: note.lane, stray: false });
    } else {
      break;
    }
  }
}

function finishIfDone(state: StateKeys, events: KeysEvent[]): void {
  if (state.status !== 'playing' || state.overEmitted) return;
  if (state.timeMs >= state.endMs && state.resolved >= state.totalNotes) {
    state.overEmitted = true;
    state.status = 'over';
    events.push({
      type: 'over',
      score: state.score,
      maxCombo: state.maxCombo,
      accuracy: keysAccuracy(state.counts),
      counts: { ...state.counts },
      totalNotes: state.totalNotes,
    });
  }
}

export function dispatchKeys(state: StateKeys, command: KeysCommand): KeysStep {
  const events: KeysEvent[] = [];
  const next = cloneState(state);
  if (next.status === 'over') return { state: next, events };

  if (command.type === 'start') {
    if (next.status !== 'ready') return { state: next, events };
    next.status = 'playing';
    next.timeMs = 0;
    events.push({ type: 'start', firstNoteMs: next.notes[0]?.timeMs ?? 0, endMs: next.endMs });
    return { state: next, events };
  }

  if (command.type === 'tick') {
    if (next.status !== 'playing') return { state: next, events };
    next.timeMs += Math.max(0, Number.isFinite(command.dtMs) ? command.dtMs : 0);
    applyAutoMisses(next, events);
    finishIfDone(next, events);
    return { state: next, events };
  }

  if (command.type === 'hit') {
    if (next.status !== 'playing') return { state: next, events };
    const lane = Math.floor(command.lane);
    if (!Number.isFinite(lane) || lane < 0 || lane >= KEYS_LANES) return { state: next, events };
    applyAutoMisses(next, events);
    let best: KeysNote | null = null;
    let bestAbs = Infinity;
    for (const note of next.notes) {
      if (note.judged || note.lane !== lane) continue;
      if (note.timeMs - next.timeMs > KEYS_OK_MS) break;
      const abs = Math.abs(next.timeMs - note.timeMs);
      if (abs <= KEYS_OK_MS && abs < bestAbs) {
        best = note;
        bestAbs = abs;
      }
    }
    if (!best) {
      next.counts.miss += 1;
      next.combo = 0;
      next.lastGrade = 'miss';
      events.push({ type: 'miss', noteId: null, lane, stray: true });
      finishIfDone(next, events);
      return { state: next, events };
    }
    const grade = keysJudgeOffset(Math.abs(next.timeMs - best.timeMs));
    if (grade === 'miss') {
      next.counts.miss += 1;
      next.combo = 0;
      next.lastGrade = 'miss';
      events.push({ type: 'miss', noteId: best.id, lane, stray: true });
      finishIfDone(next, events);
      return { state: next, events };
    }
    const offsetMs = next.timeMs - best.timeMs;
    best.judged = true;
    best.grade = grade;
    best.offsetMs = offsetMs;
    next.resolved += 1;
    next.combo += 1;
    next.maxCombo = Math.max(next.maxCombo, next.combo);
    const multiplier = keysMultiplier(next.combo);
    const points = Math.round(KEYS_BASE_POINTS[grade] * multiplier);
    next.score += points;
    next.counts[grade] += 1;
    next.lastGrade = grade;
    next.lastOffsetMs = offsetMs;
    events.push({ type: 'hit', noteId: best.id, lane, grade, offsetMs, points, combo: next.combo, multiplier });
    finishIfDone(next, events);
    return { state: next, events };
  }
  return { state: next, events };
}

/** Convenience tick wrapper; keeps the same signature style as other kernels. */
export function tickKeys(state: StateKeys, dtMs: number): KeysStep {
  return dispatchKeys(state, { type: 'tick', dtMs });
}