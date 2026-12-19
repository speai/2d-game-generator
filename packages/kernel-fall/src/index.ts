// @games/kernel-fall — falling-block line-clear puzzle (0.17.0).
// Generic ruleset for the falling-block genre: seven kinds (I, O, T, S, Z, J,
// L), a deterministic 7-bag randomizer, wall-kick rotation, hold slot, lock
// delay with reset cap, level-based gravity and a ghost-row helper. The
// template and package are named "fall / 方块消行" to stay clear of
// third-party trademarked titles.
import { Rng } from '@games/core';

export type FallBoardPreset = '10x20' | '8x16';
export type FallSpeed = 'slow' | 'normal' | 'fast';
export type FallStatus = 'playing' | 'paused' | 'over';

export const FALL_KIND_COUNT = 7;
export const FALL_KIND_NAMES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export const FALL_LOCK_DELAY_MS = 450;
export const FALL_MAX_LOCK_RESETS = 8;
export const FALL_MAX_TICK_MS = 250;
export const FALL_LINES_PER_LEVEL = 10;
export const FALL_LINE_POINTS = [0, 100, 300, 500, 800] as const;

type Offset = readonly [number, number];

/** Rotation states 0..3 for kinds 0..6 (I O T S Z J L), normalized to top-left. */
export const FALL_SHAPES: readonly (readonly (readonly Offset[])[])[] = [
  // 0: I
  [
    [[0, 0], [0, 1], [0, 2], [0, 3]],
    [[0, 0], [1, 0], [2, 0], [3, 0]],
    [[0, 0], [0, 1], [0, 2], [0, 3]],
    [[0, 0], [1, 0], [2, 0], [3, 0]],
  ],
  // 1: O
  [
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 0], [1, 1]],
  ],
  // 2: T
  [
    [[0, 1], [1, 0], [1, 1], [1, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 0]],
    [[0, 0], [0, 1], [0, 2], [1, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1]],
  ],
  // 3: S
  [
    [[0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
  ],
  // 4: Z
  [
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 1], [1, 0], [1, 1], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 1], [1, 0], [1, 1], [2, 0]],
  ],
  // 5: J
  [
    [[0, 0], [1, 0], [1, 1], [1, 2]],
    [[0, 0], [0, 1], [1, 0], [2, 0]],
    [[0, 0], [0, 1], [0, 2], [1, 2]],
    [[0, 1], [1, 1], [2, 0], [2, 1]],
  ],
  // 6: L
  [
    [[0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 0], [1, 0], [2, 0], [2, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 0]],
    [[0, 0], [0, 1], [1, 1], [2, 1]],
  ],
];

const KICK_OFFSETS: readonly Offset[] = [
  [0, 0],
  [0, -1],
  [0, 1],
  [0, -2],
  [0, 2],
  [0, -3],
  [0, 3],
  [-1, 0],
  [-1, -1],
  [-1, 1],
  [-2, 0],
];

export interface ConfigFall {
  board?: unknown;
  speed?: unknown;
  preview?: unknown;
}

export interface NormalizedConfigFall {
  board: FallBoardPreset;
  cols: number;
  rows: number;
  speed: FallSpeed;
  preview: 1 | 3;
}

export interface FallPiece {
  /** 0..6 (I O T S Z J L). */
  readonly kind: number;
  /** 0..3 clockwise rotation state. */
  readonly rot: number;
  /** Board row of the shape's bounding-box top edge. */
  readonly r: number;
  /** Board column of the shape's bounding-box left edge. */
  readonly c: number;
}

export interface FallCell {
  readonly r: number;
  readonly c: number;
}

export interface StateFall {
  readonly boardPreset: FallBoardPreset;
  readonly cols: number;
  readonly rows: number;
  readonly speed: FallSpeed;
  readonly preview: 1 | 3;
  /** rows × cols, 0 empty or kind + 1 (1..7). */
  readonly board: readonly number[][];
  readonly active: FallPiece | null;
  /** Upcoming kinds (first is next out of the bag). */
  readonly queue: readonly number[];
  readonly hold: number | null;
  readonly canHold: boolean;
  readonly score: number;
  readonly lines: number;
  readonly level: number;
  readonly status: FallStatus;
  readonly gravityMs: number;
  readonly lockMs: number;
  readonly lockResets: number;
  readonly seed: number;
  readonly rngState: number;
}

export type FallCommand =
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'rotate'; dir: 1 | -1 }
  | { type: 'soft' }
  | { type: 'hard' }
  | { type: 'hold' }
  | { type: 'tick'; ms: number }
  | { type: 'pause' }
  | { type: 'resume' };

