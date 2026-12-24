import { describe, expect, it } from 'vitest';
import {
  ARCHER_ENEMIES,
  ARCHER_HEIGHT,
  ARCHER_HEROES,
  ARCHER_UPGRADES,
  ARCHER_WAVES,
  ARCHER_WEAPONS,
  ARCHER_WIDTH,
  archerIntervalMs,
  archerPickupRadius,
  archerPlayerSpeed,
  archerScore,
  archerUpgradeById,
  createStateRoguelikeArcher,
  dispatchRoguelikeArcher,
  normalizeConfigRoguelikeArcher,
  roguelikeArcherSummary,
  stepRoguelikeArcher,
  type ArcherEnemy,
  type ArcherEnemyKind,
  type ArcherHeroId,
  type ArcherWeaponId,
  type EventRoguelikeArcher,
  type StateRoguelikeArcher,
} from '../src/index';

/** Suppress regular wave spawning so injected-enemy tests are isolated. */
function quiet(s: StateRoguelikeArcher): StateRoguelikeArcher {
  return { ...s, wave: 1, waveElapsedMs: 12000, waveDurationMs: ARCHER_WAVES[0]!.durationMs, waveTotal: 12, waveSpawned: 12 };
}

function addEnemy(
  s: StateRoguelikeArcher,
  kind: ArcherEnemyKind,
  x: number,
  y: number,
  opts: { hp?: number; speed?: number; dmg?: number } = {},
): StateRoguelikeArcher {
  const def = ARCHER_ENEMIES[kind];
  const hp = opts.hp ?? def.hp;
  const e: ArcherEnemy = {
    id: s.nextId,
    kind,
    x,
    y,
    hp,
    maxHp: hp,
    speed: opts.speed ?? def.speed,
    dmg: opts.dmg ?? def.dmg,
    xp: def.xp,
    radius: def.radius,
    slowMs: 0,
    hitFlashMs: 0,
  };
  return { ...s, nextId: s.nextId + 1, enemies: [...s.enemies, e] };
}

const DT = 1000 / 60;

function runUntil(s: StateRoguelikeArcher, cond: (s: StateRoguelikeArcher, evs: EventRoguelikeArcher[]) => boolean, maxFrames = 600) {
  let cur = s;
  const all: EventRoguelikeArcher[] = [];
  for (let i = 0; i < maxFrames; i += 1) {
    const res = stepRoguelikeArcher(cur, DT);
    cur = res.state;
    all.push(...res.events);
    if (cond(cur, res.events)) break;
  }
  return { state: cur, events: all };
}

