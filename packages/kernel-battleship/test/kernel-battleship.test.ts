import { describe, expect, it } from 'vitest';
import {
  allShipsSunk,
  BATTLESHIP_FLEETS,
  BATTLESHIP_SIZE,
  cellOf,
  chooseEnemyShot,
  createStateBattleship,
  dispatchBattleship,
  fleetHits,
  fleetRemaining,
  idxOf,
  normalizeConfigBattleship,
  type BattleshipEvent,
  type Ship,
  type ShotMark,
  type StateBattleship,
} from '../src/index';

function ship(id: number, cells: Array<[number, number]>, hits = 0): Ship {
  return {
    id,
    length: cells.length,
    cells: cells.map(([r, c]) => ({ r, c })),
    hits,
    sunk: hits >= cells.length,
  };
}

const EMPTY_MARKS = (): ShotMark[] => Array.from({ length: BATTLESHIP_SIZE * BATTLESHIP_SIZE }, () => 0 as ShotMark);

function baseState(over: Partial<StateBattleship> = {}): StateBattleship {
  const s = createStateBattleship(42, { level: 'normal', fleet: 'light' });
  return {
    ...s,
    phase: 'playing',
    turn: 'player',
    enemyShips: [
      ship(1, [
        [0, 0],
        [0, 1],
        [0, 2],
      ]),
      ship(2, [
        [2, 2],
        [3, 2],
      ]),
      ship(3, [
        [4, 4],
        [4, 5],
      ]),
    ],
    playerShips: [
      ship(10, [
        [7, 0],
        [7, 1],
        [7, 2],
      ]),
      ship(11, [
        [5, 5],
        [6, 5],
      ]),
      ship(12, [
        [1, 6],
        [1, 7],
      ]),
    ],
    ...over,
  };
}

function firedEvent(events: readonly BattleshipEvent[]): Extract<BattleshipEvent, { type: 'fired' }> {
  const ev = events.find((e) => e.type === 'fired');
  if (!ev || ev.type !== 'fired') throw new Error('missing fired event');
  return ev;
}

function validFleet(ships: readonly Ship[], expected: readonly number[]): void {
  expect(ships.map((s) => s.length).sort((a, b) => b - a)).toEqual([...expected].sort((a, b) => b - a));
  const occ = new Set<string>();
  for (const s of ships) {
    expect(s.cells).toHaveLength(s.length);
    for (let i = 0; i < s.cells.length; i++) {
      const p = s.cells[i]!;
      expect(p.r).toBeGreaterThanOrEqual(0);
      expect(p.r).toBeLessThan(BATTLESHIP_SIZE);
      expect(p.c).toBeGreaterThanOrEqual(0);
      expect(p.c).toBeLessThan(BATTLESHIP_SIZE);
      const key = `${p.r},${p.c}`;
      expect(occ.has(key)).toBe(false);
      occ.add(key);
      if (i > 0) {
        const prev = s.cells[i - 1]!;
        expect(Math.abs(p.r - prev.r) + Math.abs(p.c - prev.c)).toBe(1);
        if (i > 1) {
          const first = s.cells[0]!;
          expect(p.r === first.r || p.c === first.c).toBe(true);
        }
      }
    }
  }
}

