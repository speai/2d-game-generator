import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  BULLET_R,
  BULLET_SPEED,
  DROP_R,
  FIRE_INTERVAL_MS,
  FIRST_SPAWN_MS,
  INVULN_MS,
  LIVES,
  MAX_WEAPON,
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
  PLAYER_R,
  PLAYER_Y,
  WORLD_H,
  WORLD_W,
  DIFFICULTY_TUNING,
  createShooterState,
  kernelShooter,
  normalizeConfigShooter,
  spawnIntervalMs,
  type CommandShooter,
  type ConfigShooter,
  type Enemy,
  type EnemyBullet,
  type Pickup,
  type PlayerBullet,
  type StateShooter,
} from '../src';

const tick = (state: StateShooter, dtMs: number) => kernelShooter.tick!(state, dtMs);

function mk(seed = 5, cfg: ConfigShooter = {}): StateShooter {
  return kernelShooter.createInitialState(seed, cfg);
}

/** Keep the background quiet so crafted props are the only actors. */
function quiet(state: StateShooter): StateShooter {
  return { ...state, fireInMs: 99999, spawnInMs: 99999 };
}

function mkEnemy(over: Partial<Enemy> = {}): Enemy {
  return {
    id: 800,
    kind: 'scout',
    x: 180,
    y: 100,
    vx: 0,
    vy: 0,
    r: 13,
    hp: 1,
    hpMax: 1,
    score: 10,
    fireInMs: 0,
    ...over,
  };
}

function setEnemies(state: StateShooter, enemies: Enemy[]): StateShooter {
  return { ...quiet(state), enemies };
}

describe('kernel-shooter config & setup', () => {
  it('normalizes config with defaults and rejects unknown values', () => {
    expect(normalizeConfigShooter()).toEqual({ difficulty: 'normal', density: 'normal', powerups: true });
    expect(normalizeConfigShooter({ difficulty: 'hard', density: 'dense', powerups: false })).toEqual({
      difficulty: 'hard',
      density: 'dense',
      powerups: false,
    });
    const bad = normalizeConfigShooter({ difficulty: 'god' as never, density: 'mega' as never });
    expect(bad.difficulty).toBe('normal');
    expect(bad.density).toBe('normal');
    expect(normalizeConfigShooter({ powerups: false }).powerups).toBe(false);
  });

  it('creates a playing state with 3 lives, centred ship, level-1 gun and no shield', () => {
    const s = mk(1);
    expect(s.status).toBe('playing');
    expect(s.lives).toBe(LIVES);
    expect(s.score).toBe(0);
    expect(s.kills).toBe(0);
    expect(s.weaponLevel).toBe(1);
    expect(s.shield).toBe(false);
    expect(s.player.x).toBe(WORLD_W / 2);
    expect(s.player.y).toBe(PLAYER_Y);
    expect(s.player.r).toBe(PLAYER_R);
    expect(s.bullets).toHaveLength(0);
    expect(s.enemies).toHaveLength(0);
    expect(s.spawnInMs).toBe(FIRST_SPAWN_MS);
    expect(createShooterState(1).player.x).toBe(WORLD_W / 2);
  });

  it('difficulty tunes speed / spawn / fire; density tunes spawn cadence', () => {
    expect(DIFFICULTY_TUNING.hard.speedMul).toBeGreaterThan(DIFFICULTY_TUNING.easy.speedMul);
    expect(DIFFICULTY_TUNING.hard.bulletSpeed).toBeGreaterThan(DIFFICULTY_TUNING.easy.bulletSpeed);
    const easy = mk(1, { difficulty: 'easy' });
    const hard = mk(1, { difficulty: 'hard' });
    expect(spawnIntervalMs(easy)).toBeGreaterThan(spawnIntervalMs(hard));
    expect(hard.speedMul).toBeGreaterThan(easy.speedMul);
    const sparse = mk(1, { density: 'sparse' });
    const dense = mk(1, { density: 'dense' });
    expect(spawnIntervalMs(dense)).toBeLessThan(spawnIntervalMs(sparse));
    // cadence ramps up over time
    const late = { ...hard, elapsedMs: 90000 };
    expect(spawnIntervalMs(late)).toBeLessThan(spawnIntervalMs(hard));
  });
});

