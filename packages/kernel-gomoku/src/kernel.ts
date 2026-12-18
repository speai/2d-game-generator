import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandGomoku,
  ConfigGomoku,
  EventGomoku,
  GomokuAi,
  GomokuFirst,
  GomokuSize,
  GomokuStone,
  StateGomoku,
} from './types';

export const KERNEL_ID = 'grid-gomoku';
export const KERNEL_VERSION = '1.0.0';

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

export interface NormalizedConfigGomoku {
  size: GomokuSize;
  ai: GomokuAi;
  first: GomokuFirst;
}

export function normalizeConfigGomoku(config: ConfigGomoku | undefined): NormalizedConfigGomoku {
  const size: GomokuSize = config?.size === 15 ? 15 : 13;
  const ai: GomokuAi = config?.ai === 'easy' || config?.ai === 'hard' ? config.ai : 'normal';
  const first: GomokuFirst = config?.first === 'ai' ? 'ai' : 'human';
  return { size, ai, first };
}

/** Returns the winning line through `index` for `player`, or null. */
export function checkWinAt(cells: readonly number[], size: number, index: number, player: number): number[] | null {
  if (cells[index] !== player) return null;
  const x = index % size;
  const y = Math.floor(index / size);
  for (const [dx, dy] of DIRECTIONS) {
    const line: number[] = [index];
    for (let step = 1; step < size; step++) {
      const nx = x + dx * step;
      const ny = y + dy * step;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) break;
      const ni = ny * size + nx;
      if (cells[ni] !== player) break;
      line.push(ni);
    }
    for (let step = 1; step < size; step++) {
      const nx = x - dx * step;
      const ny = y - dy * step;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) break;
      const ni = ny * size + nx;
      if (cells[ni] !== player) break;
      line.unshift(ni);
    }
    if (line.length >= 5) return line;
  }
  return null;
}

/** Empty cells within distance 2 of an existing stone (or the centre on an empty board). */
export function candidatesOf(cells: readonly number[], size: number): number[] {
  const center = Math.floor(size / 2) * size + Math.floor(size / 2);
  let any = false;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== 0) {
      any = true;
      break;
    }
  }
  if (!any) return [center];
  const mark = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === 0) continue;
    const x = i % size;
    const y = Math.floor(i / size);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
        const ni = ny * size + nx;
        if (cells[ni] === 0) mark[ni] = 1;
      }
    }
  }
  const out: number[] = [];
  for (let i = 0; i < cells.length; i++) if (mark[i] === 1) out.push(i);
  return out;
}

function runLength(cells: readonly number[], size: number, x: number, y: number, dx: number, dy: number, player: number): number {
  let n = 0;
  let cx = x + dx;
  let cy = y + dy;
  while (cx >= 0 && cx < size && cy >= 0 && cy < size && cells[cy * size + cx] === player) {
    n++;
    cx += dx;
    cy += dy;
  }
  return n;
}

/**
 * Pattern score if `player` occupied `index`: values consecutive stones through the
 * point and counts open ends. Used both for offence and (for the opponent) defence.
 */
export function pointScore(cells: readonly number[], size: number, index: number, player: number): number {
  const x = index % size;
  const y = Math.floor(index / size);
  let total = 0;
  for (const [dx, dy] of DIRECTIONS) {
    const fwd = runLength(cells, size, x, y, dx, dy, player);
    const back = runLength(cells, size, x, y, -dx, -dy, player);
    const count = fwd + back + 1;
    let open = 0;
    const fx = x + dx * (fwd + 1);
    const fy = y + dy * (fwd + 1);
    if (fx >= 0 && fx < size && fy >= 0 && fy < size && cells[fy * size + fx] === 0) open++;
    const bx = x - dx * (back + 1);
    const by = y - dy * (back + 1);
    if (bx >= 0 && bx < size && by >= 0 && by < size && cells[by * size + bx] === 0) open++;
    if (count >= 5) total += 10_000_000;
    else if (count === 4) total += open === 2 ? 1_000_000 : open === 1 ? 120_000 : 0;
    else if (count === 3) total += open === 2 ? 60_000 : open === 1 ? 6_000 : 0;
    else if (count === 2) total += open === 2 ? 2_500 : open === 1 ? 350 : 0;
    else total += open === 2 ? 120 : open === 1 ? 20 : 0;
  }
  return total;
}