export type FallEvent =
  | { type: 'shifted'; dir: 'left' | 'right' }
  | { type: 'rotated'; kicks: number }
  | { type: 'soft'; row: number }
  | { type: 'hard'; distance: number; scoreDelta: number }
  | { type: 'held'; kind: number; activeKind: number }
  | {
      type: 'locked';
      cleared: number;
      rows: number[];
      scoreDelta: number;
      score: number;
      lines: number;
      level: number;
    }
  | { type: 'spawned'; kind: number }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'over'; score: number; lines: number };

export interface FallStep {
  state: StateFall;
  events: FallEvent[];
}

export function normalizeConfigFall(raw?: ConfigFall | null): NormalizedConfigFall {
  const board: FallBoardPreset = raw?.board === '8x16' ? '8x16' : '10x20';
  const speed: FallSpeed = raw?.speed === 'slow' || raw?.speed === 'fast' ? raw.speed : 'normal';
  const preview: 1 | 3 = Number(raw?.preview) === 1 ? 1 : 3;
  return { board, cols: board === '8x16' ? 8 : 10, rows: board === '8x16' ? 16 : 20, speed, preview };
}

/** Milliseconds per gravity step at a given level. */
export function fallIntervalMs(level: number, speed: FallSpeed): number {
  const base = speed === 'slow' ? 1000 : speed === 'fast' ? 560 : 780;
  const min = speed === 'slow' ? 130 : speed === 'fast' ? 70 : 95;
  const lv = Math.max(1, Math.floor(level));
  const raw = base * Math.pow(0.85, lv - 1);
  return Math.max(min, Math.floor(raw));
}

export function fallShapeCells(kind: number, rot: number): readonly Offset[] {
  const k = ((Math.floor(kind) % FALL_KIND_COUNT) + FALL_KIND_COUNT) % FALL_KIND_COUNT;
  const r = ((Math.floor(rot) % 4) + 4) % 4;
  return FALL_SHAPES[k]![r]!;
}

export function fallPieceCells(piece: FallPiece): FallCell[] {
  return fallShapeCells(piece.kind, piece.rot).map(([dr, dc]) => ({ r: piece.r + dr, c: piece.c + dc }));
}

export function fallSpawnPiece(kind: number, cols: number): FallPiece {
  const cells = fallShapeCells(kind, 0);
  let maxC = 0;
  for (const [, c] of cells) if (c > maxC) maxC = c;
  const width = maxC + 1;
  return { kind, rot: 0, r: 0, c: Math.floor((cols - width) / 2) };
}

/** True when any cell is outside the board or overlaps a filled cell. */
export function fallCollides(board: readonly number[][], piece: FallPiece): boolean {
  const rows = board.length;
  const cols = rows > 0 ? board[0]!.length : 0;
  for (const { r, c } of fallPieceCells(piece)) {
    if (r < 0 || c < 0 || r >= rows || c >= cols) return true;
    if (board[r]![c] !== 0) return true;
  }
  return false;
}

export function fallCanPlace(board: readonly number[][], piece: FallPiece): boolean {
  return !fallCollides(board, piece);
}

/** Row the active piece would land on if hard-dropped (ghost piece), or null. */
export function fallGhostRow(state: Pick<StateFall, 'board' | 'active'>): number | null {
  if (!state.active) return null;
  let piece = state.active;
  while (!fallCollides(state.board, { ...piece, r: piece.r + 1 })) {
    piece = { ...piece, r: piece.r + 1 };
  }
  return piece.r;
}

function refillQueue(queue: readonly number[], need: number, rng: Rng): number[] {
  const out = queue.slice();
  while (out.length < need) {
    const bag = [0, 1, 2, 3, 4, 5, 6];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = rng.int(0, i + 1);
      const tmp = bag[i]!;
      bag[i] = bag[j]!;
      bag[j] = tmp;
    }
    for (const k of bag) out.push(k);
  }
  return out;
}

function spawnFromQueue(
  queue: readonly number[],
  cols: number,
  preview: number,
  rng: Rng,
): { piece: FallPiece; queue: number[] } {
  const kind = queue[0]!;
  const rest = refillQueue(queue.slice(1), preview + 1, rng);
  return { piece: fallSpawnPiece(kind, cols), queue: rest };
}

function emptyBoard(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
}

