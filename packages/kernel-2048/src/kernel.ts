import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  Command2048,
  Config2048,
  Direction,
  Event2048,
  State2048,
  Tile2048,
  TileMerge,
  TileMove,
} from './types';

export const KERNEL_ID = 'grid-2048';
export const KERNEL_VERSION = '1.0.0';

const DEFAULT_SIZE = 4;
const DEFAULT_TARGET = 2048;
const SPAWN_FOUR_CHANCE = 0.1;
const MIN_SIZE = 3;
const MAX_SIZE = 6;

function clampSize(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_SIZE;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.floor(value)));
}

/** Cells of each row/column ordered from the edge tiles move toward. */
function lineCells(size: number, dir: Direction): { r: number; c: number }[][] {
  const lines: { r: number; c: number }[][] = [];
  for (let i = 0; i < size; i++) {
    const line: { r: number; c: number }[] = [];
    for (let j = 0; j < size; j++) {
      if (dir === 'left') line.push({ r: i, c: j });
      else if (dir === 'right') line.push({ r: i, c: size - 1 - j });
      else if (dir === 'up') line.push({ r: j, c: i });
      else line.push({ r: size - 1 - j, c: i });
    }
    lines.push(line);
  }
  return lines;
}

function hasMoves(tiles: readonly Tile2048[], size: number): boolean {
  const grid: (Tile2048 | null)[] = new Array(size * size).fill(null);
  for (const t of tiles) grid[t.r * size + t.c] = t;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = grid[r * size + c];
      if (!tile) return true;
      const right = c + 1 < size ? grid[r * size + c + 1] : null;
      if (right && right.value === tile.value) return true;
      const down = r + 1 < size ? grid[(r + 1) * size + c] : null;
      if (down && down.value === tile.value) return true;
    }
  }
  return false;
}

function spawnTile(state: State2048): { state: State2048; tile: Tile2048 | null } {
  const n = state.size;
  const occupied = new Set<number>();
  for (const t of state.tiles) occupied.add(t.r * n + t.c);

  const empties: { r: number; c: number }[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!occupied.has(r * n + c)) empties.push({ r, c });
    }
  }
  if (empties.length === 0) return { state, tile: null };

  const rng = new Rng(0);
  rng.state = state.rngState;
  const value = rng.next() < SPAWN_FOUR_CHANCE ? 4 : 2;
  const cell = empties[rng.int(0, empties.length)] as { r: number; c: number };
  const tile: Tile2048 = { id: state.nextTileId, value, r: cell.r, c: cell.c };

  return {
    state: {
      ...state,
      tiles: [...state.tiles, tile],
      nextTileId: state.nextTileId + 1,
      rngState: rng.state,
    },
    tile,
  };
}

function createInitialState(seed: number, config: Config2048 = {}): State2048 {
  const size = clampSize(config.size);
  const target = config.target ?? DEFAULT_TARGET;
  let state: State2048 = {
    size,
    tiles: [],
    nextTileId: 1,
    score: 0,
    moves: 0,
    target,
    targetReached: false,
    status: 'playing',
    rngState: new Rng(seed).state,
  };
  const count = Math.max(1, Math.min(size * size - 1, config.seedTiles ?? 2));
  for (let i = 0; i < count; i++) state = spawnTile(state).state;
  return state;
}

function dispatch(state: State2048, command: Command2048): StepResult<State2048, Event2048> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };

  const n = state.size;
  const grid: (Tile2048 | null)[] = new Array(n * n).fill(null);
  for (const t of state.tiles) grid[t.r * n + t.c] = t;

  const moves: TileMove[] = [];
  const merges: TileMerge[] = [];
  const nextTiles: Tile2048[] = [];
  let gained = 0;

  for (const line of lineCells(n, command.dir)) {
    const seq: Tile2048[] = [];
    for (const { r, c } of line) {
      const t = grid[r * n + c];
      if (t) seq.push(t);
    }

    let out = 0;
    let i = 0;
    while (i < seq.length) {
      const tile = seq[i] as Tile2048;
      const next = i + 1 < seq.length ? (seq[i + 1] as Tile2048) : null;
      const slot = line[out] as { r: number; c: number };

      if (next && next.value === tile.value) {
        // A tile can merge only once per move: consume both, never re-check the result.
        const value = tile.value * 2;
        nextTiles.push({ id: tile.id, value, r: slot.r, c: slot.c });
        if (tile.r !== slot.r || tile.c !== slot.c) {
          moves.push({ id: tile.id, fromR: tile.r, fromC: tile.c, toR: slot.r, toC: slot.c });
        }
        moves.push({ id: next.id, fromR: next.r, fromC: next.c, toR: slot.r, toC: slot.c });
        merges.push({
          survivorId: tile.id,
          consumedId: next.id,
          r: slot.r,
          c: slot.c,
          value,
          gained: value,
        });
        gained += value;
        i += 2;
      } else {
        nextTiles.push({ id: tile.id, value: tile.value, r: slot.r, c: slot.c });
        if (tile.r !== slot.r || tile.c !== slot.c) {
          moves.push({ id: tile.id, fromR: tile.r, fromC: tile.c, toR: slot.r, toC: slot.c });
        }
        i += 1;
      }
      out++;
    }
  }

  // Nothing moved or merged: invalid move, no spawn, same state object returned.
  if (moves.length === 0 && merges.length === 0) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const events: Event2048[] = [];
  if (moves.length > 0) events.push({ type: 'slide', moves });
  if (merges.length > 0) events.push({ type: 'merge', merges });

  const score = state.score + gained;
  if (gained > 0) events.push({ type: 'score', gained, total: score });

  // Spawn a new tile in one of the empty cells.
  const rng = new Rng(0);
  rng.state = state.rngState;
  const occupied = new Set<number>();
  for (const t of nextTiles) occupied.add(t.r * n + t.c);
  const empties: { r: number; c: number }[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!occupied.has(r * n + c)) empties.push({ r, c });
    }
  }

  let tiles: Tile2048[] = nextTiles;
  let nextTileId = state.nextTileId;
  if (empties.length > 0) {
    const value = rng.next() < SPAWN_FOUR_CHANCE ? 4 : 2;
    const cell = empties[rng.int(0, empties.length)] as { r: number; c: number };
    const spawned: Tile2048 = { id: nextTileId++, value, r: cell.r, c: cell.c };
    tiles = [...nextTiles, spawned];
    events.push({ type: 'spawn', tileId: spawned.id, r: spawned.r, c: spawned.c, value: spawned.value });
  }

  let targetReached = state.targetReached;
  const maxValue = tiles.reduce((max, t) => Math.max(max, t.value), 0);
  if (!targetReached && maxValue >= state.target) {
    targetReached = true;
    events.push({ type: 'target', value: maxValue });
  }

  const over = !hasMoves(tiles, n);
  if (over) events.push({ type: 'gameover' });

  const next: State2048 = {
    ...state,
    tiles,
    nextTileId,
    score,
    moves: state.moves + 1,
    targetReached,
    status: over ? 'over' : 'playing',
    rngState: rng.state,
  };
  return { state: next, events };
}

function checksum(state: State2048): string {
  return fnv1a(
    JSON.stringify({
      size: state.size,
      score: state.score,
      moves: state.moves,
      status: state.status,
      targetReached: state.targetReached,
      nextTileId: state.nextTileId,
      rngState: state.rngState,
      tiles: state.tiles.map((t) => [t.id, t.value, t.r, t.c]),
    }),
  );
}

export const kernel2048: GameKernel<State2048, Command2048, Event2048, Config2048> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status === 'over',
  score: (state) => state.score,
  checksum,
};