import { describe, expect, it } from 'vitest';
import { createLevelState, grantXp, pickUpgradeOptions, xpToNext } from '../src/index';
import { addGold, advanceFloor, applyModifier, createRun, damageRun, healRun, pickRewards, statValue, takeReward } from '../src/index';

describe('@games/roguelike', () => {
  it('creates a deterministic active run', () => {
    const a = createRun(123, { maxHp: 30, gold: 5, floors: 2 });
    const b = createRun(123, { maxHp: 30, gold: 5, floors: 2 });
    expect(a).toEqual(b);
    expect(a.hp).toBe(30);
    expect(a.status).toBe('active');
  });

  it('applies add then mul modifiers and replaces by id', () => {
    let run = createRun(1);
    run = applyModifier(run, { id: 'a', label: 'a', stat: 'damage', kind: 'add', value: 4 });
    run = applyModifier(run, { id: 'b', label: 'b', stat: 'damage', kind: 'mul', value: 2 });
    expect(statValue(run, 'damage', 3)).toBe(14);
    run = applyModifier(run, { id: 'a', label: 'a', stat: 'damage', kind: 'add', value: 1 });
    expect(statValue(run, 'damage', 3)).toBe(8);
    expect(run.relics).toEqual(['b', 'a']);
  });

  it('maxHp modifier raises max and clamps healing', () => {
    let run = createRun(1, { maxHp: 20 });
    run = takeReward(run, { id: 'r', label: 'r', description: '', modifier: { id: 'ruby', label: 'r', stat: 'maxHp', kind: 'add', value: 10 }, heal: 100 });
    expect(run.maxHp).toBe(30);
    expect(run.hp).toBe(30);
  });

  it('damage can kill and dead runs freeze', () => {
    let run = damageRun(createRun(1, { maxHp: 5 }), 99);
    expect(run.hp).toBe(0);
    expect(run.status).toBe('dead');
    run = healRun(run, 10);
    expect(run.hp).toBe(0);
  });

  it('pickRewards is deterministic and distinct', () => {
    const run = createRun(42);
    const a = pickRewards(run, 3);
    const b = pickRewards(run, 3);
    expect(a.rewards.map((r) => r.id)).toEqual(b.rewards.map((r) => r.id));
    expect(new Set(a.rewards.map((r) => r.id)).size).toBe(3);
    expect(a.state.rngState).not.toBe(run.rngState);
  });

  it('gold scales with modifier and advanceFloor reaches victory', () => {
    let run = applyModifier(createRun(1, { floors: 2 }), { id: 'c', label: 'c', stat: 'gold', kind: 'mul', value: 1.5 });
    run = addGold(run, 10);
    expect(run.gold).toBe(15);
    run = advanceFloor(run);
    expect(run.floor).toBe(2);
    expect(run.status).toBe('active');
    run = advanceFloor(run);
    expect(run.status).toBe('victory');
  });
});
describe('@games/roguelike level & draft helpers (0.33.0)', () => {
  it('xp curve starts at 14 and grows by 10 per level', () => {
    expect(xpToNext(1)).toBe(14);
    expect(xpToNext(2)).toBe(24);
    expect(xpToNext(3)).toBe(34);
    expect(xpToNext(0)).toBe(14);
    expect(createLevelState()).toEqual({ level: 1, xp: 0, xpToNext: 14 });
    expect(createLevelState(3)).toEqual({ level: 3, xp: 0, xpToNext: 34 });
  });

  it('grantXp carries leftover XP and resolves multiple level-ups', () => {
    const a = grantXp(createLevelState(1), 13);
    expect(a.state).toEqual({ level: 1, xp: 13, xpToNext: 14 });
    expect(a.levelsGained).toBe(0);
    const b = grantXp(a.state, 1);
    expect(b.state).toEqual({ level: 2, xp: 0, xpToNext: 24 });
    expect(b.levelsGained).toBe(1);
    const c = grantXp(createLevelState(1), 14 + 24 + 5);
    expect(c.state).toEqual({ level: 3, xp: 5, xpToNext: 34 });
    expect(c.levelsGained).toBe(2);
    expect(grantXp(createLevelState(1), -99).state).toEqual(createLevelState(1));
  });

  it('pickUpgradeOptions drafts distinct options deterministically and respects exclude', () => {
    const pool = [
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
      { id: 'd' },
      { id: 'e' },
    ];
    const first = pickUpgradeOptions(7, pool, 3);
    const second = pickUpgradeOptions(7, pool, 3);
    expect(first.options.map((o) => o.id)).toEqual(second.options.map((o) => o.id));
    expect(first.options.length).toBe(3);
    expect(new Set(first.options.map((o) => o.id)).size).toBe(3);
    expect(first.rngState).not.toBe(7);
    const filtered = pickUpgradeOptions(7, pool, 4, { exclude: ['a', 'c', 'e'] });
    expect(filtered.options.map((o) => o.id).sort()).toEqual(['b', 'd']);
    const none = pickUpgradeOptions(7, pool, 3, { exclude: ['a', 'b', 'c', 'd', 'e'] });
    expect(none.options).toEqual([]);
    expect(pool.length).toBe(5);
  });
});