export function createStateFall(seed: number, raw?: ConfigFall | null): StateFall {
  const cfg = normalizeConfigFall(raw);
  const rng = new Rng(seed);
  const initialQueue = refillQueue([], cfg.preview + 1, rng);
  const { piece, queue } = spawnFromQueue(initialQueue, cfg.cols, cfg.preview, rng);
  return {
    boardPreset: cfg.board,
    cols: cfg.cols,
    rows: cfg.rows,
    speed: cfg.speed,
    preview: cfg.preview,
    board: emptyBoard(cfg.rows, cfg.cols),
    active: piece,
    queue,
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    status: 'playing',
    gravityMs: 0,
    lockMs: 0,
    lockResets: 0,
    seed: seed >>> 0,
    rngState: rng.state,
  };
}

function isGrounded(board: readonly number[][], piece: FallPiece): boolean {
  return fallCollides(board, { ...piece, r: piece.r + 1 });
}

/** Move an active piece horizontally / rotationally, honouring the lock-reset cap. */
function applyPieceMove(state: StateFall, nextPiece: FallPiece): StateFall {
  const prev = state.active!;
  const wasGrounded = isGrounded(state.board, prev);
  const nowGrounded = isGrounded(state.board, nextPiece);
  let lockMs = state.lockMs;
  let lockResets = state.lockResets;
  if (!nowGrounded || !wasGrounded) {
    lockMs = 0;
    lockResets = 0;
  } else if (lockResets < FALL_MAX_LOCK_RESETS) {
    lockMs = 0;
    lockResets += 1;
  }
  return { ...state, active: nextPiece, lockMs, lockResets };
}

function lockAndSpawn(state: StateFall): FallStep {
  const active = state.active;
  if (!active) return { state, events: [] };
  const board = state.board.map((row) => row.slice());
  const id = active.kind + 1;
  for (const { r, c } of fallPieceCells(active)) {
    if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) board[r]![c] = id;
  }
  const fullRows: number[] = [];
  for (let r = 0; r < state.rows; r++) {
    if (board[r]!.every((v) => v !== 0)) fullRows.push(r);
  }
  const kept: number[][] = [];
  for (let r = 0; r < state.rows; r++) {
    if (!fullRows.includes(r)) kept.push(board[r]!);
  }
  while (kept.length < state.rows) kept.unshift(Array.from({ length: state.cols }, () => 0));
  const cleared = fullRows.length;
  const scoreDelta = cleared > 0 ? FALL_LINE_POINTS[Math.min(cleared, 4)]! * state.level : 0;
  const score = state.score + scoreDelta;
  const lines = state.lines + cleared;
  const level = 1 + Math.floor(lines / FALL_LINES_PER_LEVEL);

  const rng = new Rng(state.rngState);
  const { piece, queue } = spawnFromQueue(state.queue, state.cols, state.preview, rng);
  const events: FallEvent[] = [
    { type: 'locked', cleared, rows: fullRows.slice(), scoreDelta, score, lines, level },
  ];
  const base: StateFall = {
    ...state,
    board: kept,
    active: null,
    queue,
    canHold: true,
    score,
    lines,
    level,
    gravityMs: 0,
    lockMs: 0,
    lockResets: 0,
    rngState: rng.state,
  };
  if (fallCollides(kept, piece)) {
    events.push({ type: 'over', score, lines });
    return { state: { ...base, status: 'over' }, events };
  }
  events.push({ type: 'spawned', kind: piece.kind });
  return { state: { ...base, active: piece, status: 'playing' }, events };
}

function tryKick(board: readonly number[][], piece: FallPiece, nextRot: number): { piece: FallPiece; kicks: number } | null {
  for (let i = 0; i < KICK_OFFSETS.length; i++) {
    const [dr, dc] = KICK_OFFSETS[i]!;
    const candidate: FallPiece = { ...piece, rot: nextRot, r: piece.r + dr, c: piece.c + dc };
    if (!fallCollides(board, candidate)) return { piece: candidate, kicks: i };
  }
  return null;
}

