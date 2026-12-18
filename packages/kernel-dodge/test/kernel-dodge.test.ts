import { describe, expect, it } from 'vitest';
import {
  BIRD_R,
  BIRD_X,
  DODGE_PRESETS,
  GAP_MARGIN_BOTTOM,
  GAP_MARGIN_TOP,
  GROUND_Y,
  kernelDodge,
  normalizeConfigDodge,
  PIPE_W,
  WORLD_H,
  WORLD_W,
} from '../src/kernel';
import type { DodgeDifficulty, EventDodge, StateDodge } from '../src/types';

function playingState(seed: number, difficulty: DodgeDifficulty, overrides: Partial<StateDodge> = {}): StateDodge {
  const base = kernelDodge.createInitialState(seed, { difficulty });
  return {
    ...base,
    status: 'playing',
    y: 300,
    vy: 0,
    distanceToSpawn: 1_000_000,
    ...overrides,
  };
}

describe('kernel-dodge: config & presets', () => {
  it('normalizes difficulty and exposes world constants', () => {
    expect(normalizeConfigDodge(undefined)).toBe('normal');
    expect(normalizeConfigDodge({ difficulty: 'easy' })).toBe('easy');
    expect(normalizeConfigDodge({ difficulty: 'hard' })).toBe('hard');
    expect(normalizeConfigDodge({ difficulty: 'insane' as never })).toBe('normal');
    expect([WORLD_W, WORLD_H, GROUND_Y]).toEqual([360, 600, 572]);
    // Harder presets: faster pipes and a narrower gap.
    expect(DODGE_PRESETS.hard.speed).toBeGreaterThan(DODGE_PRESETS.normal.speed);
    expect(DODGE_PRESETS.normal.speed).toBeGreaterThan(DODGE_PRESETS.easy.speed);
    expect(DODGE_PRESETS.hard.gapH).toBeLessThan(DODGE_PRESETS.normal.gapH);
    expect(DODGE_PRESETS.normal.gapH).toBeLessThan(DODGE_PRESETS.easy.gapH);
  });

  it('starts waiting: ticks are inert and the first flap launches the bird', () => {
    const s = kernelDodge.createInitialState(1, { difficulty: 'normal' });
    expect(s.status).toBe('waiting');
    expect(s.pipes).toEqual([]);
    const idle = kernelDodge.tick!(s, 500);
    expect(idle.state).toBe(s);
    expect(idle.events).toEqual([]);
    const launched = kernelDodge.dispatch(s, { type: 'flap' });
    expect(launched.state.status).toBe('playing');
    expect(launched.state.vy).toBe(DODGE_PRESETS.normal.flapVy);
    expect(launched.events).toEqual([{ type: 'flap', y: s.y, vy: DODGE_PRESETS.normal.flapVy }]);
    // Gravity pulls the bird down in the next tick.
    const after = kernelDodge.tick!(launched.state, 10);
    expect(after.state.vy).toBeCloseTo(DODGE_PRESETS.normal.flapVy + DODGE_PRESETS.normal.gravity * 0.01, 6);
    expect(after.state.elapsedMs).toBe(10);
  });

  it('is deterministic for the same seed', () => {
    const a = kernelDodge.createInitialState(99, { difficulty: 'hard' });
    const b = kernelDodge.createInitialState(99, { difficulty: 'hard' });
    expect(a).toEqual(b);
    expect(a.rngState).toBe(b.rngState);
    expect(a.distanceToSpawn).toBe(DODGE_PRESETS.hard.firstDelay);
  });
});

describe('kernel-dodge: physics & pipes', () => {
  it('integrates in slices of at most 10 ms (chunking invariance)', () => {
    const s = playingState(2, 'normal', { distanceToSpawn: 10 });
    const big = kernelDodge.tick!(s, 100).state;
    let small = s;
    for (let i = 0; i < 10; i++) small = kernelDodge.tick!(small, 10).state;
    expect(small).toEqual(big);
    expect(kernelDodge.checksum(small)).toBe(kernelDodge.checksum(big));
    expect(big.elapsedMs).toBe(100);
    expect(big.pipes.length).toBeGreaterThanOrEqual(1);
  });

  it('spawns pipes at the right edge with a gap inside the playable band', () => {
    const preset = DODGE_PRESETS.normal;
    for (let seed = 1; seed <= 12; seed++) {
      const s = playingState(seed, 'normal', { distanceToSpawn: 1 });
      const res = kernelDodge.tick!(s, 10);
      expect(res.state.pipes).toHaveLength(1);
      const pipe = res.state.pipes[0]!;
      expect(pipe.id).toBe(1);
      expect(pipe.x).toBeGreaterThan(WORLD_W - 10);
      expect(pipe.x).toBeLessThanOrEqual(WORLD_W);
      expect(pipe.gapY).toBeGreaterThanOrEqual(GAP_MARGIN_TOP);
      expect(pipe.gapY + pipe.gapH).toBeLessThanOrEqual(GROUND_Y - GAP_MARGIN_BOTTOM);
      expect(pipe.gapH).toBe(preset.gapH);
      expect(pipe.scored).toBe(false);
      expect(res.state.nextPipeId).toBe(2);
      // Next spawn is one spacing away (minus the tiny overshoot already consumed).
      expect(res.state.distanceToSpawn).toBeGreaterThan(preset.spacing - 10);
      expect(res.state.distanceToSpawn).toBeLessThanOrEqual(preset.spacing);
    }
  });

  it('scores once when a pipe has fully passed the bird', () => {
    const pipe = { id: 7, x: BIRD_X - PIPE_W - 5, gapY: 100, gapH: 300, scored: false };
    const s = playingState(3, 'normal', { y: 200, vy: 0, pipes: [pipe] });
    const res = kernelDodge.tick!(s, 10);
    expect(res.state.score).toBe(1);
    expect(res.state.pipes[0]!.scored).toBe(true);
    expect(res.events).toEqual([{ type: 'score', pipeId: 7, score: 1 }]);
    // No double scoring on later ticks.
    const later = kernelDodge.tick!(res.state, 10);
    expect(later.state.score).toBe(1);
    expect(later.events.some((e) => e.type === 'score')).toBe(false);
  });

  it('clamps the bird at the ceiling without killing it', () => {
    const s = playingState(4, 'normal', { y: 15, vy: -500, pipes: [] });
    const res = kernelDodge.tick!(s, 10);
    expect(res.state.y).toBe(BIRD_R);
    expect(res.state.vy).toBe(0);
    expect(res.state.status).toBe('playing');
    // After gravity is re-applied the bird drifts slightly down again, never above the ceiling.
    const next = kernelDodge.tick!(res.state, 10);
    expect(next.state.y).toBeGreaterThanOrEqual(BIRD_R);
    expect(next.state.y).toBeLessThan(BIRD_R + 1);
  });
});