describe('kernel-roguelike-archer content & config', () => {
  it('exposes 3 heroes × 3 weapons, 3 waves + boss, and 9 capped upgrades', () => {
    expect(Object.keys(ARCHER_HEROES)).toEqual(['ranger', 'ember', 'frost']);
    expect(Object.keys(ARCHER_WEAPONS)).toEqual(['repeater', 'longbow', 'burst']);
    expect(Object.keys(ARCHER_ENEMIES)).toEqual(['slime', 'bat', 'golem', 'boss']);
    expect(ARCHER_UPGRADES).toHaveLength(9);
    expect(new Set(ARCHER_UPGRADES.map((u) => u.id)).size).toBe(9);
    for (const u of ARCHER_UPGRADES) {
      expect(u.maxStacks).toBeGreaterThanOrEqual(2);
      expect(u.desc.length).toBeGreaterThan(4);
      expect(archerUpgradeById(u.id)).toBe(u);
    }
    expect(archerUpgradeById('nope')).toBeUndefined();
    expect(ARCHER_WAVES.map((w) => w.count)).toEqual([12, 16, 20]);
    expect(ARCHER_WAVES.map((w) => w.pool.length)).toEqual([12, 16, 20]);
    expect(ARCHER_HEROES.ranger.speed).toBeGreaterThan(ARCHER_HEROES.ember.speed);
    expect(ARCHER_HEROES.ember.maxHp).toBeGreaterThan(ARCHER_HEROES.frost.maxHp);
    expect(ARCHER_HEROES.ember.contactArmor).toBe(2);
    expect(ARCHER_HEROES.frost.slowMs).toBeGreaterThan(0);
    expect(ARCHER_WEAPONS.longbow.pierce).toBe(2);
    expect(ARCHER_WEAPONS.burst.splash).toBeGreaterThan(0);
    expect(ARCHER_WEAPONS.repeater.intervalMs).toBeLessThan(ARCHER_WEAPONS.longbow.intervalMs);
    expect(ARCHER_ENEMIES.boss.xp).toBeGreaterThan(ARCHER_ENEMIES.golem.xp);
  });

  it('normalizes config, builds deterministic initial state, and derives stat helpers', () => {
    expect(normalizeConfigRoguelikeArcher()).toEqual({ hero: 'ranger', weapon: 'repeater' });
    expect(normalizeConfigRoguelikeArcher({ hero: 'frost', weapon: 'burst' })).toEqual({ hero: 'frost', weapon: 'burst' });
    expect(normalizeConfigRoguelikeArcher({ hero: 'x' as never, weapon: 'y' as never })).toEqual({ hero: 'ranger', weapon: 'repeater' });
    const a = createStateRoguelikeArcher({ hero: 'ember', weapon: 'longbow' }, 42);
    const b = createStateRoguelikeArcher({ hero: 'ember', weapon: 'longbow' }, 42);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(a.phase).toBe('playing');
    expect(a.wave).toBe(1);
    expect(a.player).toMatchObject({ x: 180, y: 310, hp: 112, maxHp: 112, invulnMs: 0 });
    expect(a.enemies).toEqual([]);
    expect(a.projectiles).toEqual([]);
    expect(a.gems).toEqual([]);
    expect(a.level).toEqual({ level: 1, xp: 0, xpToNext: 14 });
    expect(archerPlayerSpeed(a)).toBe(146);
    expect(archerPickupRadius(a)).toBe(42);
    expect(archerIntervalMs(a)).toBe(740);
    expect(archerScore(a)).toBe(224); // hp 112 × 2
    expect(roguelikeArcherSummary(a)).toMatchObject({ hero: 'ember', weapon: 'longbow', wave: 1, kills: 0, level: 1, score: 224, won: false });
    const c = createStateRoguelikeArcher({}, 0);
    expect(c.spawnRng).toBe(1);
    expect(c.draftRng).not.toBe(0);
  });
});