describe('kernel-battleship setup', () => {
  it('normalizes config and places deterministic, valid, disjoint fleets', () => {
    expect(normalizeConfigBattleship()).toEqual({ level: 'normal', fleet: 'full' });
    expect(normalizeConfigBattleship({ level: 'hard', fleet: 'light' })).toEqual({ level: 'hard', fleet: 'light' });
    expect(normalizeConfigBattleship({ level: 'x', fleet: 'y' })).toEqual({ level: 'normal', fleet: 'full' });

    for (const fleet of ['light', 'full'] as const) {
      const a = createStateBattleship(1234, { level: 'hard', fleet });
      const b = createStateBattleship(1234, { level: 'hard', fleet });
      expect(a).toEqual(b);
      validFleet(a.playerShips, BATTLESHIP_FLEETS[fleet]);
      validFleet(a.enemyShips, BATTLESHIP_FLEETS[fleet]);
      // Within one fleet ships never overlap.
      for (const group of [a.playerShips, a.enemyShips]) {
        const own = new Set<string>();
        for (const s of group) {
          for (const p of s.cells) {
            const k = `${p.r},${p.c}`;
            expect(own.has(k)).toBe(false);
            own.add(k);
          }
        }
      }
      expect(a.phase).toBe('placing');
      expect(a.turn).toBe('player');
      expect(a.shotsOnEnemy).toHaveLength(64);
      expect(a.shotsOnPlayer).toHaveLength(64);
      expect(a.shotsOnEnemy.every((m) => m === 0)).toBe(true);
      expect(fleetRemaining(a.playerShips)).toBe(FLEET_AVAILABLE[fleet]);
      expect(fleetHits(a.playerShips)).toBe(0);
      expect(allShipsSunk(a.playerShips)).toBe(false);
    }
    const other = createStateBattleship(99, { fleet: 'full' });
    expect(other.playerShips).not.toEqual(createStateBattleship(1234, { fleet: 'full' }).playerShips);
  });

  it('shuffles only while placing and starts the duel on demand', () => {
    const s = createStateBattleship(7, { level: 'easy', fleet: 'light' });
    const shuffled = dispatchBattleship(s, { type: 'shuffle' });
    expect(shuffled.events).toEqual([{ type: 'shuffled' }]);
    expect(shuffled.state.phase).toBe('placing');
    expect(shuffled.state.enemyShips).toEqual(s.enemyShips);
    expect(shuffled.state.playerShips).not.toEqual(s.playerShips);
    validFleet(shuffled.state.playerShips, BATTLESHIP_FLEETS.light);
    expect(shuffled.state.rngState).not.toBe(s.rngState);

    expect(dispatchBattleship(s, { type: 'fire', r: 1, c: 1 }).events).toEqual([]);
    const started = dispatchBattleship(shuffled.state, { type: 'start' });
    expect(started.events).toEqual([{ type: 'started' }]);
    expect(started.state.phase).toBe('playing');
    expect(started.state.turn).toBe('player');
    expect(dispatchBattleship(started.state, { type: 'shuffle' }).state).toBe(started.state);
    expect(dispatchBattleship(started.state, { type: 'start' }).state).toBe(started.state);
  });
});

describe('kernel-battleship shots and win conditions', () => {
  it('resolves misses, hits, sinking and rejects invalid shots', () => {
    const s = baseState();
    expect(dispatchBattleship(s, { type: 'enemy-fire' }).state).toBe(s);
    expect(dispatchBattleship(s, { type: 'fire', r: 8, c: 0 }).state).toBe(s);
    expect(dispatchBattleship(s, { type: 'fire', r: -1, c: 0 }).state).toBe(s);
    expect(dispatchBattleship(s, { type: 'fire', r: 1.5, c: 2 }).state).toBe(s);

    const miss = dispatchBattleship(s, { type: 'fire', r: 7, c: 7 });
    expect(firedEvent(miss.events)).toMatchObject({ by: 'player', r: 7, c: 7, result: 'miss' });
    expect(miss.state.shotsOnEnemy[idxOf(7, 7)]).toBe(1);
    expect(miss.state.turn).toBe('enemy');
    expect(miss.state.playerShots).toBe(1);
    // Cannot fire twice or while it is the enemy's turn.
    expect(dispatchBattleship(miss.state, { type: 'fire', r: 7, c: 7 }).state).toBe(miss.state);
    expect(dispatchBattleship(miss.state, { type: 'fire', r: 4, c: 4 }).state).toBe(miss.state);

    const enemy = dispatchBattleship(miss.state, { type: 'enemy-fire' });
    expect(enemy.events[0]?.type).toBe('fired');
    const ev = firedEvent(enemy.events);
    expect(ev.by).toBe('enemy');
    expect(enemy.state.enemyShots).toBe(1);
    expect(enemy.state.turn).toBe('player');
    expect(enemy.state.shotsOnPlayer.filter((m) => m !== 0)).toHaveLength(1);

    const hit1 = dispatchBattleship(baseState(), { type: 'fire', r: 0, c: 0 });
    expect(firedEvent(hit1.events)).toMatchObject({ result: 'hit', shipId: 1 });
    expect(hit1.state.shotsOnEnemy[0]).toBe(2);
    expect(hit1.state.enemyShips[0]!.hits).toBe(1);
    expect(hit1.state.enemyShips[0]!.sunk).toBe(false);

    // Sink the 3-cell ship: all its cells flip to mark 3.
    let s2 = baseState({ turn: 'player' });
    s2 = dispatchBattleship(s2, { type: 'fire', r: 0, c: 0 }).state;
    s2 = dispatchBattleship(s2, { type: 'enemy-fire' }).state;
    s2 = dispatchBattleship(s2, { type: 'fire', r: 0, c: 1 }).state;
    s2 = dispatchBattleship(s2, { type: 'enemy-fire' }).state;
    const sunk = dispatchBattleship(s2, { type: 'fire', r: 0, c: 2 });
    expect(firedEvent(sunk.events)).toMatchObject({ result: 'sunk', shipId: 1 });
    expect([0, 1, 2].map((i) => sunk.state.shotsOnEnemy[i])).toEqual([3, 3, 3]);
    expect(sunk.state.enemyShips[0]!.sunk).toBe(true);
    expect(fleetRemaining(sunk.state.enemyShips)).toBe(2);
    expect(fleetHits(sunk.state.enemyShips)).toBe(3);
  });

  it('ends in a player win after sinking the whole enemy fleet', () => {
    const targets: Array<[number, number]> = [
      [0, 0],
      [0, 1],
      [0, 2],
      [2, 2],
      [3, 2],
      [4, 4],
      [4, 5],
    ];
    let s = baseState({ playerShips: [ship(10, [[7, 0], [7, 1], [7, 2]])], enemyShots: 0 });
    for (let i = 0; i < targets.length; i++) {
      s = { ...s, turn: 'player' };
      const res = dispatchBattleship(s, { type: 'fire', r: targets[i]![0], c: targets[i]![1] });
      if (i === targets.length - 1) {
        expect(firedEvent(res.events).result).toBe('sunk');
        expect(res.events.some((e) => e.type === 'ended' && e.winner === 'player')).toBe(true);
        expect(res.state.phase).toBe('ended');
        expect(res.state.winner).toBe('player');
        expect(allShipsSunk(res.state.enemyShips)).toBe(true);
        expect(dispatchBattleship(res.state, { type: 'enemy-fire' }).state).toBe(res.state);
        expect(dispatchBattleship(res.state, { type: 'fire', r: 6, c: 6 }).state).toBe(res.state);
      } else {
        expect(res.state.phase).toBe('playing');
        s = res.state;
      }
    }
  });

  it('ends in an enemy win when every player ship is sunk', () => {
    const marks = EMPTY_MARKS().map((_, i) => (i === 0 ? 0 : 1)) as ShotMark[];
    const s = baseState({
      turn: 'enemy',
      playerShips: [ship(10, [[0, 0]], 0)],
      shotsOnPlayer: marks,
      enemyShots: 63,
    });
    const res = dispatchBattleship(s, { type: 'enemy-fire' });
    expect(firedEvent(res.events)).toMatchObject({ by: 'enemy', r: 0, c: 0, result: 'sunk' });
    expect(res.events.some((e) => e.type === 'ended' && e.winner === 'enemy')).toBe(true);
    expect(res.state.phase).toBe('ended');
    expect(res.state.winner).toBe('enemy');
  });
});

