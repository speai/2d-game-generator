import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  Command2248,
  Config2248,
  Dir2248,
  Event2248,
  State2248,
  Tile2248,
  TileMerge,
  TileMove,
} from './types';

export const KERNEL_ID = 'grid-2248';
export const KERNEL_VERSION = '1.0.0';

const DEFAULT_SIZE = 4;
const DEFAULT_TARGET = 2048;
const SPAWN_FOUR_CHANCE = 0.1;
const MIN_SIZE = 3;
const MAX_SIZE = 6;

const DIAGONAL_DIRS: readonly Dir2248[] = ['up-left', 'up-right', 'down-left', 'down-right'];

/** Clamp/normalize untrusted config (JSON, generator answers, window config). */
export function normalizeConfig2248(config: Config2248 | undefined): {
  size: number;
  target: number;
  diagonals: boolean;
} {
  const rawSize = Number(config?.size);
  const size = Number.isFinite(rawSize) ? Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.floor(rawSize))) : DEFAULT_SIZE;
  const rawTarget = Number(config?.target);
  const target =
    Number.isFinite(rawTarget) && rawTarget >= 64 && rawTarget <= 131072 ? Math.floor(rawTarget) : DEFAULT_TARGET;
  return { size, target, diagonals: config?.diagonals === true };
}

/** Cells of each line ordered from the edge tiles move toward. */
export function lineCells(size: number, dir: Dir2248): { r: number; c: number }[][] {
  const lines: { r: number; c: number }[][] = [];
  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < size; r++) {
      const line: { r: number; c: number }[] = [];
      for (let j = 0; j < size; j++) line.push({ r, c: dir === 'left' ? j : size - 1 - j });
      lines.push(line);
    }
    return lines;
  }
  if (dir === 'up' || dir === 'down') {
    for (let c = 0; c < size; c++) {
      const line: { r: number; c: number }[] = [];
      for (let j = 0; j < size; j++) line.push({ r: dir === 'up' ? j : size - 1 - j, c });
      lines.push(line);
    }
    return lines;
  }
  if (dir === 'up-left' || dir === 'down-right') {
    // Lines of constant (r - c). Destination edge: top-left for up-left, bottom-right for down-right.
    for (let d = -(size - 1); d <= size - 1; d++) {
      const line: { r: number; c: number }[] = [];
      for (let r = 0; r < size; r++) {
        const c = r - d;
        if (c >= 0 && c < size) line.push({ r, c });
      }
      if (dir === 'down-right') line.reverse();
      lines.push(line);
    }
    return lines;
  }
  // up-right / down-left: lines of constant (r + c). Destination edge: top-right for up-right.
  for (let s = 0; s <= 2 * (size - 1); s++) {
    const line: { r: number; c: number }[] = [];
    for (let r = 0; r < size; r++) {
      const c = s - r;
      if (c >= 0 && c < size) line.push({ r, c });
    }
    if (dir === 'down-left') line.reverse();
    lines.push(line);
  }
  return lines;
}

function hasMoves(tiles: readonly Tile2248[], size: number, diagonals: boolean): boolean {
  const grid: (Tile2248 | null)[] = new Array(size * size).fill(null);
  for (const t of tiles) grid[t.r * size + t.c] = t;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = grid[r * size + c];
      if (!tile) return true;
      const right = c + 1 < size ? grid[r * size + c + 1] : null;
      if (right && right.value === tile.value) return true;
      const down = r + 1 < size ? grid[(r + 1) * size + c] : null;
      if (down && down.value === tile.value) return true;
      if (diagonals) {
        const dr = r + 1 < size && c + 1 < size ? grid[(r + 1) * size + c + 1] : null;
        if (dr && dr.value === tile.value) return true;
        const dl = r + 1 < size && c - 1 >= 0 ? grid[(r + 1) * size + c - 1] : null;
        if (dl && dl.value === tile.value) return true;
      }
    }
  }
  return false;
}

function spawnTile(state: State2248): { state: State2248; tile: Tile2248 | null } {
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
  const tile: Tile2248 = { id: state.nextTileId, value, r: cell.r, c: cell.c };
  return {
    state: { ...state, tiles: [...state.tiles, tile], nextTileId: state.nextTileId + 1, rngState: rng.state },
    tile,
  };
}

