import { describe, expect, it } from 'vitest';
import { PATH_LENGTH, SPOTS, createStateTower, dispatchTower, normalizeConfigTower, posAt } from '../src/index';

describe('@games/kernel-tower-defense', () => {
  it('normalizes config and applies difficulty presets', () => {
    expect(normalizeConfigTower({ difficulty: 'hard', towers: 'basic' })).toEqual({ difficulty: 'hard', towers: 'basic' });
    const s = createStateTower({ difficulty: 'hard' });
    expect(s.lives).toBe(12);
    expect(s.gold).toBe(55);
  });

  it('builds towers and rejects invalid spots or insufficient gold', () => {
    const s = createStateTower();
    const built = dispatchTower(s, { type: 'build', spot: 0, kind: 'arrow' });
    expect(built.events[0]?.type).toBe('built');
    expect(built.state.gold).toBe(48);
    expect(built.state.towers.length).toBe(1);
    expect(dispatchTower(built.state, { type: 'build', spot: 0, kind: 'arrow' }).events[0]?.type).toBe('invalid');
    expect(dispatchTower(built.state, { type: 'build', spot: 99, kind: 'arrow' }).events[0]?.type).toBe('invalid');
  });

  it('basic mode forbids cannon', () => {
    const s = createStateTower({ towers: 'basic' });
    expect(dispatchTower(s, { type: 'build', spot: 0, kind: 'cannon' }).events[0]?.type).toBe('invalid');
  });

  it('start spawns enemies and towers damage them', () => {
    let s = createStateTower();
    s = dispatchTower(s, { type: 'build', spot: 0, kind: 'arrow' }).state;
    s = dispatchTower(s, { type: 'start' }).state;
    for (let i = 0; i < 40; i++) s = dispatchTower(s, { type: 'tick', dtMs: 100 }).state;
    expect(s.wave).toBe(1);
    expect(s.enemies.length + s.towers[0]!.kills).toBeGreaterThan(0);
    expect(s.score).toBeGreaterThan(0);
  });

  it('posAt stays on path and leaks cost lives', () => {
    expect(posAt(0)).toEqual({ x: -0.6, y: 2.5 });
    expect(posAt(PATH_LENGTH).x).toBeGreaterThan(7);
    let s = createStateTower({ difficulty: 'easy' });
    s = { ...s, status: 'playing', spawnLeft: 0, enemies: [{ id: 1, hp: 10, maxHp: 10, dist: PATH_LENGTH - 0.01, speed: 1.5, leaked: false }] };
    const res = dispatchTower(s, { type: 'tick', dtMs: 100 });
    expect(res.state.lives).toBe(19);
    expect(res.events.some((e) => e.type === 'leak')).toBe(true);
  });

  it('exposes six build spots', () => {
    expect(SPOTS.length).toBe(6);
  });
});