describe('kernel-roguelike-archer movement, firing & projectiles', () => {
  it('normalizes move input, integrates at hero speed, and clamps to arena bounds', () => {
    let s = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 1);
    expect(dispatchRoguelikeArcher(s, { type: 'move', dx: 0, dy: 0 }).state.moveX).toBe(0);
    s = dispatchRoguelikeArcher(s, { type: 'move', dx: 3, dy: -4 }).state;
    expect(s.moveX).toBeCloseTo(0.6, 6);
    expect(s.moveY).toBeCloseTo(-0.8, 6);
    const x0 = s.player.x;
    const y0 = s.player.y;
    s = stepRoguelikeArcher(s, 100).state; // clamped to 50ms
    expect(s.player.x).toBeCloseTo(x0 + 168 * 0.05 * 0.6, 5);
    expect(s.player.y).toBeCloseTo(y0 - 168 * 0.05 * 0.8, 5);
    s = dispatchRoguelikeArcher(s, { type: 'move', dx: -1, dy: -1 }).state;
    for (let i = 0; i < 80; i += 1) s = stepRoguelikeArcher(s, 50).state;
    expect(s.player.x).toBe(14);
    expect(s.player.y).toBe(34);
    s = dispatchRoguelikeArcher(s, { type: 'move', dx: 1, dy: 1 }).state;
    for (let i = 0; i < 80; i += 1) s = stepRoguelikeArcher(s, 50).state;
    expect(s.player.x).toBe(346);
    expect(s.player.y).toBe(506);
    // Non-finite inputs are ignored as zero.
    const z = dispatchRoguelikeArcher(s, { type: 'move', dx: Number.NaN, dy: Infinity }).state;
    expect(z.moveX).toBe(0);
    expect(z.moveY).toBe(0);
  });

  it('auto-fires at the nearest enemy in range, hits via swept collision, drops a magnet gem and grants XP', () => {
    let s = quiet(createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 1));
    s = addEnemy(s, 'slime', 180, 270, { speed: 0 });
    const first = stepRoguelikeArcher(s, DT);
    expect(first.events.some((e) => e.type === 'shot' && e.count === 1)).toBe(true);
    expect(first.state.projectiles).toHaveLength(1);
    const proj = first.state.projectiles[0]!;
    expect(proj.dmg).toBe(9);
    expect(proj.pierce).toBe(0);
    expect(proj.ttlMs).toBeGreaterThan(0);
    const res = runUntil(first.state, (cur) => cur.kills === 1 && cur.gems.length === 0, 120);
    expect(res.events.filter((e) => e.type === 'hit').map((e) => (e as Extract<EventRoguelikeArcher, { type: 'hit' }>).damage)).toEqual([9, 9]);
    expect(res.events.some((e) => e.type === 'kill' && e.kind === 'slime' && e.xp === 3)).toBe(true);
    expect(res.events.some((e) => e.type === 'gem' && e.xp === 3)).toBe(true);
    expect(res.state.kills).toBe(1);
    expect(res.state.level).toEqual({ level: 1, xp: 3, xpToNext: 14 });
    expect(res.state.enemies).toEqual([]);
    expect(res.state.gems).toEqual([]);
    expect(res.state.damageDealt).toBe(18); // overkill counted as full hit damage
    expect(res.state.projectiles).toEqual([]);
  });

  it('does not fire when no enemy is within range and starts firing once one enters', () => {
    let s = quiet(createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 1));
    s = addEnemy(s, 'golem', 180, 60, { speed: 0 }); // 250 px above player, out of 240 range
    const idle = stepRoguelikeArcher(s, DT);
    expect(idle.events).toEqual([]);
    expect(idle.state.projectiles).toEqual([]);
    expect(idle.state.shotTimerMs).toBe(0);
    const close = addEnemy(idle.state, 'slime', 180, 220, { speed: 0 });
    const fire = stepRoguelikeArcher(close, DT);
    expect(fire.events.some((e) => e.type === 'shot')).toBe(true);
    expect(fire.state.projectiles).toHaveLength(1);
  });

  it('longbow arrows pierce up to 3 targets (base pierce 2) and hit each only once', () => {
    const shootPierce = (bonus: number, count: number) => {
      let s = quiet(createStateRoguelikeArcher({ hero: 'ranger', weapon: 'longbow' }, 1));
      s = { ...s, stats: { ...s.stats, pierceBonus: bonus } };
      for (let i = 0; i < count; i += 1) s = addEnemy(s, 'bat', 180, 280 - i * 40, { hp: 100, speed: 0 });
      let cur = s;
      const hitIds: number[] = [];
      let damage: number[] = [];
      for (let i = 0; i < 120 && hitIds.length < count; i += 1) {
        const res = stepRoguelikeArcher(cur, DT);
        cur = res.state;
        for (const ev of res.events) {
          if (ev.type === 'hit') {
            hitIds.push(ev.enemyId);
            damage.push(ev.damage);
          }
        }
        if (cur.projectiles.length === 0 && hitIds.length > 0) break;
      }
      return { state: cur, hitIds, damage };
    };
    const base = shootPierce(0, 4);
    expect(base.hitIds).toHaveLength(3);
    expect(new Set(base.hitIds).size).toBe(3);
    expect(base.damage).toEqual([25, 25, 25]);
    expect(base.state.enemies.map((e) => e.hp)).toEqual([75, 75, 75, 100]);
    expect(base.state.projectiles).toEqual([]);
    // Pierce upgrade adds +1: all four aligned enemies are hit by one arrow.
    const upgraded = shootPierce(1, 4);
    expect(upgraded.hitIds).toHaveLength(4);
    expect(new Set(upgraded.hitIds).size).toBe(4);
    expect(upgraded.state.enemies.map((e) => e.hp)).toEqual([75, 75, 75, 75]);
  });

  it('burst arrows explode and splash nearby enemies once, leaving distant ones untouched', () => {
    let s = quiet(createStateRoguelikeArcher({ hero: 'ranger', weapon: 'burst' }, 1));
    s = addEnemy(s, 'golem', 180, 280, { hp: 100, speed: 0 });
    s = addEnemy(s, 'golem', 208, 280, { hp: 100, speed: 0 }); // 28 px from primary ≤ splash 42
    s = addEnemy(s, 'golem', 180, 200, { hp: 100, speed: 0 }); // 80 px from primary
    const res = runUntil(s, (_cur, evs) => evs.filter((e) => e.type === 'hit').length >= 2, 120);
    const hits = res.events.filter((e) => e.type === 'hit');
    expect(hits.slice(0, 2).map((e) => e.damage)).toEqual([16, 16]);
    expect(res.state.enemies.map((e) => e.hp)).toEqual([84, 84, 100]);
    expect(res.state.projectiles).toEqual([]);
  });

  it('frost hero slows enemies on hit; multishot fans extra arrows; range upgrade extends targeting', () => {
    let s = quiet(createStateRoguelikeArcher({ hero: 'frost', weapon: 'repeater' }, 1));
    s = { ...s, stats: { ...s.stats, multishot: 2 } };
    // Far enough that the ±0.14 rad side arrows fan outside a golem's radius.
    s = addEnemy(s, 'golem', 180, 130, { hp: 200, speed: 0 });
    const first = stepRoguelikeArcher(s, DT);
    const shot = first.events.find((e) => e.type === 'shot');
    expect(shot).toMatchObject({ type: 'shot', count: 3 });
    expect(first.state.projectiles).toHaveLength(3);
    const vx = first.state.projectiles.map((p) => p.vx.toFixed(3));
    expect(new Set(vx).size).toBe(3);
    const res = runUntil(first.state, (_cur, evs) => evs.some((e) => e.type === 'hit'), 60);
    expect(res.state.enemies[0]!.slowMs).toBeGreaterThan(800);
    expect(res.state.enemies[0]!.slowMs).toBeLessThanOrEqual(900);
    expect(res.state.enemies[0]!.hitFlashMs).toBeGreaterThan(0);
    // Reach upgrade lets a 240+30=270 range target be shot from 260 px away.
    let r = quiet(createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 1));
    r = addEnemy(r, 'slime', 180, 50, { speed: 0 }); // 260 px from y=310
    expect(stepRoguelikeArcher(r, DT).events).toEqual([]);
    r = { ...r, stats: { ...r.stats, rangeBonus: 30 } };
    expect(stepRoguelikeArcher(r, DT).events.some((e) => e.type === 'shot')).toBe(true);
  });

  it('contact damage respects invulnerability frames, ember passive and stacked armor; lethal damage ends the run', () => {
    let e = createStateRoguelikeArcher({ hero: 'ember', weapon: 'repeater' }, 1);
    e = addEnemy(e, 'slime', 180, 310, { speed: 0, dmg: 8 });
    const hit = stepRoguelikeArcher(e, DT);
    expect(hit.events.find((ev) => ev.type === 'player-hit')).toEqual({ type: 'player-hit', damage: 6, hp: 106 });
    expect(hit.state.player.invulnMs).toBeGreaterThan(600);
    const shielded = stepRoguelikeArcher(hit.state, DT);
    expect(shielded.events.some((ev) => ev.type === 'player-hit')).toBe(false);
    expect(shielded.state.player.hp).toBe(106);
    // armor stacks add on top of the ember passive.
    let armored = createStateRoguelikeArcher({ hero: 'ember', weapon: 'repeater' }, 1);
    armored = { ...armored, stats: { ...armored.stats, armor: 4 } };
    armored = addEnemy(armored, 'slime', 180, 310, { speed: 0, dmg: 8 });
    const hit2 = stepRoguelikeArcher(armored, DT);
    expect(hit2.events.find((ev) => ev.type === 'player-hit')).toMatchObject({ damage: 2, hp: 110 });
    // Minimum 1 damage even with huge armor.
    let tank = createStateRoguelikeArcher({ hero: 'ember', weapon: 'repeater' }, 1);
    tank = { ...tank, stats: { ...tank.stats, armor: 99 } };
    tank = addEnemy(tank, 'slime', 180, 310, { speed: 0, dmg: 8 });
    expect(stepRoguelikeArcher(tank, DT).events.find((ev) => ev.type === 'player-hit')).toMatchObject({ damage: 1 });
    // Lethal contact.
    let dying = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 1);
    dying = { ...dying, player: { ...dying.player, hp: 5, invulnMs: 0 } };
    dying = addEnemy(dying, 'slime', 180, 310, { speed: 0, dmg: 8 });
    const dead = stepRoguelikeArcher(dying, DT);
    expect(dead.events.some((ev) => ev.type === 'lost')).toBe(true);
    expect(dead.state.phase).toBe('lost');
    expect(dead.state.player.hp).toBe(0);
    const frozen = stepRoguelikeArcher(dead.state, DT);
    expect(frozen.state).toBe(dead.state);
    expect(frozen.events).toEqual([]);
  });
});

