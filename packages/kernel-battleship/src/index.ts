// @games/kernel-battleship — naval grid duel with hidden fleets (0.15.0).
// Two 8×8 boards: players shuffle/start their own fleet, then trade shots
// against a deterministic hunt/target AI. Uses @games/board for grids and
// neighbour geometry and @games/core's serializable Rng for repeatable fleets.
import { createGrid, inBounds, neighbors4, type Cell } from '@games/board';
import { Rng } from '@games/core';

export type BattleshipSize = 8;
export type BattleshipLevel = 'easy' | 'normal' | 'hard';
export type BattleshipFleet = 'light' | 'full';
/** 0 = unknown, 1 = miss, 2 = hit (ship not yet sunk), 3 = sunk ship cell. */
export type ShotMark = 0 | 1 | 2 | 3;
export type BattleshipPhase = 'placing' | 'playing' | 'ended';
export type BattleshipSide = 'player' | 'enemy';

export const BATTLESHIP_SIZE: BattleshipSize = 8;
const BOARD = { rows: BATTLESHIP_SIZE, cols: BATTLESHIP_SIZE } as const;

export interface ConfigBattleship {
  level?: BattleshipLevel;
  fleet?: BattleshipFleet;
}

export interface NormalizedConfigBattleship {
  level: BattleshipLevel;
  fleet: BattleshipFleet;
}

/** Fleet compositions by length; `light` is a quick 3-ship duel, `full` a 4-ship classic. */
export const BATTLESHIP_FLEETS: Record<BattleshipFleet, readonly number[]> = {
  light: [3, 2, 2],
  full: [4, 3, 3, 2],
};

export interface Ship {
  readonly id: number;
  readonly length: number;
  readonly cells: readonly Cell[];
  readonly hits: number;
  readonly sunk: boolean;
}

export interface StateBattleship {
  readonly level: BattleshipLevel;
  readonly fleet: BattleshipFleet;
  readonly phase: BattleshipPhase;
  readonly playerShips: readonly Ship[];
  readonly enemyShips: readonly Ship[];
  /** What the player knows about the enemy board (64 cells, row-major). */
  readonly shotsOnEnemy: readonly ShotMark[];
  /** Shots the enemy has fired at the player board (64 cells, row-major). */
  readonly shotsOnPlayer: readonly ShotMark[];
  readonly turn: BattleshipSide;
  readonly winner: BattleshipSide | null;
  readonly playerShots: number;
  readonly enemyShots: number;
  readonly lastPlayerShot: number | null;
  readonly lastEnemyShot: number | null;
  readonly seed: number;
  readonly rngState: number;
}

export type BattleshipCommand =
  | { type: 'shuffle' }
  | { type: 'start' }
  | { type: 'fire'; r: number; c: number }
  | { type: 'enemy-fire' };

export type BattleshipEvent =
  | { type: 'shuffled' }
  | { type: 'started' }
  | { type: 'fired'; by: BattleshipSide; r: number; c: number; result: 'miss' | 'hit' | 'sunk'; shipId?: number }
  | { type: 'ended'; winner: BattleshipSide };

export interface BattleshipStep {
  state: StateBattleship;
  events: BattleshipEvent[];
}

const LEVELS: readonly BattleshipLevel[] = ['easy', 'normal', 'hard'];
const FLEET_KEYS: readonly BattleshipFleet[] = ['light', 'full'];

export function normalizeConfigBattleship(
  raw?: { level?: unknown; fleet?: unknown } | null,
): NormalizedConfigBattleship {
  const level: BattleshipLevel = (LEVELS as readonly unknown[]).includes(raw?.level)
    ? (raw!.level as BattleshipLevel)
    : 'normal';
  const fleet: BattleshipFleet = (FLEET_KEYS as readonly unknown[]).includes(raw?.fleet)
    ? (raw!.fleet as BattleshipFleet)
    : 'full';
  return { level, fleet };
}

function idxOf(r: number, c: number): number {
  return r * BATTLESHIP_SIZE + c;
}

function cellOf(idx: number): Cell {
  return { r: Math.floor(idx / BATTLESHIP_SIZE), c: idx % BATTLESHIP_SIZE };
}

function shipAt(ships: readonly Ship[], r: number, c: number): Ship | undefined {
  return ships.find((s) => s.cells.some((p) => p.r === r && p.c === c));
}

function placeFleet(lengths: readonly number[], rng: Rng, idOffset: number): Ship[] {
  const size = BATTLESHIP_SIZE;
  const occ = createGrid(size, size, () => false);
  const ships: Ship[] = [];

  for (const length of lengths) {
    let placed: Cell[] | null = null;
    const fits = (r: number, c: number, horizontal: boolean): Cell[] | null => {
      if (!inBounds(BOARD, r, c)) return null;
      if (horizontal && c + length > size) return null;
      if (!horizontal && r + length > size) return null;
      const cells: Cell[] = [];
      for (let k = 0; k < length; k++) {
        const rr = horizontal ? r : r + k;
        const cc = horizontal ? c + k : c;
        if (occ[rr]![cc]) return null;
        cells.push({ r: rr, c: cc });
      }
      return cells;
    };

    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      const horizontal = rng.next() < 0.5;
      const r = rng.int(0, size);
      const c = rng.int(0, size);
      placed = fits(r, c, horizontal);
    }
    if (!placed) {
      outer: for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          for (const horizontal of [true, false]) {
            const cells = fits(r, c, horizontal);
            if (cells) {
              placed = cells;
              break outer;
            }
          }
        }
      }
    }
    if (!placed) throw new Error('battleship: could not place fleet');
    for (const p of placed) occ[p.r]![p.c] = true;
    ships.push({ id: idOffset + ships.length, length, cells: placed, hits: 0, sunk: false });
  }
  return ships;
}