describe('kernel-shooter movement & auto fire', () => {
  it('moveTo clamps destinations and rejects bad input', () => {
    const s = mk();
    const hi = kernelShooter.dispatch(s, { type: 'moveTo', x: 9999, y: 9999 });
    expect(hi.state.player.tx).toBe(PLAYER_MAX_X);
    expect(hi.state.player.ty).toBe(PLAYER_MAX_Y);
    const lo = kernelShooter.dispatch(s, { type: 'moveTo', x: -100, y: -100 });
    expect(lo.state.player.tx).toBe(PLAYER_MIN_X);
    expect(lo.state.player.ty).toBe(PLAYER_MIN_Y);
    const bad = kernelShooter.dispatch(s, { type: 'moveTo', x: Number.NaN, y: 200 });
    expect(bad.events[0]).toEqual({ type: 'invalid', reason: 'range' });
    const unknown = kernelShooter.dispatch(s, { type: 'nope' } as unknown as CommandShooter);
    expect(unknown.events[0]).toEqual({ type: 'invalid', reason: 'range' });
  });

  it('player chases the pointer target at a capped speed', () => {
    const s = quiet(kernelShooter.dispatch(mk(), { type: 'moveTo', x: 60, y: 300 }).state);
    const before = s.player.x;
    const one = tick(s, 16).state;
    // 620 px/s * 16ms ≈ 9.9 px total, split across the diagonal — never teleports
    expect(before - one.player.x).toBeLessThanOrEqual(10);
    expect(before - one.player.x).toBeGreaterThan(3);
    expect(one.player.y).toBeLessThan(s.player.y);
    let cur = one;
    for (let i = 0; i < 120; i++) cur = tick(cur, 16).state;
    expect(cur.player.x).toBeCloseTo(60, 2);
    expect(cur.player.y).toBeCloseTo(300, 2);
  });

  it('auto fires one bullet roughly every FIRE_INTERVAL_MS straight up', () => {
    let s = mk();
    let shots = 0;
    let firstBullet: PlayerBullet | undefined;
    for (let i = 0; i < 6; i++) {
      const res = tick(s, 16);
      s = res.state;
      for (const ev of res.events) if (ev.type === 'shoot') shots++;
      if (!firstBullet && s.bullets.length > 0) firstBullet = s.bullets[0];
    }
    expect(shots).toBe(1);
    expect(firstBullet).toBeDefined();
    expect(firstBullet?.vy).toBe(-BULLET_SPEED);
    expect(firstBullet?.vx).toBe(0);
    expect(firstBullet?.r).toBe(BULLET_R);
    expect(firstBullet!.y).toBeLessThan(s.player.y);

    let shots2 = 0;
    for (let i = 0; i < 60; i++) {
      const res = tick(s, 16);
      s = res.state;
      for (const ev of res.events) if (ev.type === 'shoot') shots2++;
    }
    // ~960ms → ~4-5 more volleys at 200ms cadence (allow ±1 for substep rounding)
    expect(shots2).toBeGreaterThanOrEqual(4);
    expect(shots2).toBeLessThanOrEqual(6);
    expect(FIRE_INTERVAL_MS).toBe(200);
  });

  it('weapon levels fire 1 / 2 / 3 streams (spread at level 3)', () => {
    const level2 = tick({ ...quiet(mk()), weaponLevel: 2, fireInMs: 1 }, 16).state;
    expect(level2.bullets).toHaveLength(2);
    const xs2 = level2.bullets.map((b) => b.x).sort((a, b) => a - b);
    expect(xs2[1]! - xs2[0]!).toBeCloseTo(16, 3);
    expect(level2.bullets.every((b) => b.vx === 0)).toBe(true);

    const level3 = tick({ ...quiet(mk()), weaponLevel: 3, fireInMs: 1 }, 16).state;
    expect(level3.bullets).toHaveLength(3);
    const vxs = level3.bullets.map((b) => b.vx).sort((a, b) => a - b);
    expect(vxs[0]).toBeLessThan(0);
    expect(vxs[1]).toBe(0);
    expect(vxs[2]).toBeGreaterThan(0);
    expect(MAX_WEAPON).toBe(3);
  });
});