describe('kernel-roguelike-archer progression, drafts & phases', () => {
  it('levels up from a collected gem, pauses for a 3-option draft, and resumes after picking', () => {
    let s = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 5);
    s = { ...s, gems: [{ id: 999, x: s.player.x, y: s.player.y, xp: 14 }] };
    const lvl = stepRoguelikeArcher(s, DT);
    expect(lvl.events.some((e) => e.type === 'levelup' && e.level === 2)).toBe(true);
    expect(lvl.state.phase).toBe('levelup');
    expect(lvl.state.level).toEqual({ level: 2, xp: 0, xpToNext: 24 });
    expect(lvl.state.options).toHaveLength(3);
    expect(new Set(lvl.state.options.map((o) => o.id)).size).toBe(3);
    expect(lvl.state.moveX).toBe(0);
    const frozen = stepRoguelikeArcher(lvl.state, DT);
    expect(frozen.state).toBe(lvl.state);
    expect(dispatchRoguelikeArcher(lvl.state, { type: 'pick', upgradeId: 'nope' }).events).toEqual([{ type: 'invalid', reason: 'unknown-option' }]);
    const pickedId = lvl.state.options[0]!.id;
    const picked = dispatchRoguelikeArcher(lvl.state, { type: 'pick', upgradeId: pickedId });
    expect(picked.events).toEqual([{ type: 'upgrade', upgradeId: pickedId, level: 1 }]);
    expect(picked.state.phase).toBe('playing');
    expect(picked.state.upgrades[pickedId]).toBe(1);
    expect(picked.state.options).toEqual([]);
    expect(picked.state.pendingLevels).toBe(0);
    expect(dispatchRoguelikeArcher(picked.state, { type: 'pick', upgradeId: pickedId }).events).toEqual([{ type: 'invalid', reason: 'not-levelup' }]);
    expect(dispatchRoguelikeArcher(picked.state, { type: 'bogus' } as never).events).toEqual([{ type: 'invalid', reason: 'unknown' }]);
  });

  it('handles multi-level gems by queueing drafts and excluding maxed upgrades', () => {
    let s = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 5);
    s = { ...s, upgrades: { power: 4, magnet: 2 }, gems: [{ id: 999, x: s.player.x, y: s.player.y, xp: 40 }] };
    // 40 XP: 14 (→ lv2) + 24 (→ lv3) = 38, leftover 2 XP, two pending drafts.
    const lvl = stepRoguelikeArcher(s, DT);
    expect(lvl.state.level).toEqual({ level: 3, xp: 2, xpToNext: 34 });
    expect(lvl.state.pendingLevels).toBe(2);
    expect(lvl.state.phase).toBe('levelup');
    expect(lvl.state.options.map((o) => o.id)).not.toContain('power');
    expect(lvl.state.options.map((o) => o.id)).not.toContain('magnet');
    const firstPick = dispatchRoguelikeArcher(lvl.state, { type: 'pick', upgradeId: lvl.state.options[0]!.id });
    expect(firstPick.state.phase).toBe('levelup');
    expect(firstPick.state.pendingLevels).toBe(1);
    expect(firstPick.state.options).toHaveLength(3);
    const secondPick = dispatchRoguelikeArcher(firstPick.state, { type: 'pick', upgradeId: firstPick.state.options[0]!.id });
    expect(secondPick.state.phase).toBe('playing');
    expect(secondPick.state.pendingLevels).toBe(0);
    expect(secondPick.state.options).toEqual([]);
  });

  it('applies every upgrade effect exactly once per pick', () => {
    for (const def of ARCHER_UPGRADES) {
      let s = createStateRoguelikeArcher({ hero: 'ember', weapon: 'repeater' }, 3);
      s = { ...s, phase: 'levelup', pendingLevels: 1, options: [def], player: { ...s.player, hp: 50 } };
      const res = dispatchRoguelikeArcher(s, { type: 'pick', upgradeId: def.id });
      expect(res.events).toEqual([{ type: 'upgrade', upgradeId: def.id, level: 1 }]);
      const n = res.state;
      expect(n.upgrades[def.id]).toBe(1);
      expect(n.phase).toBe('playing');
      if (def.id === 'multishot') expect(n.stats.multishot).toBe(1);
      if (def.id === 'rapid') expect(n.stats.intervalMul).toBeCloseTo(0.86, 6);
      if (def.id === 'power') expect(n.stats.dmgBonus).toBe(4);
      if (def.id === 'reach') expect(n.stats.rangeBonus).toBe(30);
      if (def.id === 'boots') expect(n.stats.speedBonus).toBe(18);
      if (def.id === 'heart') {
        expect(n.player.maxHp).toBe(130);
        expect(n.player.hp).toBe(68);
      }
      if (def.id === 'magnet') expect(n.stats.magnetBonus).toBe(26);
      if (def.id === 'pierce') expect(n.stats.pierceBonus).toBe(1);
      if (def.id === 'armor') expect(n.stats.armor).toBe(2);
    }
    // Heart caps healing at max HP.
    let s = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'repeater' }, 3);
    s = { ...s, phase: 'levelup', pendingLevels: 1, options: [ARCHER_UPGRADES.find((u) => u.id === 'heart')!] };
    const res = dispatchRoguelikeArcher(s, { type: 'pick', upgradeId: 'heart' });
    expect(res.state.player).toMatchObject({ hp: 110, maxHp: 110 });
    expect(archerScore({ ...res.state, phase: 'playing' })).toBe(220);
  });

  it('cycles waves with an intermission, spawns the boss after wave 3, and wins when the boss dies', () => {
    let s = createStateRoguelikeArcher({}, 1);
    // Wave 1 spawns its first enemy right away and follows the deterministic pool order.
    const first = stepRoguelikeArcher(s, DT);
    expect(first.events.some((e) => e.type === 'spawn' && e.kind === 'slime')).toBe(true);
    expect(first.state.waveSpawned).toBe(1);
    expect(first.state.enemies).toHaveLength(1);
    // Fast-forward to just before intermission ends on wave 3.
    s = {
      ...s,
      wave: 3,
      waveElapsedMs: 20000,
      waveDurationMs: ARCHER_WAVES[2]!.durationMs,
      waveTotal: ARCHER_WAVES[2]!.count,
      waveSpawned: ARCHER_WAVES[2]!.count,
      wavesCleared: 2,
      enemies: [],
      intermissionMs: 1290,
    };
    const bossStep = stepRoguelikeArcher(s, 20);
    expect(bossStep.events.some((e) => e.type === 'wave' && e.wave === 4 && e.boss)).toBe(true);
    expect(bossStep.events.some((e) => e.type === 'spawn' && e.kind === 'boss')).toBe(true);
    expect(bossStep.state.wave).toBe(4);
    expect(bossStep.state.wavesCleared).toBe(3);
    expect(bossStep.state.enemies).toHaveLength(1);
    expect(bossStep.state.enemies[0]).toMatchObject({ kind: 'boss', hp: 250, maxHp: 250 });
    // Kill the boss with a point-blank piercing arrow.
    let boss = bossStep.state;
    boss = { ...boss, enemies: boss.enemies.map((e) => ({ ...e, x: 180, y: 285, speed: 0, hp: 1 })) };
    boss = { ...boss, shotTimerMs: 0, projectiles: [] };
    const win = runUntil(boss, (cur) => cur.phase === 'won', 80);
    expect(win.events.some((e) => e.type === 'kill' && e.kind === 'boss')).toBe(true);
    expect(win.events.some((e) => e.type === 'won')).toBe(true);
    expect(win.state.phase).toBe('won');
    expect(win.state.bossDefeated).toBe(true);
    expect(roguelikeArcherSummary(win.state)).toMatchObject({ won: true, kills: 1, wave: 4 });
    expect(archerScore(win.state)).toBeGreaterThanOrEqual(300 + 20 + 10);
    const after = stepRoguelikeArcher(win.state, DT);
    expect(after.state).toBe(win.state);
    expect(after.events).toEqual([]);
  });

  it('emits wave-clear once when all spawned enemies are gone before the intermission starts', () => {
    let s = createStateRoguelikeArcher({}, 1);
    s = {
      ...s,
      wave: 1,
      waveElapsedMs: 12000,
      waveTotal: 12,
      waveSpawned: 12,
      enemies: [],
      intermissionMs: 0,
    };
    // Section 2 immediately starts intermission on this step, so no duplicate wave-clear can appear later.
    const a = stepRoguelikeArcher(s, DT);
    expect(a.state.wave).toBe(1);
    expect(a.state.intermissionMs).toBeGreaterThan(0);
    const b = stepRoguelikeArcher(a.state, DT);
    expect(b.events.filter((e) => e.type === 'wave-clear')).toEqual([]);
    // A wave that becomes empty mid-step (last enemy killed) emits wave-clear on that step.
    let k = createStateRoguelikeArcher({ hero: 'ranger', weapon: 'longbow' }, 1);
    k = { ...k, wave: 1, waveElapsedMs: 12000, waveTotal: 12, waveSpawned: 12, shotTimerMs: 0 };
    k = addEnemy(k, 'bat', 180, 280, { hp: 1, speed: 0 });
    const cleared = runUntil(k, (_cur, evs) => evs.some((e) => e.type === 'kill'), 60);
    expect(cleared.events.some((e) => e.type === 'wave-clear' && e.wave === 1)).toBe(true);
    expect(cleared.state.enemies).toEqual([]);
  });

  it('produces identical runs for identical seeds/inputs and different runs for different seeds', () => {
    const run = (seed: number) => {
      let s = createStateRoguelikeArcher({ hero: 'frost', weapon: 'burst' }, seed);
      for (let i = 0; i < 700; i += 1) {
        if (s.phase === 'levelup') {
          s = dispatchRoguelikeArcher(s, { type: 'pick', upgradeId: s.options[0]!.id }).state;
        }
        const angle = i * 0.02;
        s = dispatchRoguelikeArcher(s, { type: 'move', dx: Math.cos(angle), dy: Math.sin(angle) }).state;
        s = stepRoguelikeArcher(s, DT).state;
      }
      return JSON.stringify(s);
    };
    expect(run(11)).toBe(run(11));
    expect(run(11)).not.toBe(run(12));
  });
});