export function createStateBattleship(
  seed: number,
  raw?: { level?: unknown; fleet?: unknown } | null,
): StateBattleship {
  const config = normalizeConfigBattleship(raw);
  const lengths = BATTLESHIP_FLEETS[config.fleet];
  const rng = new Rng(seed);
  const enemyShips = placeFleet(lengths, rng, 0);
  const playerShips = placeFleet(lengths, rng, 10);
  return {
    level: config.level,
    fleet: config.fleet,
    phase: 'placing',
    playerShips,
    enemyShips,
    shotsOnEnemy: Array.from({ length: BATTLESHIP_SIZE * BATTLESHIP_SIZE }, () => 0 as ShotMark),
    shotsOnPlayer: Array.from({ length: BATTLESHIP_SIZE * BATTLESHIP_SIZE }, () => 0 as ShotMark),
    turn: 'player',
    winner: null,
    playerShots: 0,
    enemyShots: 0,
    lastPlayerShot: null,
    lastEnemyShot: null,
    seed: seed >>> 0,
    rngState: rng.state,
  };
}

function cloneShips(ships: readonly Ship[]): Ship[] {
  return ships.map((s) => ({ ...s, cells: s.cells.map((p) => ({ ...p })) }));
}

export function fleetRemaining(ships: readonly Ship[]): number {
  return ships.filter((s) => !s.sunk).length;
}

export function fleetHits(ships: readonly Ship[]): number {
  return ships.reduce((n, s) => n + s.hits, 0);
}

export function allShipsSunk(ships: readonly Ship[]): boolean {
  return ships.length > 0 && ships.every((s) => s.sunk);
}

function applyShot(
  state: StateBattleship,
  by: BattleshipSide,
  targetIdx: number,
): { state: StateBattleship; event: Extract<BattleshipEvent, { type: 'fired' }>; ended: boolean } {
  const { r, c } = cellOf(targetIdx);
  const shootingPlayer = by === 'player';
  let ships = cloneShips(shootingPlayer ? state.enemyShips : state.playerShips);
  const marks = (shootingPlayer ? state.shotsOnEnemy : state.shotsOnPlayer).slice() as ShotMark[];
  const ship = ships.find((s) => s.cells.some((p) => p.r === r && p.c === c));

  let result: 'miss' | 'hit' | 'sunk' = 'miss';
  let shipId: number | undefined;
  if (!ship) {
    marks[targetIdx] = 1;
  } else {
    shipId = ship.id;
    const hits = ship.hits + 1;
    const sunk = hits >= ship.length;
    ships = ships.map((s) => (s.id === ship.id ? { ...s, hits, sunk } : s));
    if (sunk) {
      result = 'sunk';
      for (const p of ship.cells) marks[idxOf(p.r, p.c)] = 3;
    } else {
      result = 'hit';
      marks[targetIdx] = 2;
    }
  }

  const ended = allShipsSunk(ships);
  const next: StateBattleship = {
    ...state,
    enemyShips: shootingPlayer ? (ships as Ship[]) : state.enemyShips,
    playerShips: shootingPlayer ? state.playerShips : (ships as Ship[]),
    shotsOnEnemy: shootingPlayer ? (marks as ShotMark[]) : state.shotsOnEnemy,
    shotsOnPlayer: shootingPlayer ? state.shotsOnPlayer : (marks as ShotMark[]),
    playerShots: state.playerShots + (shootingPlayer ? 1 : 0),
    enemyShots: state.enemyShots + (shootingPlayer ? 0 : 1),
    lastPlayerShot: shootingPlayer ? targetIdx : state.lastPlayerShot,
    lastEnemyShot: shootingPlayer ? state.lastEnemyShot : targetIdx,
    phase: ended ? 'ended' : state.phase,
    winner: ended ? by : state.winner,
    turn: ended ? state.turn : shootingPlayer ? 'enemy' : 'player',
  };
  return {
    state: next,
    event: { type: 'fired', by, r, c, result, ...(shipId !== undefined ? { shipId } : {}) },
    ended,
  };
}

function candidateTargets(marks: readonly ShotMark[]): number[] {
  const hits: Cell[] = [];
  for (let i = 0; i < marks.length; i++) {
    if (marks[i] === 2) hits.push(cellOf(i));
  }
  if (hits.length === 0) return [];
  const seen = new Set<number>();
  const candidates: number[] = [];
  for (const h of hits) {
    for (const n of neighbors4(BOARD, h.r, h.c)) {
      const ni = idxOf(n.r, n.c);
      if (marks[ni] === 0 && !seen.has(ni)) {
        seen.add(ni);
        candidates.push(ni);
      }
    }
  }
  return candidates;
}