export interface AiChoice {
  index: number;
  rngState: number;
}

/** Picks the AI's move for the current board (human just moved; `turn` is the AI's stone). */
export function pickAiMove(state: StateGomoku): AiChoice {
  const { cells, size, aiStone, human } = state;
  const rng = new Rng(state.rngState);
  const candidates = candidatesOf(cells, size);
  if (candidates.length === 0) return { index: -1, rngState: rng.state };

  const scored = candidates.map((index) => {
    const own = pointScore(cells, size, index, aiStone);
    const opp = pointScore(cells, size, index, human);
    return { index, own, opp };
  });

  // Always take an immediate win, and always block an immediate loss.
  const winNow = scored.find((s) => s.own >= 10_000_000);
  if (winNow) return { index: winNow.index, rngState: rng.state };
  const mustBlock = scored.find((s) => s.opp >= 10_000_000);
  if (mustBlock) return { index: mustBlock.index, rngState: rng.state };

  if (state.ai === 'easy') {
    const ranked = scored.slice().sort((a, b) => b.own * 0.35 + b.opp * 0.65 - (a.own * 0.35 + a.opp * 0.65));
    const pool = ranked.slice(0, Math.min(8, ranked.length));
    const pick = rng.pick(pool);
    return { index: pick.index, rngState: rng.state };
  }

  if (state.ai === 'normal') {
    let best = scored[0] as (typeof scored)[number];
    let bestVal = -Infinity;
    for (const s of scored) {
      const val = s.own * 1.0 + s.opp * 0.85 + rng.next() * 1; // tiny random tie-break
      if (val > bestVal) {
        bestVal = val;
        best = s;
      }
    }
    return { index: best.index, rngState: rng.state };
  }

  // Hard: one-ply lookahead over the top candidates — avoid moves that hand the human a big reply.
  const shortlist = scored
    .slice()
    .sort((a, b) => b.own + b.opp - (a.own + a.opp))
    .slice(0, 8);
  let bestIndex = (shortlist[0] as (typeof shortlist)[number]).index;
  let bestValue = -Infinity;
  for (const s of shortlist) {
    const sim = cells.slice();
    sim[s.index] = aiStone;
    let replyMax = 0;
    for (const r of candidatesOf(sim, size)) {
      const v = pointScore(sim, size, r, human);
      if (v > replyMax) replyMax = v;
    }
    // Prefer own threats; penalise giving the human a strong reply.
    const value = s.own * 1.0 + s.opp * 0.7 - replyMax * 0.55;
    if (value > bestValue) {
      bestValue = value;
      bestIndex = s.index;
    }
  }
  return { index: bestIndex, rngState: rng.state };
}

function createInitialState(seed: number, config: ConfigGomoku = {}): StateGomoku {
  const { size, ai, first } = normalizeConfigGomoku(config);
  const human: 1 | 2 = first === 'human' ? 1 : 2;
  const aiStone: 1 | 2 = human === 1 ? 2 : 1;
  const cells = new Array<GomokuStone>(size * size).fill(0);
  let lastMove = -1;
  let moves = 0;
  const history: number[] = [];
  if (first === 'ai') {
    const center = Math.floor(size / 2) * size + Math.floor(size / 2);
    cells[center] = aiStone;
    lastMove = center;
    moves = 1;
    history.push(center);
  }
  return {
    size,
    ai,
    human,
    aiStone,
    cells,
    turn: human,
    status: 'playing',
    winner: 0,
    winLine: [],
    lastMove,
    moves,
    history,
    rngState: new Rng(seed).state,
  };
}

