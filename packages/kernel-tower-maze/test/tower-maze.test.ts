import { describe, expect, it } from 'vitest';
import {
  GUARD_WAVES,
  MAZE_ENEMIES,
  TOWER_MAZE_MAPS,
  TOWER_MAZE_TOWERS,
  createStateTowerMaze,
  currentPath,
  dispatchTowerMaze,
  normalizeConfigTowerMaze,
  pathCellCount,
  stepTowerMaze,
  towerMazeScore,
  towerMazeSummary,
  towerMazeStats,
} from '../src/index';

function run(seconds: number, dt = 1000 / 60) {
  return Math.round((seconds * 1000) / dt);
}

describe('kernel-tower-maze maps & config', () => {
  it('normalizes config and exposes three maps with valid entrances/exits', () => {
    expect(normalizeConfigTowerMaze()).toEqual({ map: 'meadow', rule: 'guard' });
    expect(normalizeConfigTowerMaze({ map: 'frost', rule: 'endless' })).toEqual({ map: 'frost', rule: 'endless' });
    expect(normalizeConfigTowerMaze({ map: 'nope' as never, rule: 'x' as never })).toEqual({ map: 'meadow', rule: 'guard' });
    expect(Object.keys(TOWER_MAZE_MAPS)).toEqual(['meadow', 'dune', 'frost']);
    for (const map of Object.values(TOWER_MAZE_MAPS)) {
      expect(map.rows).toBe(map.grid.length);
      expect(map.grid[map.start.r]?.[map.start.c]).toBe('S');
      expect(map.grid[map.end.r]?.[map.end.c]).toBe('E');
      expect(map.start).not.toEqual(map.end);
    }
  });

  it('starts each map with a clear shortest path and expected starting coins', () => {
    const meadow = createStateTowerMaze({ map: 'meadow' });
    const dune = createStateTowerMaze({ map: 'dune' });
    const frost = createStateTowerMaze({ map: 'frost' });
    expect(pathCellCount(meadow)).toBe(10);
    expect(pathCellCount(dune)).toBe(8);
    expect(pathCellCount(frost)).toBe(16);
    expect(currentPath(meadow)[0]).toEqual(TOWER_MAZE_MAPS.meadow.start);
    expect(currentPath(frost).at(-1)).toEqual(TOWER_MAZE_MAPS.frost.end);
    expect([meadow.coins, dune.coins, frost.coins]).toEqual([140, 130, 150]);
    expect(meadow.totalWaves).toBe(GUARD_WAVES);
    expect(meadow.lives).toBe(10);
    expect(meadow.status).toBe('playing');
    expect(meadow.waveActive).toBe(false);
    const endless = createStateTowerMaze({ map: 'meadow', rule: 'endless' });
    expect(endless.totalWaves).toBe(0);
    expect(endless.coins).toBe(140);
  });

  it('deterministic: same seed/config creates identical state', () => {
    expect(createStateTowerMaze({ map: 'dune', rule: 'endless' }, 3)).toEqual(createStateTowerMaze({ map: 'dune', rule: 'endless' }, 99));
  });
});

