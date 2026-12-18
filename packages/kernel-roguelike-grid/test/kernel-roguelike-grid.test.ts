import { describe, expect, it } from 'vitest';
import { createStateRoguelikeGrid, dispatchRoguelikeGrid, normalizeConfigRoguelikeGrid, roguelikeGridScore } from '../src/index';

describe('@games/kernel-roguelike-grid', () => {
  it('normalizes config and creates deterministic dungeons', () => {
    expect(normalizeConfigRoguelikeGrid({ dungeon: 'large', enemies: 'many' })).toEqual({ dungeon: 'large', enemies: 'many' });
    const a = createStateRoguelikeGrid({ dungeon: 'large', enemies: 'many' }, 5);
    const b = createStateRoguelikeGrid({ dungeon: 'large', enemies: 'many' }, 5);
    expect(a).toEqual(b);
    expect(a.size).toBe(8);
    expect(a.enemies.length).toBe(5);
    expect(a.walls[0]).toBe(true);
  });

  it('blocks walls and moves on floor', () => {
    const s = createStateRoguelikeGrid();
    expect(dispatchRoguelikeGrid(s, { type: 'move', dx: -1, dy: 0 }).events[0]?.type).toBe('blocked');
    const moved = dispatchRoguelikeGrid(s, { type: 'move', dx: 1, dy: 0 });
    expect(moved.events.some((e) => e.type === 'step' || e.type === 'attack')).toBe(true);
    expect(moved.state.turn).toBe(1);
  });

  it('attacking an enemy damages it and can kill for gold', () => {
    const s = createStateRoguelikeGrid({ enemies: 'few' }, 1);
    const enemy = s.enemies[0]!;
    const near = { ...s, player: { x: enemy.x - 1, y: enemy.y }, enemies: [{ ...enemy, x: enemy.x, y: enemy.y, hp: 3 }] };
    const res = dispatchRoguelikeGrid(near, { type: 'move', dx: 1, dy: 0 });
    expect(res.events.some((e) => e.type === 'kill')).toBe(true);
    expect(res.state.run.gold).toBeGreaterThan(s.run.gold);
  });

  it('can reach the exit to win', () => {
    let s = createStateRoguelikeGrid({ enemies: 'few' }, 2);
    s = { ...s, enemies: [], player: { x: s.exit.x - 1, y: s.exit.y } };
    const res = dispatchRoguelikeGrid(s, { type: 'move', dx: 1, dy: 0 });
    expect(res.state.status).toBe('won');
    expect(res.events.some((e) => e.type === 'won')).toBe(true);
    expect(roguelikeGridScore(res.state)).toBeGreaterThan(500);
  });

  it('enemies attack adjacent hero and can kill', () => {
    const s = createStateRoguelikeGrid({ enemies: 'few' }, 3);
    const openWalls = s.walls.map((_w, i) => {
      const x = i % s.size;
      const y = Math.floor(i / s.size);
      return x === 0 || y === 0 || x === s.size - 1 || y === s.size - 1;
    });
    const staged = {
      ...s,
      walls: openWalls,
      player: { x: 1, y: 1 },
      enemies: [{ id: 1, x: 3, y: 1, hp: 12, maxHp: 12, atk: 4 }],
      run: { ...s.run, hp: 3 },
    };
    const res = dispatchRoguelikeGrid(staged, { type: 'move', dx: 1, dy: 0 });
    expect(res.events.some((e) => e.type === 'hurt' && e.damage === 4)).toBe(true);
    expect(res.state.run.hp).toBe(0);
    expect(res.state.status).toBe('lost');
  });
});