export function dispatchFall(state: StateFall, cmd: FallCommand): FallStep {
  switch (cmd.type) {
    case 'left':
    case 'right': {
      if (state.status !== 'playing' || !state.active) return { state, events: [] };
      const dc = cmd.type === 'left' ? -1 : 1;
      const candidate: FallPiece = { ...state.active, c: state.active.c + dc };
      if (fallCollides(state.board, candidate)) return { state, events: [] };
      return { state: applyPieceMove(state, candidate), events: [{ type: 'shifted', dir: cmd.type }] };
    }
    case 'rotate': {
      if (state.status !== 'playing' || !state.active) return { state, events: [] };
      if (state.active.kind === 1) return { state, events: [] }; // O block looks identical in every rotation
      const dir = cmd.dir === -1 ? -1 : 1;
      const nextRot = (state.active.rot + (dir === 1 ? 1 : 3)) % 4;
      const kicked = tryKick(state.board, state.active, nextRot);
      if (!kicked) return { state, events: [] };
      return {
        state: applyPieceMove(state, kicked.piece),
        events: [{ type: 'rotated', kicks: kicked.kicks }],
      };
    }
    case 'soft': {
      if (state.status !== 'playing' || !state.active) return { state, events: [] };
      const down: FallPiece = { ...state.active, r: state.active.r + 1 };
      if (!fallCollides(state.board, down)) {
        const next: StateFall = {
          ...state,
          active: down,
          score: state.score + 1,
          gravityMs: 0,
          lockMs: 0,
          lockResets: 0,
        };
        return { state: next, events: [{ type: 'soft', row: down.r }] };
      }
      return lockAndSpawn(state);
    }
    case 'hard': {
      if (state.status !== 'playing' || !state.active) return { state, events: [] };
      let piece = state.active;
      let distance = 0;
      while (!fallCollides(state.board, { ...piece, r: piece.r + 1 })) {
        piece = { ...piece, r: piece.r + 1 };
        distance += 1;
      }
      const dropScore = distance * 2;
      const pre: StateFall = {
        ...state,
        active: piece,
        score: state.score + dropScore,
        gravityMs: 0,
        lockMs: 0,
        lockResets: 0,
      };
      const res = lockAndSpawn(pre);
      return {
        state: res.state,
        events: [{ type: 'hard', distance, scoreDelta: dropScore }, ...res.events],
      };
    }
    case 'hold': {
      if (state.status !== 'playing' || !state.active || !state.canHold) return { state, events: [] };
      const rng = new Rng(state.rngState);
      const outKind = state.active.kind;
      let piece: FallPiece;
      let queue = state.queue;
      if (state.hold === null) {
        const spawned = spawnFromQueue(state.queue, state.cols, state.preview, rng);
        piece = spawned.piece;
        queue = spawned.queue;
      } else {
        piece = fallSpawnPiece(state.hold, state.cols);
      }
      const events: FallEvent[] = [{ type: 'held', kind: outKind, activeKind: piece.kind }];
      const base: StateFall = {
        ...state,
        active: null,
        queue,
        hold: outKind,
        canHold: false,
        gravityMs: 0,
        lockMs: 0,
        lockResets: 0,
        rngState: rng.state,
      };
      if (fallCollides(state.board, piece)) {
        events.push({ type: 'over', score: state.score, lines: state.lines });
        return { state: { ...base, status: 'over' }, events };
      }
      return { state: { ...base, active: piece }, events };
    }
    case 'tick': {
      if (state.status !== 'playing' || !state.active || !(cmd.ms > 0)) return { state, events: [] };
      const dt = Math.min(FALL_MAX_TICK_MS, Math.floor(cmd.ms));
      if (dt <= 0) return { state, events: [] };
      if (isGrounded(state.board, state.active)) {
        const lockMs = state.lockMs + dt;
        if (lockMs >= FALL_LOCK_DELAY_MS) return lockAndSpawn(state);
        return { state: { ...state, lockMs, gravityMs: 0 }, events: [] };
      }
      const interval = fallIntervalMs(state.level, state.speed);
      let grav = state.gravityMs + dt;
      let piece = state.active;
      let moved = false;
      while (grav >= interval) {
        grav -= interval;
        const down: FallPiece = { ...piece, r: piece.r + 1 };
        if (fallCollides(state.board, down)) {
          grav = 0;
          break;
        }
        piece = down;
        moved = true;
      }
      const next: StateFall = {
        ...state,
        active: piece,
        gravityMs: Math.min(grav, interval),
        lockMs: 0,
        lockResets: moved ? 0 : state.lockResets,
      };
      return { state: next, events: [] };
    }
    case 'pause': {
      if (state.status !== 'playing') return { state, events: [] };
      return { state: { ...state, status: 'paused' }, events: [{ type: 'paused' }] };
    }
    case 'resume': {
      if (state.status !== 'paused') return { state, events: [] };
      return { state: { ...state, status: 'playing' }, events: [{ type: 'resumed' }] };
    }
    default:
      return { state, events: [] };
  }
}