describe('kernel-tower-maze building & path shaping', () => {
  it('building a tower spends coins, occupies the cell and lengthens the route', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    const before = pathCellCount(s);
    const res = dispatchTowerMaze(s, { type: 'build', r: 2, c: 4, kind: 'arrow' });
    expect(res.events[0]).toMatchObject({ type: 'built', kind: 'arrow', r: 2, c: 4, cost: TOWER_MAZE_TOWERS.arrow.cost });
    s = res.state;
    expect(s.coins).toBe(140 - 40);
    expect(s.built).toBe(1);
    expect(s.towers).toHaveLength(1);
    expect(pathCellCount(s)).toBeGreaterThan(before);
    expect(currentPath(s).some((p) => p.r === 2 && p.c === 4)).toBe(false);
  });

  it('rejects walls, start/end, out-of-bounds, occupied cells and insufficient coins', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    expect(dispatchTowerMaze(s, { type: 'build', r: 0, c: 4, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'wall' });
    expect(dispatchTowerMaze(s, { type: 'build', r: 10, c: 4, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'wall' });
    expect(dispatchTowerMaze(s, { type: 'build', r: 2, c: 2, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'wall' });
    expect(dispatchTowerMaze(s, { type: 'build', r: -1, c: 0, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'bad-cell' });
    s = dispatchTowerMaze(s, { type: 'build', r: 1, c: 3, kind: 'arrow' }).state;
    expect(dispatchTowerMaze(s, { type: 'build', r: 1, c: 3, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'occupied' });
    const poor = { ...s, coins: 0 };
    expect(dispatchTowerMaze(poor, { type: 'build', r: 1, c: 5, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'poor' });
  });

  it('rejects a placement that would seal the exit', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    // Entrance (0,4) has exactly three open neighbours: (0,3), (0,5), (1,4).
    s = dispatchTowerMaze(s, { type: 'build', r: 0, c: 3, kind: 'arrow' }).state;
    s = dispatchTowerMaze(s, { type: 'build', r: 0, c: 5, kind: 'arrow' }).state;
    const coins = s.coins;
    const blocked = dispatchTowerMaze(s, { type: 'build', r: 1, c: 4, kind: 'arrow' });
    expect(blocked.events[0]).toEqual({ type: 'invalid', reason: 'blocked' });
    expect(blocked.state.coins).toBe(coins);
    expect(blocked.state.towers).toHaveLength(2);
  });

  it('upgrades a tower once, costs coins, and rejects max level / empty cell / poor', () => {
    let s = createStateTowerMaze({ map: 'dune' });
    s = dispatchTowerMaze(s, { type: 'build', r: 4, c: 4, kind: 'arrow' }).state;
    expect(dispatchTowerMaze(s, { type: 'upgrade', r: 0, c: 0 }).events[0]).toEqual({ type: 'invalid', reason: 'no-tower' });
    const up = dispatchTowerMaze(s, { type: 'upgrade', r: 4, c: 4 });
    expect(up.events[0]).toEqual({ type: 'upgraded', kind: 'arrow', r: 4, c: 4, level: 2, cost: 45 });
    s = up.state;
    expect(s.towers[0]?.level).toBe(2);
    expect(s.coins).toBe(130 - 40 - 45);
    expect(dispatchTowerMaze(s, { type: 'upgrade', r: 4, c: 4 }).events[0]).toEqual({ type: 'invalid', reason: 'max-level' });
    const poor = { ...s, coins: 0, towers: [{ ...s.towers[0]!, level: 1 as const }] };
    expect(dispatchTowerMaze(poor, { type: 'upgrade', r: 4, c: 4 }).events[0]).toEqual({ type: 'invalid', reason: 'poor' });
    const base = towerMazeStats('arrow', 1);
    const max = towerMazeStats('arrow', 2);
    expect(max.damage).toBeGreaterThan(base.damage);
    expect(max.range).toBeGreaterThan(base.range);
    expect(max.intervalMs).toBeLessThan(base.intervalMs);
    expect(towerMazeStats('cannon', 2).splash).toBeGreaterThan(towerMazeStats('cannon', 1).splash);
    expect(towerMazeStats('frost', 2).slowMs).toBeGreaterThan(towerMazeStats('frost', 1).slowMs);
  });
});

describe('kernel-tower-maze waves, combat & outcomes', () => {
  it('startWave spawns enemies and runs the wave clock; double start is rejected', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    const started = dispatchTowerMaze(s, { type: 'startWave' });
    expect(started.events).toEqual([{ type: 'wave-start', wave: 1 }]);
    s = started.state;
    expect(s.wave).toBe(1);
    expect(s.waveActive).toBe(true);
    expect(dispatchTowerMaze(s, { type: 'startWave' }).events[0]).toEqual({ type: 'invalid', reason: 'no-wave' });
    const dt = 1000 / 60;
    let spawnedState = s;
    let spawned = false;
    for (let i = 0; i < 20; i += 1) {
      const res = stepTowerMaze(spawnedState, dt);
      spawnedState = res.state;
      if (res.events.some((e) => e.type === 'spawn')) spawned = true;
    }
    expect(spawned).toBe(true);
    expect(spawnedState.enemies.length).toBe(1);
    expect(spawnedState.enemies[0]?.kind).toBe('wisp');
    expect(spawnedState.enemies[0]?.hp).toBe(MAZE_ENEMIES.wisp.hp);
    let movedState = spawnedState;
    for (let i = 0; i < 40; i += 1) movedState = stepTowerMaze(movedState, dt).state;
    expect(movedState.enemies[0]?.t ?? 1).toBeGreaterThan(0);
  });

  it('towers shoot, frost slows, cannon splashes, kills grant coins and score', () => {
    let s = { ...createStateTowerMaze({ map: 'meadow' }), coins: 300 };
    s = dispatchTowerMaze(s, { type: 'build', r: 2, c: 4, kind: 'arrow' }).state;
    s = dispatchTowerMaze(s, { type: 'build', r: 1, c: 3, kind: 'frost' }).state;
    s = dispatchTowerMaze(s, { type: 'build', r: 1, c: 5, kind: 'cannon' }).state;
    expect(s.towers).toHaveLength(3);
    const coinsBefore = s.coins;
    s = dispatchTowerMaze(s, { type: 'startWave' }).state;
    let kills = 0;
    let shots = 0;
    let splashes = 0;
    for (let i = 0; i < run(30); i += 1) {
      const res = stepTowerMaze(s, 1000 / 60);
      s = res.state;
      for (const ev of res.events) {
        if (ev.type === 'shot') {
          shots += 1;
          if (ev.splash) splashes += 1;
        }
        if (ev.type === 'kill') kills += 1;
      }
      if (s.wave === 1 && !s.waveActive) break;
    }
    expect(shots).toBeGreaterThan(5);
    expect(splashes).toBeGreaterThan(0);
    expect(kills).toBeGreaterThan(0);
    expect(s.kills).toBe(kills);
    expect(s.coins).toBeGreaterThan(coinsBefore);
    expect(towerMazeScore(s)).toBeGreaterThan(0);
    expect(towerMazeSummary(s).towers).toBe(3);
  });

  it('reroutes enemies when a tower is built mid-wave and never seals a live enemy in', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    s = dispatchTowerMaze(s, { type: 'startWave' }).state;
    for (let i = 0; i < run(0.5); i += 1) s = stepTowerMaze(s, 1000 / 60).state;
    expect(s.enemies.length).toBeGreaterThan(0);
    const e = s.enemies[0]!;
    expect(e.cell).toEqual({ r: 0, c: 4 });
    // Block the cell two steps ahead while the enemy is walking → the route rewrites and lengthens.
    const res = dispatchTowerMaze(s, { type: 'build', r: 2, c: 4, kind: 'arrow' });
    expect(res.events[0]?.type).toBe('built');
    const rerouted = res.state.enemies.find((x) => x.id === e.id)!;
    expect(rerouted.path[0]).toEqual(e.cell);
    expect(rerouted.path.some((p) => p.r === 2 && p.c === 4)).toBe(false);
    expect(rerouted.path.at(-1)).toEqual(TOWER_MAZE_MAPS.meadow.end);
    expect(rerouted.path.length).toBeGreaterThan(e.path.length);
    expect(rerouted.t).toBe(0); // next cell changed, so walking progress restarts on the new route
    expect(pathCellCount(res.state)).toBeGreaterThan(10);
    // Building on the cell an enemy is currently walking toward is rejected as occupied.
    expect(dispatchTowerMaze(s, { type: 'build', r: 1, c: 4, kind: 'arrow' }).events[0]).toEqual({ type: 'invalid', reason: 'occupied' });
  });

  it('enemies that reach the exit cost lives; zero lives ends the run', () => {
    let s = createStateTowerMaze({ map: 'meadow' });
    s = dispatchTowerMaze(s, { type: 'startWave' }).state;
    const events = [] as string[];
    for (let i = 0; i < run(70) && s.status === 'playing'; i += 1) {
      const res = stepTowerMaze(s, 1000 / 60);
      s = res.state;
      for (const ev of res.events) if (ev.type === 'leak' || ev.type === 'lost') events.push(ev.type);
    }
    expect(events).toContain('leak');
    expect(s.lives).toBeLessThan(10);
    expect(s.leaks).toBeGreaterThan(0);
    // Without towers the first wave drains several lives and endless keeps going.
    let e = createStateTowerMaze({ map: 'meadow', rule: 'endless' });
    for (let i = 0; i < run(80) && e.status === 'playing'; i += 1) {
      if (!e.waveActive) e = dispatchTowerMaze(e, { type: 'startWave' }).state;
      e = stepTowerMaze(e, 1000 / 60).state;
    }
    expect(e.status).toBe('lost');
    expect(e.lives).toBe(0);
    expect(dispatchTowerMaze(e, { type: 'startWave' }).events[0]).toEqual({ type: 'invalid', reason: 'game-over' });
    expect(stepTowerMaze(e, 16).state).toBe(e);
  });

  it('guard mode wins after clearing all 8 waves with a planned defense', () => {
    let s = createStateTowerMaze({ map: 'meadow', rule: 'guard' });
    const plan: Array<[number, number, 'arrow']> = [
      [2, 4, 'arrow'],
      [1, 3, 'arrow'],
      [1, 5, 'arrow'],
      [4, 4, 'arrow'],
      [4, 3, 'arrow'],
      [7, 4, 'arrow'],
    ];
    let placed = 0;
    let ticks = 0;
    let sawWon = false;
    while (s.status === 'playing' && ticks < 20000) {
      ticks += 1;
      while (placed < plan.length) {
        const [r, c, kind] = plan[placed]!;
        const res = dispatchTowerMaze(s, { type: 'build', r, c, kind });
        if (res.events[0]?.type === 'built') {
          s = res.state;
          placed += 1;
        } else break;
      }
      if (!s.waveActive) {
        const start = dispatchTowerMaze(s, { type: 'startWave' });
        if (start.events[0]?.type === 'wave-start') s = start.state;
        else break;
      }
      const res = stepTowerMaze(s, 1000 / 60);
      s = res.state;
      if (res.events.some((e) => e.type === 'won')) sawWon = true;
    }
    expect(sawWon).toBe(true);
    expect(s.status).toBe('won');
    expect(s.wave).toBe(8);
    expect(s.waveActive).toBe(false);
    expect(s.towers).toHaveLength(6);
    expect(s.kills).toBeGreaterThan(40);
    expect(towerMazeScore(s)).toBeGreaterThan(600);
    expect(dispatchTowerMaze(s, { type: 'startWave' }).events[0]).toEqual({ type: 'invalid', reason: 'game-over' });
  });

  it('endless mode keeps scaling waves without a victory cap', () => {
    let s = createStateTowerMaze({ map: 'dune', rule: 'endless' });
    // Strong defense: place & upgrade a full ring around the middle lane.
    const cells: Array<[number, number]> = [
      [4, 4],
      [6, 4],
      [4, 3],
      [6, 3],
      [4, 5],
      [6, 5],
    ];
    let ticks = 0;
    while (s.status === 'playing' && ticks < 60000 && s.wave < 4) {
      ticks += 1;
      for (const [r, c] of cells) {
        if (s.coins >= 60 && !s.towers.some((t) => t.r === r && t.c === c)) {
          s = dispatchTowerMaze(s, { type: 'build', r, c, kind: 'arrow' }).state;
        }
      }
      if (!s.waveActive) s = dispatchTowerMaze(s, { type: 'startWave' }).state;
      s = stepTowerMaze(s, 1000 / 60).state;
    }
    expect(s.status).toBe('playing');
    expect(s.wave).toBeGreaterThanOrEqual(4);
    expect(s.totalWaves).toBe(0);
  });
});