describe('kernel-roguelike-archer bot winnability across all 9 hero × weapon combos', () => {
  function botDir(s: StateRoguelikeArcher): { dx: number; dy: number } {
    const p = s.player;
    let fx = 0;
    let fy = 0;
    let nearest = Infinity;
    for (const e of s.enemies) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < nearest) nearest = d;
      if (d < 125) {
        const str = ((125 - d) / 125) * 2.4;
        fx += (dx / d) * str;
        fy += (dy / d) * str;
      }
      if (d < 70) {
        const sign = p.x < ARCHER_WIDTH / 2 ? 1 : -1;
        fx += (-dy / d) * sign * 0.8;
        fy += (dx / d) * sign * 0.8;
      }
    }
    const margin = 46;
    if (p.x < margin) fx += (margin - p.x) / margin;
    if (p.x > ARCHER_WIDTH - margin) fx -= (p.x - (ARCHER_WIDTH - margin)) / margin;
    if (p.y < margin) fy += (margin - p.y) / margin;
    if (p.y > ARCHER_HEIGHT - margin) fy -= (p.y - (ARCHER_HEIGHT - margin)) / margin;
    if (nearest > 110) {
      let gd = Infinity;
      let gx = 0;
      let gy = 0;
      for (const g of s.gems) {
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < gd) {
          gd = d;
          gx = g.x - p.x;
          gy = g.y - p.y;
        }
      }
      if (gd < 260 && gd > 0) {
        fx += (gx / gd) * 1.6;
        fy += (gy / gd) * 1.6;
      }
    }
    fx += ((ARCHER_WIDTH / 2 - p.x) / ARCHER_WIDTH) * 0.35;
    fy += ((ARCHER_HEIGHT / 2 - p.y) / ARCHER_HEIGHT) * 0.35;
    const len = Math.hypot(fx, fy);
    if (len < 0.05) return { dx: 0, dy: 0 };
    return { dx: fx / len, dy: fy / len };
  }

  const heroes: ArcherHeroId[] = ['ranger', 'ember', 'frost'];
  const weapons: ArcherWeaponId[] = ['repeater', 'longbow', 'burst'];
  for (const hero of heroes) {
    for (const weapon of weapons) {
      it(`${hero} + ${weapon} clears all waves and the boss`, () => {
        let s = createStateRoguelikeArcher({ hero, weapon }, 1);
        let frames = 0;
        let levelups = 0;
        while ((s.phase === 'playing' || s.phase === 'levelup') && frames < 60 * 150) {
          if (s.phase === 'levelup') {
            levelups += 1;
            s = dispatchRoguelikeArcher(s, { type: 'pick', upgradeId: s.options[0]!.id }).state;
            continue;
          }
          const dir = botDir(s);
          s = dispatchRoguelikeArcher(s, { type: 'move', dx: dir.dx, dy: dir.dy }).state;
          s = stepRoguelikeArcher(s, DT).state;
          frames += 1;
        }
        expect(s.phase).toBe('won');
        expect(s.kills).toBe(49);
        expect(s.wave).toBe(4);
        expect(s.level.level).toBeGreaterThanOrEqual(5);
        expect(levelups).toBeGreaterThanOrEqual(5);
        expect(s.player.hp).toBeGreaterThan(0);
        expect(roguelikeArcherSummary(s).score).toBeGreaterThan(1000);
      });
    }
  }
});