function dispatch(state: StateGomoku, cmd: CommandGomoku): StepResult<StateGomoku, EventGomoku> {
  if (cmd.type === 'undo') {
    const hasHumanStone = state.history.some((i) => state.cells[i] === state.human);
    if (!hasHumanStone) return { state, events: [{ type: 'invalid' }] };
    const cells = state.cells.slice();
    const history = state.history.slice();
    // Drop the AI's reply if the last stone was the AI's, then drop the human stone.
    const lastIdx = history[history.length - 1] as number;
    if (cells[lastIdx] === state.aiStone) {
      cells[lastIdx] = 0;
      history.pop();
    }
    const humanIdx = history.pop() as number;
    cells[humanIdx] = 0;
    return {
      state: {
        ...state,
        cells,
        history,
        moves: history.length,
        lastMove: history.length > 0 ? (history[history.length - 1] as number) : -1,
        turn: state.human,
        status: 'playing',
        winner: 0,
        winLine: [],
      },
      events: [{ type: 'undo' }],
    };
  }

  if (cmd.type !== 'place') return { state, events: [{ type: 'invalid' }] };
  if (state.status !== 'playing' || state.turn !== state.human) return { state, events: [{ type: 'invalid' }] };
  const { index } = cmd;
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length || state.cells[index] !== 0) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const size = state.size;
  const cells = state.cells.slice() as GomokuStone[];
  const history = [...state.history, index];
  cells[index] = state.human;
  const events: EventGomoku[] = [{ type: 'place', index, player: state.human }];

  let status: StateGomoku['status'] = 'playing';
  let winner: GomokuStone = 0;
  let winLine: number[] = [];
  const humanWin = checkWinAt(cells, size, index, state.human);
  if (humanWin) {
    status = 'won';
    winner = state.human;
    winLine = humanWin;
    events.push({ type: 'win', winner, line: winLine });
  } else if (history.length >= size * size) {
    status = 'draw';
    events.push({ type: 'draw' });
  }

  let rngState = state.rngState;
  let finalCells = cells;
  let finalHistory = history;
  let lastMove = index;

  if (status === 'playing') {
    const afterHuman: StateGomoku = {
      ...state,
      cells,
      history,
      moves: history.length,
      turn: state.aiStone,
      lastMove: index,
      rngState,
    };
    const choice = pickAiMove(afterHuman);
    rngState = choice.rngState;
    if (choice.index >= 0) {
      cells[choice.index] = state.aiStone;
      finalHistory = [...history, choice.index];
      lastMove = choice.index;
      events.push({ type: 'place', index: choice.index, player: state.aiStone });
      const aiWin = checkWinAt(cells, size, choice.index, state.aiStone);
      if (aiWin) {
        status = 'won';
        winner = state.aiStone;
        winLine = aiWin;
        events.push({ type: 'win', winner, line: winLine });
      } else if (finalHistory.length >= size * size) {
        status = 'draw';
        events.push({ type: 'draw' });
      }
    }
    finalCells = cells;
  }

  return {
    state: {
      ...state,
      cells: finalCells,
      history: finalHistory,
      moves: finalHistory.length,
      lastMove,
      status,
      winner,
      winLine,
      rngState,
      turn: state.human,
    },
    events,
  };
}

export const kernelGomoku: Omit<GameKernel<StateGomoku, CommandGomoku, EventGomoku, ConfigGomoku>, 'createInitialState'> & {
  createInitialState: (seed: number, config?: ConfigGomoku) => StateGomoku;
  normalizeConfig: typeof normalizeConfigGomoku;
} = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state: StateGomoku) => state.status !== 'playing',
  score: (state: StateGomoku) => (state.winner === state.human ? 1 : 0),
  checksum: (state: StateGomoku) => fnv1a(JSON.stringify(state)),
  normalizeConfig: normalizeConfigGomoku,
};