describe('kernel-battleship AI', () => {
  it('targets adjacent cells after a hit and extends aligned hits', () => {
    const marks = EMPTY_MARKS();
    marks[idxOf(0, 0)] = 2;
    const s = baseState({
      turn: 'enemy',
      level: 'normal',
      playerShips: [ship(10, [[0, 0], [0, 1], [0, 2]], 1)],
      shotsOnPlayer: marks,
    });
    expect(chooseEnemyShot(s).index).toBe(idxOf(0, 1));

    const lineMarks = EMPTY_MARKS();
    lineMarks[idxOf(0, 0)] = 2;
    lineMarks[idxOf(0, 1)] = 2;
    const line = baseState({
      turn: 'enemy',
      level: 'normal',
      playerShips: [ship(10, [[0, 0], [0, 1], [0, 2]], 2)],
      shotsOnPlayer: lineMarks,
    });
    expect(chooseEnemyShot(line).index).toBe(idxOf(0, 2));
  });

  it('hunts deterministically and never repeats a shot', () => {
    const s = baseState({ turn: 'enemy', level: 'hard', shotsOnPlayer: EMPTY_MARKS() });
    const pick = chooseEnemyShot(s);
    const pc = cellOf(pick.index);
    expect((pc.r + pc.c) % 2).toBe(0);
    expect(chooseEnemyShot(s)).toEqual(pick);

    // Repeated enemy turns always land on previously unshot cells.
    let cur = baseState({ turn: 'player', level: 'normal' });
    const seen = new Set<number>();
    for (let round = 0; round < 6; round++) {
      const water = cur.shotsOnEnemy.findIndex((m) => m === 0)!;
      cur = dispatchBattleship(cur, { type: 'fire', r: Math.floor(water / 8), c: water % 8 }).state;
      if (cur.phase === 'ended') break;
      expect(cur.turn).toBe('enemy');
      cur = dispatchBattleship(cur, { type: 'enemy-fire' }).state;
      expect(cur.turn).toBe('player');
      expect(cur.enemyShots).toBe(round + 1);
      expect(cur.lastEnemyShot).not.toBeNull();
      const shot = cur.lastEnemyShot!;
      expect(seen.has(shot)).toBe(false);
      seen.add(shot);
      expect([1, 2, 3]).toContain(cur.shotsOnPlayer[shot]);
    }
    expect(cur.enemyShots).toBeGreaterThanOrEqual(6);
  });
});

const FLEET_AVAILABLE: Record<'light' | 'full', number> = { light: 3, full: 4 };