describe('kernel-dodge: death', () => {
  it('dies when touching the ground', () => {
    const s = playingState(5, 'normal', { y: GROUND_Y - BIRD_R - 5, vy: 300, pipes: [] });
    const res = kernelDodge.tick!(s, 20);
    expect(res.state.status).toBe('over');
    expect(res.state.y).toBe(GROUND_Y - BIRD_R);
    const die = res.events.find((e) => e.type === 'die') as Extract<EventDodge, { type: 'die' }>;
    expect(die).toEqual({ type: 'die', cause: 'ground', y: GROUND_Y - BIRD_R });
    expect(kernelDodge.isTerminal(res.state)).toBe(true);
    // Ended games ignore flaps and ticks.
    expect(kernelDodge.dispatch(res.state, { type: 'flap' }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelDodge.tick!(res.state, 100).events).toEqual([]);
    expect(kernelDodge.tick!(res.state, 100).state).toBe(res.state);
  });

  it('dies when hitting a pipe (top or bottom part)', () => {
    // Bottom pipe: gap ends at y=10, bird sits at 300.
    const bottom = { id: 1, x: BIRD_X - 20, gapY: 0, gapH: 10, scored: false };
    const resBottom = kernelDodge.tick!(playingState(6, 'normal', { y: 300, vy: 0, pipes: [bottom] }), 10);
    expect(resBottom.state.status).toBe('over');
    expect(resBottom.events.find((e) => e.type === 'die')).toMatchObject({ type: 'die', cause: 'pipe' });

    // Top pipe: gap starts at y=500, bird sits at 300.
    const top = { id: 1, x: BIRD_X - 20, gapY: 500, gapH: 68, scored: false };
    const resTop = kernelDodge.tick!(playingState(6, 'normal', { y: 300, vy: 0, pipes: [top] }), 10);
    expect(resTop.state.status).toBe('over');
    expect(resTop.events.find((e) => e.type === 'die')).toMatchObject({ type: 'die', cause: 'pipe' });
  });

  it('survives passing through the middle of a gap', () => {
    const pipe = { id: 2, x: BIRD_X - PIPE_W / 2, gapY: 200, gapH: 170, scored: false };
    const res = kernelDodge.tick!(playingState(7, 'normal', { y: 285, vy: 0, pipes: [pipe] }), 10);
    expect(res.state.status).toBe('playing');
    expect(res.events.some((e) => e.type === 'die')).toBe(false);
  });

  it('a passive run dies on the ground and flaps keep it alive for a while', () => {
    const dt = 1000 / 60;
    const run = (flapEvery: number): { state: StateDodge; events: EventDodge[] } => {
      let state = kernelDodge.createInitialState(12, { difficulty: 'normal' });
      const events: EventDodge[] = [];
      let frame = 0;
      while (state.status !== 'over' && frame < 60 * 12) {
        if (frame % flapEvery === 0) {
          const flapped = kernelDodge.dispatch(state, { type: 'flap' });
          state = flapped.state;
          events.push(...flapped.events);
        }
        const res = kernelDodge.tick!(state, dt);
        state = res.state;
        events.push(...res.events);
        frame++;
      }
      return { state, events };
    };
    const passive = run(1_000_000);
    expect(passive.state.status).toBe('over');
    expect(passive.events.some((e) => e.type === 'die' && e.cause === 'ground')).toBe(true);
    expect(passive.state.score).toBe(0);

    const active = run(20); // flap ~3×/s
    expect(active.state.elapsedMs).toBeGreaterThan(passive.state.elapsedMs);
    // Same seed + same inputs => identical run (replayable / verifiable).
    const activeAgain = run(20);
    expect(kernelDodge.checksum(activeAgain.state)).toBe(kernelDodge.checksum(active.state));
  });

  it('checksum changes as the world moves', () => {
    const s = playingState(8, 'normal', { distanceToSpawn: 100 });
    const next = kernelDodge.tick!(s, 50).state;
    expect(kernelDodge.checksum(next)).not.toBe(kernelDodge.checksum(s));
  });
});