function createInitialState(seed: number, config: Config2248 = {}): State2248 {
  const cfg = normalizeConfig2248(config);
  let state: State2248 = {
    size: cfg.size,
    tiles: [],
    nextTileId: 1,
    score: 0,
    moves: 0,
    target: cfg.target,
    targetReached: false,
    diagonals: cfg.diagonals,
    status: 'playing',
    rngState: new Rng(seed).state,
  };
  const count = Math.max(1, Math.min(cfg.size * cfg.size - 1, config.seedTiles ?? 2));
  for (let i = 0; i < count; i++) state = spawnTile(state).state;
  return state;
}

function dispatch(state: State2248, command: Command2248): StepResult<State2248, Event2248> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  if (!state.diagonals && DIAGONAL_DIRS.includes(command.dir)) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const n = state.size;
  const grid: (Tile2248 | null)[] = new Array(n * n).fill(null);
  for (const t of state.tiles) grid[t.r * n + t.c] = t;

  const moves: TileMove[] = [];
  const merges: TileMerge[] = [];
  const nextTiles: Tile2248[] = [];
  let gained = 0;

  for (const line of lineCells(n, command.dir)) {
    const seq: Tile2248[] = [];
    for (const { r, c } of line) {
      const t = grid[r * n + c];
      if (t) seq.push(t);
    }
    let out = 0;
    let i = 0;
    while (i < seq.length) {
      const tile = seq[i] as Tile2248;
      const next = i + 1 < seq.length ? (seq[i + 1] as Tile2248) : null;
      const slot = line[out] as { r: number; c: number };
      if (next && next.value === tile.value) {
        const value = tile.value * 2;
        nextTiles.push({ id: tile.id, value, r: slot.r, c: slot.c });
        if (tile.r !== slot.r || tile.c !== slot.c) {
          moves.push({ id: tile.id, fromR: tile.r, fromC: tile.c, toR: slot.r, toC: slot.c });
        }
        moves.push({ id: next.id, fromR: next.r, fromC: next.c, toR: slot.r, toC: slot.c });
        merges.push({ survivorId: tile.id, consumedId: next.id, r: slot.r, c: slot.c, value, gained: value });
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

  if (moves.length === 0 && merges.length === 0) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const events: Event2248[] = [];
  if (moves.length > 0) events.push({ type: 'slide', moves });
  if (merges.length > 0) events.push({ type: 'merge', merges });

  const score = state.score + gained;
  if (gained > 0) events.push({ type: 'score', gained, total: score });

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

  let tiles: Tile2248[] = nextTiles;
  let nextTileId = state.nextTileId;
  if (empties.length > 0) {
    const value = rng.next() < SPAWN_FOUR_CHANCE ? 4 : 2;
    const cell = empties[rng.int(0, empties.length)] as { r: number; c: number };
    const spawned: Tile2248 = { id: nextTileId++, value, r: cell.r, c: cell.c };
    tiles = [...nextTiles, spawned];
    events.push({ type: 'spawn', tileId: spawned.id, r: spawned.r, c: spawned.c, value: spawned.value });
  }

  let targetReached = state.targetReached;
  const maxValue = tiles.reduce((max, t) => Math.max(max, t.value), 0);
  if (!targetReached && maxValue >= state.target) {
    targetReached = true;
    events.push({ type: 'target', value: maxValue });
  }

  const over = !hasMoves(tiles, n, state.diagonals);
  if (over) events.push({ type: 'gameover' });

  const next: State2248 = {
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

function checksum(state: State2248): string {
  return fnv1a(
    JSON.stringify({
      size: state.size,
      score: state.score,
      moves: state.moves,
      status: state.status,
      targetReached: state.targetReached,
      diagonals: state.diagonals,
      nextTileId: state.nextTileId,
      rngState: state.rngState,
      tiles: state.tiles.map((t) => [t.id, t.value, t.r, t.c]),
    }),
  );
}

export const kernel2248: GameKernel<State2248, Command2248, Event2248, Config2248> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status === 'over',
  score: (state) => state.score,
  checksum,
};