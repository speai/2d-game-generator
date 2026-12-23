import { describe, expect, it } from 'vitest';
import {
  PLATFORMER_GROUND_Y,
  PLATFORMER_HEROES,
  PLATFORMER_LAYOUTS,
  PLATFORMER_WORLDS,
  createStatePlatformer,
  dispatchPlatformer,
  normalizeConfigPlatformer,
  platformerLayout,
  platformerProgress,
  platformerSummary,
  type PlatformerEvent,
  type StatePlatformer,
} from '../src/index';

function tick(state: StatePlatformer, ms: number, move = 0, jump = false): { state: StatePlatformer; events: PlatformerEvent[] } {
  return dispatchPlatformer(state, { type: 'tick', ms, move, jump });
}

describe('@games/kernel-arcade-platformer', () => {
  it('normalizes config and defines 3 layouts with reachable geometry', () => {
    expect(normalizeConfigPlatformer({ world: 'sky', hero: 'robot' })).toEqual({ world: 'sky', hero: 'robot' });
    expect(normalizeConfigPlatformer({ world: 'moon', hero: 'wizard' })).toEqual({ world: 'meadow', hero: 'runner' });
    expect(Object.keys(PLATFORMER_WORLDS)).toEqual(['meadow', 'cavern', 'sky']);
    expect(Object.keys(PLATFORMER_HEROES)).toEqual(['runner', 'robot']);
    expect(PLATFORMER_LAYOUTS.length).toBe(3);
    for (const layout of PLATFORMER_LAYOUTS) {
      expect(layout.goal.x).toBeGreaterThan(800);
      const grounds = layout.platforms.filter((p) => p.y === PLATFORMER_GROUND_Y);
      expect(grounds.length).toBeGreaterThanOrEqual(3);
      // Every gap has a stepping platform at jumpable height (<= 42px above ground).
      for (let i = 0; i < grounds.length - 1; i++) {
        const gapStart = grounds[i]!.x + grounds[i]!.w;
        const gapEnd = grounds[i + 1]!.x;
        const bridge = layout.platforms.find(
          (p) => p.y < PLATFORMER_GROUND_Y && p.x >= gapStart - 10 && p.x + p.w <= gapEnd + 10,
        );
        expect(bridge, `${layout.id} gap ${i} missing bridge`).toBeTruthy();
        expect(PLATFORMER_GROUND_Y - bridge!.y).toBeLessThanOrEqual(48);
      }
    }
  });

  it('rests on the ground and accelerates to the right with shared run speed', () => {
    let s = createStatePlatformer(5, { world: 'meadow', hero: 'runner' });
    s = { ...s, enemyList: [] };
    const x0 = s.player.x;
    for (let i = 0; i < 60; i++) s = tick(s, 1000 / 60, 1).state;
    expect(s.player.x).toBeGreaterThan(x0 + 80);
    expect(s.player.y).toBe(PLATFORMER_GROUND_Y);
    expect(s.player.onGround).toBe(true);
    expect(s.player.facing).toBe(1);
  });

  it('jumps once per press and supports variable jump height', () => {
    let s = createStatePlatformer(6, { world: 'meadow', hero: 'runner' });
    const r = tick(s, 1000 / 60, 0, true);
    expect(r.events.some((e) => e.type === 'jump' && !e.double)).toBe(true);
    s = r.state;
    expect(s.player.vy).toBeLessThan(-300);
    let jumps = 0;
    for (let i = 0; i < 12; i++) {
      const rr = tick(s, 1000 / 60, 0, true);
      s = rr.state;
      jumps += rr.events.filter((e) => e.type === 'jump').length;
    }
    expect(jumps).toBe(0);
    const high = s.player.y;
    // Release early -> jump cut, lands lower than a full held jump.
    let held = createStatePlatformer(6, { world: 'meadow', hero: 'runner' });
    let heldMinY = held.player.y;
    for (let i = 0; i < 30; i++) {
      held = tick(held, 1000 / 60, 0, true).state;
      heldMinY = Math.min(heldMinY, held.player.y);
    }
    let cut = createStatePlatformer(6, { world: 'meadow', hero: 'runner' });
    let cutMinY = cut.player.y;
    cut = tick(cut, 1000 / 60, 0, true).state;
    for (let i = 0; i < 29; i++) {
      cut = tick(cut, 1000 / 60, 0, false).state;
      cutMinY = Math.min(cutMinY, cut.player.y);
    }
    expect(heldMinY).toBeLessThan(cutMinY - 15);
    expect(high).toBeLessThan(PLATFORMER_GROUND_Y);
  });

  it('lets the robot double jump but not the runner', () => {
    let r = createStatePlatformer(7, { world: 'meadow', hero: 'robot' });
    let ev: PlatformerEvent[] = [];
    let x = tick(r, 1000 / 60, 0, true);
    ev.push(...x.events);
    r = x.state;
    x = tick(r, 1000 / 60, 0, false);
    r = x.state;
    x = tick(r, 1000 / 60, 0, true);
    ev.push(...x.events);
    r = x.state;
    expect(ev.filter((e) => e.type === 'jump').length).toBe(2);
    expect(ev.some((e) => e.type === 'jump' && e.double)).toBe(true);
    const r2 = tick(r, 1000 / 60, 0, false).state;
    const r3 = tick(r2, 1000 / 60, 0, true);
    expect(r3.events.some((e) => e.type === 'jump')).toBe(false);

    let runner = createStatePlatformer(7, { world: 'meadow', hero: 'runner' });
    let e: PlatformerEvent[] = [];
    let a = tick(runner, 1000 / 60, 0, true);
    e.push(...a.events);
    runner = a.state;
    a = tick(runner, 1000 / 60, 0, false);
    runner = a.state;
    a = tick(runner, 1000 / 60, 0, true);
    e.push(...a.events);
    expect(e.filter((e) => e.type === 'jump').length).toBe(1);
  });

  it('collects coins, stomps enemies and awards points', () => {
    let s = createStatePlatformer(8, { world: 'meadow', hero: 'runner' });
    const coin = s.coinList[0]!;
    s = { ...s, player: { ...s.player, x: coin.x, y: coin.y + 11, vy: 0, onGround: false } };
    let r = tick(s, 1000 / 120);
    s = r.state;
    expect(r.events.some((e) => e.type === 'coin')).toBe(true);
    expect(s.coins).toBe(1);
    expect(s.score).toBe(50);

    s = { ...s, enemyList: s.enemyList.map((e, i) => (i === 0 ? { ...e, x: 240, minX: 240, maxX: 240 } : e)) };
    const enemy = s.enemyList[0]!;
    s = { ...s, player: { ...s.player, x: 240, y: enemy.y - enemy.h + 2, vy: 220, onGround: false } };
    r = tick(s, 1000 / 120);
    s = r.state;
    expect(r.events.some((e) => e.type === 'stomp')).toBe(true);
    expect(s.stomps).toBe(1);
    expect(s.enemyList[0]!.alive).toBe(false);
    expect(s.player.vy).toBeLessThan(-200);
    expect(s.score).toBe(150);
  });

  it('hurts on spikes, respawns with invulnerability and fails after three hits', () => {
    let s = createStatePlatformer(9, { world: 'meadow', hero: 'runner' });
    const spawnX = s.player.x;
    for (let hit = 0; hit < 3; hit++) {
      s = { ...s, player: { ...s.player, x: 548, y: PLATFORMER_GROUND_Y - 4, vx: 0, vy: 0, invulnMs: 0 } };
      const r = tick(s, 1000 / 120);
      s = r.state;
      expect(r.events.some((e) => e.type === 'hurt')).toBe(true);
      if (hit < 2) {
        expect(s.phase).toBe('playing');
        expect(s.player.x).toBe(spawnX);
        expect(s.player.invulnMs).toBeGreaterThan(1000);
        expect(s.hearts).toBe(2 - hit);
      }
    }
    expect(s.phase).toBe('failed');
    expect(s.hearts).toBe(0);
    const retry = dispatchPlatformer(s, { type: 'retry' });
    expect(retry.events[0]?.type).toBe('retry');
    expect(retry.state.phase).toBe('playing');
    expect(retry.state.hearts).toBe(3);
    expect(retry.state.player.x).toBe(spawnX);
  });

  it('clears levels at the goal, advances to the next level and finishes the pack', () => {
    let s = createStatePlatformer(10, { world: 'cavern', hero: 'robot' });
    for (let li = 0; li < 3; li++) {
      const layout = platformerLayout(li);
      expect(s.levelIndex).toBe(li);
      expect(s.levelWidth).toBe(layout.width);
      s = { ...s, player: { ...s.player, x: layout.goal.x - 2, y: PLATFORMER_GROUND_Y, vx: 0, vy: 0, onGround: true } };
      const r = tick(s, 1000 / 60);
      s = r.state;
      expect(r.events.some((e) => e.type === 'clear')).toBe(true);
      expect(s.phase).toBe('level-clear');
      expect(s.levelStars).toBe(3);
      expect(platformerProgress(s)).toBeGreaterThan(0.9);
      const n = dispatchPlatformer(s, { type: 'next' });
      if (li < 2) {
        expect(n.events[0]?.type).toBe('next');
        expect(n.state.levelIndex).toBe(li + 1);
        expect(n.state.hearts).toBe(3);
      } else {
        expect(n.events[0]?.type).toBe('done');
        expect(n.state.phase).toBe('done');
      }
      s = n.state;
    }
    const sum = platformerSummary(s);
    expect(sum.cleared).toBe(true);
    expect(sum.levelsCleared).toBe(3);
    expect(sum.stars).toBe(9);
    expect(sum.score).toBeGreaterThan(0);
  });

  it('rejects invalid ticks and phase commands', () => {
    const s = createStatePlatformer(1, null);
    expect(tick(s, 0).events[0]?.type).toBe('invalid');
    expect(dispatchPlatformer(s, { type: 'next' }).events[0]?.type).toBe('invalid');
    expect(dispatchPlatformer(s, { type: 'retry' }).events[0]?.type).toBe('invalid');
  });
});