function targetScore(marks: readonly ShotMark[], idx: number): number {
  const { r, c } = cellOf(idx);
  let score = 0;
  let adjacentHits = 0;
  for (const n of neighbors4(BOARD, r, c)) {
    if (marks[idxOf(n.r, n.c)] !== 2) continue;
    adjacentHits += 1;
    const dr = n.r - r;
    const dc = n.c - c;
    const beyond = { r: n.r + dr, c: n.c + dc };
    if (inBounds(BOARD, beyond.r, beyond.c)) {
      const mark = marks[idxOf(beyond.r, beyond.c)];
      if (mark === 2) score += 36; // extend a line of two known hits
      else if (mark === 0) score += 10; // keep pressing along a possible ship
    }
  }
  score += adjacentHits * 18;
  if (adjacentHits >= 2) score += 24; // cross-fire between hits
  return score;
}

function pickUnknown(
  unknown: readonly number[],
  spread: 'any' | 'parity',
  rng: Rng,
  parityChance: number,
): number {
  if (unknown.length === 0) throw new Error('battleship: no unknown cells');
  if (spread === 'parity') {
    const even: number[] = [];
    for (const idx of unknown) {
      const { r, c } = cellOf(idx);
      if ((r + c) % 2 === 0) even.push(idx);
    }
    if (even.length > 0) return rng.pick(even);
  } else if (parityChance > 0 && rng.next() < parityChance) {
    const even = unknown.filter((idx) => {
      const { r, c } = cellOf(idx);
      return (r + c) % 2 === 0;
    });
    if (even.length > 0) return rng.pick(even);
  }
  return rng.pick(unknown);
}

/** Pick the enemy's next shot using state-local data; returns the cell index and next RNG state. */
export function chooseEnemyShot(state: StateBattleship): { index: number; rngState: number } {
  const marks = state.shotsOnPlayer;
  const unknown: number[] = [];
  for (let i = 0; i < marks.length; i++) if (marks[i] === 0) unknown.push(i);
  if (unknown.length === 0) throw new Error('battleship: player board is full');

  const rng = new Rng(state.rngState);
  const candidates = candidateTargets(marks);
  let index: number;
  if (candidates.length > 0 && (state.level !== 'easy' || rng.next() < 0.35)) {
    if (state.level === 'easy') {
      index = candidates[0]!;
    } else {
      const scored = candidates
        .map((idx) => ({ idx, score: targetScore(marks, idx) }))
        .sort((a, b) => b.score - a.score || a.idx - b.idx);
      index = scored[0]!.idx;
    }
  } else if (state.level === 'easy') {
    index = pickUnknown(unknown, 'any', rng, 0);
  } else if (state.level === 'normal') {
    index = pickUnknown(unknown, 'any', rng, 0.7);
  } else {
    index = pickUnknown(unknown, 'parity', rng, 1);
  }
  return { index, rngState: rng.state };
}

export function dispatchBattleship(state: StateBattleship, command: BattleshipCommand): BattleshipStep {
  if (command.type === 'shuffle') {
    if (state.phase !== 'placing') return { state, events: [] };
    const rng = new Rng(state.rngState);
    const playerShips = placeFleet(BATTLESHIP_FLEETS[state.fleet], rng, 10);
    return {
      state: { ...state, playerShips, rngState: rng.state },
      events: [{ type: 'shuffled' }],
    };
  }
  if (command.type === 'start') {
    if (state.phase !== 'placing') return { state, events: [] };
    return {
      state: { ...state, phase: 'playing', turn: 'player' },
      events: [{ type: 'started' }],
    };
  }
  if (command.type === 'fire') {
    if (state.phase !== 'playing' || state.turn !== 'player') return { state, events: [] };
    if (!Number.isInteger(command.r) || !Number.isInteger(command.c)) return { state, events: [] };
    if (!inBounds(BOARD, command.r, command.c)) return { state, events: [] };
    const idx = idxOf(command.r, command.c);
    if (state.shotsOnEnemy[idx] !== 0) return { state, events: [] };
    const { state: next, event, ended } = applyShot(state, 'player', idx);
    const events: BattleshipEvent[] = [event];
    if (ended) events.push({ type: 'ended', winner: 'player' });
    return { state: next, events };
  }
  if (command.type === 'enemy-fire') {
    if (state.phase !== 'playing' || state.turn !== 'enemy') return { state, events: [] };
    const { index, rngState } = chooseEnemyShot(state);
    const withRng = { ...state, rngState };
    const { state: next, event, ended } = applyShot(withRng, 'enemy', index);
    const events: BattleshipEvent[] = [event];
    if (ended) events.push({ type: 'ended', winner: 'enemy' });
    return { state: next, events };
  }
  return { state, events: [] };
}

// Expose coordinate and fleet lookup helpers for templates and tests.
export { cellOf, idxOf, shipAt };