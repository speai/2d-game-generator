import { awardScore, createRng, hashSeed, shuffle, type Rng } from '@games/drill';

export type BingoMode = 'classic' | 'speed' | 'full';

export interface ConfigBoardBingo {
  mode: BingoMode;
}

export const BINGO_MODE_LABEL: Record<BingoMode, string> = {
  classic: '经典 5×5',
  speed: '极速 4×4',
  full: '双线 5×5',
};

export interface BingoModeSpec {
  size: number;
  /** Numbers pool: 1..pool. */
  pool: number;
  /** Center cell is a free marked cell (value 0). */
  freeCenter: boolean;
  /** Milliseconds between two automatic calls. */
  callIntervalMs: number;
  /** Completed lines needed to win. */
  linesToWin: number;
}

export const BINGO_MODE_SPEC: Record<BingoMode, BingoModeSpec> = {
  classic: { size: 5, pool: 75, freeCenter: true, callIntervalMs: 2600, linesToWin: 1 },
  speed: { size: 4, pool: 40, freeCenter: false, callIntervalMs: 1700, linesToWin: 1 },
  full: { size: 5, pool: 75, freeCenter: true, callIntervalMs: 2200, linesToWin: 2 },
};

export const BINGO_HISTORY_LIMIT = 6;

export function normalizeConfigBoardBingo(raw: unknown): ConfigBoardBingo {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode: BingoMode = g.mode === 'speed' || g.mode === 'full' || g.mode === 'classic' ? g.mode : 'classic';
  return { mode };
}

/** All winning lines (row / column / two diagonals) as flattened cell indexes. */
export function bingoLineIndexes(mode: BingoMode): number[][] {
  const size = BINGO_MODE_SPEC[mode].size;
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  for (let c = 0; c < size; c++) lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));
  return lines;
}

/** Deterministic card: each column draws from its own number band, sorted ascending. */
export function bingoCardFor(seed: number, mode: BingoMode, owner: 'player' | 'rival' = 'player'): number[][] {
  const spec = BINGO_MODE_SPEC[mode];
  const size = spec.size;
  const band = spec.pool / size;
  const rng: Rng = createRng(hashSeed(`${seed}:bingo:${mode}:${owner}:card`));
  const card: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(0));
  for (let c = 0; c < size; c++) {
    const start = c * band + 1;
    const column = shuffle(
      Array.from({ length: band }, (_, i) => start + i),
      rng,
    )
      .slice(0, size)
      .sort((a, b) => a - b);
    for (let r = 0; r < size; r++) card[r][c] = column[r] as number;
  }
  if (spec.freeCenter) card[(size - 1) / 2]![(size - 1) / 2] = 0;
  return card;
}

/** Full deterministic call sequence for the pool. */
export function bingoCallOrder(seed: number, mode: BingoMode): number[] {
  const spec = BINGO_MODE_SPEC[mode];
  const rng: Rng = createRng(hashSeed(`${seed}:bingo:${mode}:calls`));
  return shuffle(
    Array.from({ length: spec.pool }, (_, i) => i + 1),
    rng,
  );
}

export function countBingoLines(card: readonly (readonly number[])[], marked: readonly (readonly boolean[])[], mode: BingoMode): number {
  const size = BINGO_MODE_SPEC[mode].size;
  let total = 0;
  for (const line of bingoLineIndexes(mode)) {
    if (line.every((idx) => marked[Math.floor(idx / size)]?.[idx % size] === true)) total += 1;
  }
  void card;
  return total;
}

/** Rival auto-marks every called number (plus a free center cell when present). */
export function linesForCalled(card: readonly (readonly number[])[], called: readonly number[], mode: BingoMode): number {
  const set = new Set(called);
  const marked = card.map((row) => row.map((value) => value === 0 || set.has(value)));
  return countBingoLines(card, marked, mode);
}

export type BingoEndedReason = '' | 'line' | 'rival' | 'exhausted';

export type BingoEvent = '' | 'call' | 'daub' | 'miss' | 'line' | 'won' | 'lost' | 'exhausted' | 'reset';

export interface StateBoardBingo {
  seed: number;
  mode: BingoMode;
  size: number;
  card: number[][];
  rivalCard: number[][];
  callOrder: number[];
  /** Number of calls already made. */
  calls: number;
  called: number[];
  /** Most recent called numbers (oldest first, capped at BINGO_HISTORY_LIMIT). */
  history: number[];
  msIntoCall: number;
  callIntervalMs: number;
  marked: boolean[][];
  markedCount: number;
  lines: number;
  linesToWin: number;
  rivalLines: number;
  score: number;
  streak: number;
  bestStreak: number;
  daubs: number;
  misses: number;
  status: 'playing' | 'won' | 'lost';
  endedReason: BingoEndedReason;
  lastEvent: BingoEvent;
  lastNumber: number;
  lastCell: number;
  lastPoints: number;
  lastLineBonus: number;
}