describe('kernel-shooter spawning & combat', () => {
  it('spawns an enemy after the first spawn delay and resets the timer', () => {
    let s = mk(3);
    let spawned = 0;
    for (let i = 0; i < 10; i++) {
      const res = tick(s, 48);
      s = res.state;
      for (const ev of res.events) {
        if (ev.type === 'spawn') spawned++;
        if (ev.type === 'shoot') break;
      }
    }
    expect(spawned).toBeGreaterThanOrEqual(1);
    expect(s.enemies.length).toBeGreaterThanOrEqual(1);
    const e = s.enemies[0] as Enemy;
    expect(e.kind).toBe('scout');
    expect(e.y).toBeLessThan(0);
    expect(e.x).toBeGreaterThanOrEqual(34);
    expect(e.x).toBeLessThanOrEqual(WORLD_W - 34);
    expect(s.spawnInMs).toBeGreaterThan(0);
    expect(s.elapsedMs).toBeCloseTo(480, 3);
  });

  it('a player bullet destroys a scout, removes both, and awards its score', () => {
    const base = quiet(mk());
    const s: StateShooter = {
      ...base,
      bullets: [{ id: 900, x: 180, y: 100, vx: 0, vy: -BULLET_SPEED, r: BULLET_R }],
      enemies: [mkEnemy({ x: 180, y: 84, r: 13, hp: 1, hpMax: 1, score: 10 })],
    };
    const res = tick(s, 16);
    const hit = res.events.find((e) => e.type === 'hit');
    expect(hit).toMatchObject({ type: 'hit', kind: 'scout', destroyed: true, gained: 10, score: 10 });
    expect(res.state.enemies).toHaveLength(0);
    expect(res.state.bullets).toHaveLength(0);
    expect(res.state.score).toBe(10);
    expect(res.state.kills).toBe(1);
  });

  it('tough gunships survive a hit and report non-lethal damage', () => {
    const base = quiet(mk());
    const s: StateShooter = {
      ...base,
      bullets: [{ id: 901, x: 180, y: 100, vx: 0, vy: -BULLET_SPEED, r: BULLET_R }],
      enemies: [mkEnemy({ id: 801, kind: 'gunship', x: 180, y: 80, r: 20, hp: 5, hpMax: 5, score: 50 })],
    };
    const res = tick(s, 16);
    const hit = res.events.find((e) => e.type === 'hit');
    expect(hit).toMatchObject({ kind: 'gunship', destroyed: false, gained: 0 });
    expect(res.state.enemies).toHaveLength(1);
    expect(res.state.enemies[0]?.hp).toBe(4);
    expect(res.state.score).toBe(0);
    expect(res.state.bullets).toHaveLength(0);
  });

  it('enemies that pass the bottom edge escape without costing a life', () => {
    const base = quiet(mk());
    const s = setEnemies(base, [mkEnemy({ y: WORLD_H + 20, vy: 120 })]);
    const res = tick(s, 16);
    expect(res.events.some((e) => e.type === 'escape' && e.kind === 'scout')).toBe(true);
    expect(res.state.enemies).toHaveLength(0);
    expect(res.state.lives).toBe(LIVES);
  });

  it('zig enemies bounce between the side walls', () => {
    const base = quiet(mk());
    const s = setEnemies(base, [mkEnemy({ kind: 'zig', x: 15, vx: -82, vy: 100, r: 14, hp: 2, hpMax: 2, score: 20 })]);
    const res = tick(s, 16).state;
    expect(res.enemies[0]!.vx).toBeGreaterThan(0);
    expect(res.enemies[0]!.x).toBeGreaterThanOrEqual(20);
  });

  it('ramming an enemy costs a life, grants brief invulnerability and removes the enemy', () => {
    const base = quiet(mk());
    const p = base.player;
    const s = setEnemies(base, [mkEnemy({ x: p.x, y: p.y })]);
    const first = tick(s, 16);
    expect(first.events.some((e) => e.type === 'hitPlayer' && e.lives === LIVES - 1)).toBe(true);
    expect(first.state.lives).toBe(LIVES - 1);
    expect(first.state.enemies).toHaveLength(0);
    expect(first.state.invulnMs).toBeGreaterThan(0);

    // while invulnerable, another ram does no damage
    const second = tick({ ...first.state, enemies: [mkEnemy({ id: 802, x: p.x, y: p.y })] }, 16);
    expect(second.state.lives).toBe(LIVES - 1);
    expect(second.state.enemies).toHaveLength(0);
    expect(second.events.some((e) => e.type === 'hitPlayer')).toBe(false);
  });

  it('invulnerability ticks down to zero', () => {
    const s = { ...quiet(mk()), invulnMs: 120 };
    let cur = s;
    for (let i = 0; i < 3; i++) cur = tick(cur, 50).state;
    expect(cur.invulnMs).toBe(0);
    expect(INVULN_MS).toBe(1800);
  });

  it('a shield absorbs one hit without losing a life', () => {
    const base = quiet(mk());
    const p = base.player;
    const s: StateShooter = { ...base, shield: true, enemies: [mkEnemy({ x: p.x, y: p.y })] };
    const res = tick(s, 16);
    expect(res.events.some((e) => e.type === 'shieldBreak')).toBe(true);
    expect(res.events.some((e) => e.type === 'hitPlayer')).toBe(false);
    expect(res.state.shield).toBe(false);
    expect(res.state.lives).toBe(LIVES);
    expect(res.state.enemies).toHaveLength(0);
  });

  it('enemy bullets hurt the player; invulnerability blocks a second bullet', () => {
    const base = quiet(mk());
    const p = base.player;
    const bullet = (id: number): EnemyBullet => ({ id, x: p.x, y: p.y, vx: 0, vy: 100, r: 4.5 });
    const s: StateShooter = { ...base, enemyBullets: [bullet(910)] };
    const first = tick(s, 16);
    expect(first.events.some((e) => e.type === 'hitPlayer' && e.lives === LIVES - 1)).toBe(true);
    expect(first.state.enemyBullets).toHaveLength(0);
    expect(first.state.lives).toBe(LIVES - 1);

    // second bullet during invulnerability is consumed harmlessly (passes through)
    const second = tick({ ...first.state, enemyBullets: [bullet(911)] }, 16);
    expect(second.state.lives).toBe(LIVES - 1);
    expect(second.events.some((e) => e.type === 'hitPlayer')).toBe(false);
  });

  it('losing the last life ends the game and locks commands', () => {
    const base = quiet(mk());
    const p = base.player;
    const s: StateShooter = {
      ...base,
      lives: 1,
      enemyBullets: [{ id: 920, x: p.x, y: p.y, vx: 0, vy: 100, r: 4.5 }],
    };
    const res = tick(s, 16);
    expect(res.state.status).toBe('lost');
    expect(res.state.lives).toBe(0);
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
    expect(kernelShooter.isTerminal(res.state)).toBe(true);
    expect(kernelShooter.score(res.state)).toBe(res.state.score);
    expect(tick(res.state, 16).state).toBe(res.state);
    const rejected = kernelShooter.dispatch(res.state, { type: 'moveTo', x: 100, y: 300 });
    expect(rejected.events[0]).toEqual({ type: 'invalid', reason: 'finished' });
  });

  it('gunships fire aimed bullets at the player', () => {
    const base = quiet(mk());
    const s = setEnemies(base, [
      mkEnemy({ id: 810, kind: 'gunship', x: 180, y: 100, r: 20, hp: 5, hpMax: 5, score: 50, fireInMs: 1 }),
    ]);
    const res = tick(s, 16);
    expect(res.events.some((e) => e.type === 'enemyShoot')).toBe(true);
    expect(res.state.enemyBullets).toHaveLength(1);
    const b = res.state.enemyBullets[0] as EnemyBullet;
    expect(b.vy).toBeGreaterThan(0);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(res.state.bulletSpeed, 2);
    expect(res.state.enemies[0]!.fireInMs).toBeGreaterThan(0);
  });
});

describe('kernel-shooter pickups, drops & determinism', () => {
  it('power and shield pickups apply their effect; off-screen drops expire', () => {
    const base = quiet(mk());
    const p = base.player;
    const powerDrop: Pickup = { id: 930, kind: 'power', x: p.x, y: p.y, vy: 0, r: DROP_R };
    const res1 = tick({ ...base, drops: [powerDrop] }, 16);
    expect(res1.events.some((e) => e.type === 'pickup' && e.kind === 'power' && e.weaponLevel === 2)).toBe(true);
    expect(res1.state.weaponLevel).toBe(2);
    expect(res1.state.drops).toHaveLength(0);

    // capped at MAX_WEAPON
    const capped = tick({ ...base, weaponLevel: MAX_WEAPON, drops: [powerDrop] }, 16);
    expect(capped.state.weaponLevel).toBe(MAX_WEAPON);

    const shieldDrop: Pickup = { id: 931, kind: 'shield', x: p.x, y: p.y, vy: 0, r: DROP_R };
    const res2 = tick({ ...base, drops: [shieldDrop] }, 16);
    expect(res2.events.some((e) => e.type === 'pickup' && e.kind === 'shield' && e.shield)).toBe(true);
    expect(res2.state.shield).toBe(true);

    const gone: Pickup = { id: 932, kind: 'power', x: 20, y: WORLD_H + 30, vy: 0, r: DROP_R };
    const res3 = tick({ ...base, drops: [gone] }, 16);
    expect(res3.state.drops).toHaveLength(0);
    expect(res3.state.weaponLevel).toBe(1);
  });

  it('destroying an enemy can drop a pickup deterministically unless power-ups are off', () => {
    let good = -1;
    for (let seed = 0; seed < 500; seed++) {
      if (new Rng(seed).next() < 0.1) {
        good = seed;
        break;
      }
    }
    expect(good).toBeGreaterThanOrEqual(0);
    const base = quiet(mk(good));
    const mkState = (powerups: boolean): StateShooter => ({
      ...base,
      powerups,
      rngState: good,
      weaponLevel: 1,
      bullets: [{ id: 940, x: 180, y: 100, vx: 0, vy: -BULLET_SPEED, r: BULLET_R }],
      enemies: [mkEnemy({ x: 180, y: 84 })],
    });
    const on = tick(mkState(true), 16);
    expect(on.state.drops).toHaveLength(1);
    expect(['power', 'shield']).toContain(on.state.drops[0]?.kind);
    expect(on.state.drops[0]?.vy).toBeGreaterThan(0);
    const off = tick(mkState(false), 16);
    expect(off.state.drops).toHaveLength(0);
  });

  it('same seed and commands produce the same checksum; seeds diverge after play', () => {
    const run = (seed: number): StateShooter => {
      let s = mk(seed);
      s = kernelShooter.dispatch(s, { type: 'moveTo', x: 120, y: 480 }).state;
      for (let i = 0; i < 90; i++) {
        if (i === 40) s = kernelShooter.dispatch(s, { type: 'moveTo', x: 240, y: 500 }).state;
        s = tick(s, 16).state;
      }
      return s;
    };
    const a = run(9);
    const b = run(9);
    expect(kernelShooter.checksum(a)).toBe(kernelShooter.checksum(b));
    expect(kernelShooter.checksum(a)).not.toBe(kernelShooter.checksum(run(10)));
    expect(kernelShooter.id).toBe('shooter');
    expect(kernelShooter.mode).toBe('real-time');
    expect(tick(a, 0).state).toBe(a);
    expect(tick(a, -5).state).toBe(a);
    expect(tick(a, Number.NaN).state).toBe(a);
  });
});