export type ActionBoardBingo = { type: 'daub'; index: number } | { type: 'tick'; ms: number } | { type: 'reset' };

export interface ResultBoardBingo {
  state: StateBoardBingo;
  events: string[];
}

export function createStateBoardBingo(seed: number, raw?: unknown): StateBoardBingo {
  const config = normalizeConfigBoardBingo(raw);
  const mode = config.mode;
  const spec = BINGO_MODE_SPEC[mode];
  const card = bingoCardFor(seed, mode, 'player');
  const rivalCard = bingoCardFor(seed, mode, 'rival');
  const marked = card.map((row) => row.map((value) => value === 0));
  const markedCount = marked.flat().filter(Boolean).length;
  return {
    seed,
    mode,
    size: spec.size,
    card,
    rivalCard,
    callOrder: bingoCallOrder(seed, mode),
    calls: 0,
    called: [],
    history: [],
    msIntoCall: 0,
    callIntervalMs: spec.callIntervalMs,
    marked,
    markedCount,
    lines: countBingoLines(card, marked, mode),
    linesToWin: spec.linesToWin,
    rivalLines: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    daubs: 0,
    misses: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastNumber: 0,
    lastCell: -1,
    lastPoints: 0,
    lastLineBonus: 0,
  };
}

export function dispatchBoardBingo(state: StateBoardBingo, action: ActionBoardBingo): ResultBoardBingo {
  if (action.type === 'reset') {
    return {
      state: { ...createStateBoardBingo(state.seed, { mode: state.mode }), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'tick') {
    const ms = Math.max(0, Math.floor(Number(action.ms) || 0));
    if (!ms) return { state, events: [] };
    let next: StateBoardBingo = { ...state, msIntoCall: state.msIntoCall + ms };
    const events: string[] = [];
    while (next.msIntoCall >= next.callIntervalMs && next.status === 'playing') {
      // The rival finishes a line as soon as the next number is about to be drawn:
      // the player always gets one full interval to daub the number that sealed it.
      if (next.rivalLines >= next.linesToWin) {
        next = { ...next, msIntoCall: 0, status: 'lost', endedReason: 'rival', lastEvent: 'lost', lastPoints: 0, lastLineBonus: 0 };
        events.push('rival', 'lost');
        break;
      }
      next.msIntoCall -= next.callIntervalMs;
      if (next.calls >= next.callOrder.length) {
        next = { ...next, status: 'lost', endedReason: 'exhausted', lastEvent: 'exhausted', lastPoints: 0, lastLineBonus: 0 };
        events.push('exhausted', 'lost');
        break;
      }
      const number = next.callOrder[next.calls] as number;
      const called = [...next.called, number];
      const history = [...next.history, number].slice(-BINGO_HISTORY_LIMIT);
      const rivalLines = linesForCalled(next.rivalCard, called, next.mode);
      next = {
        ...next,
        calls: next.calls + 1,
        called,
        history,
        rivalLines,
        lastNumber: number,
        lastCell: -1,
        lastPoints: 0,
        lastLineBonus: 0,
        lastEvent: 'call',
      };
      events.push('call');
    }
    return { state: next, events };
  }

  if (action.type !== 'daub') return { state, events: [] };
  const index = Number(action.index);
  const size = state.size;
  if (!Number.isInteger(index) || index < 0 || index >= size * size) return { state, events: [] };
  const r = Math.floor(index / size);
  const c = index % size;
  if (state.marked[r]?.[c]) return { state, events: [] };
  const value = state.card[r]?.[c] ?? 0;
  const isFree = value === 0;
  if (isFree || !state.called.includes(value)) {
    return {
      state: {
        ...state,
        misses: state.misses + 1,
        streak: 0,
        lastEvent: 'miss',
        lastCell: index,
        lastNumber: value,
        lastPoints: 0,
        lastLineBonus: 0,
      },
      events: ['miss'],
    };
  }

  const marked = state.marked.map((row) => row.slice());
  marked[r]![c] = true;
  const streak = state.streak + 1;
  const basePoints = awardScore(10, streak, { step: 0.1, cap: 2 });
  const lines = countBingoLines(state.card, marked, state.mode);
  const newLines = Math.max(0, lines - state.lines);
  const bonus = newLines * 100;
  const points = basePoints + bonus;
  const won = lines >= state.linesToWin;
  const events = ['daub'];
  if (newLines > 0) events.push('line');
  if (won) events.push('won');
  const lastEvent: BingoEvent = won ? 'won' : newLines > 0 ? 'line' : 'daub';
  return {
    state: {
      ...state,
      marked,
      markedCount: state.markedCount + 1,
      lines,
      score: state.score + points,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      daubs: state.daubs + 1,
      status: won ? 'won' : 'playing',
      endedReason: won ? 'line' : '',
      lastEvent,
      lastCell: index,
      lastNumber: value,
      lastPoints: points,
      lastLineBonus: bonus,
    },
    events,
  };
}

export function bingoSignature(state: Pick<StateBoardBingo, 'mode'>): string {
  return state.mode;
}