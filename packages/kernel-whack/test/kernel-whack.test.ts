import { describe, expect, it } from 'vitest';
import { kernelWhack, normalizeConfig } from '../src/kernel';
import type { ActiveCritter, EventWhack, StateWhack, WhackKind } from '../src/types';

function critter(id: number, hole: number, kind: WhackKind, remainingMs = 800, ttlMs = 800): ActiveCritter {
  return { id, hole, kind, remainingMs, ttlMs };
}

function state(overrides: Partial<StateWhack> = {}): StateWhack {
  return {
    holes: 9,
    durationMs: 30_000,
    elapsedMs: 0,
    difficulty: 'normal',
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    escaped: 0,
    bombsHit: 0,
    active: [],
    nextId: 10,
    spawnInMs: 5000,
    rngState: 42,
    status: 'playing',
    ...overrides,
  };
}

function tickFor(s: StateWhack, ms: number, stepMs = 50): { state: StateWhack; events: EventWhack[] } {
  let cur = s;
  const events: EventWhack[] = [];
  let left = ms;
  while (left > 0) {
    const step = Math.min(stepMs, left);
    const res = kernelWhack.tick!(cur, step);
    cur = res.state;
    events.push(...res.events);
    left -= step;
  }
  return { state: cur, events };
}

function advanceUntilSpawn(seed: number, overrides: Partial<StateWhack> = {}) {
  let cur = state({ rngState: seed, ...overrides });
  for (let i = 0; i < 400; i++) {
    const res = kernelWhack.tick!(cur, 25);
    cur = res.state;
    const spawn = res.events.find((e): e is Extract<EventWhack, { type: 'spawn' }> => e.type === 'spawn');
    if (spawn) return { state: cur, spawn };
  }
  throw new Error('no spawn happened');
}

describe('kernel-whack: config & initial state', () => {
  it('applies defaults and clamps invalid config', () => {
    expect(normalizeConfig(undefined)).toEqual({ holes: 9, durationMs: 30_000, difficulty: 'normal' });
    expect(normalizeConfig({ holes: 8, durationMs: 1000, difficulty: 'nope' as never })).toEqual({
      holes: 9,
      durationMs: 10_000,
      difficulty: 'normal',
    });
    expect(normalizeConfig({ holes: 100, durationMs: 999_999, difficulty: 'hard' })).toEqual({
      holes: 12,
      durationMs: 120_000,
      difficulty: 'hard',
    });
    expect(normalizeConfig({ holes: 6, durationMs: 15_000, difficulty: 'easy' }).holes).toBe(6);
  });

  it('starts idle, deterministic and not terminal', () => {
    const a = kernelWhack.createInitialState(123, {});
    const b = kernelWhack.createInitialState(123, {});
    expect(a).toEqual(b);
    expect(a.active).toEqual([]);
    expect(a.score).toBe(0);
    expect(a.status).toBe('playing');
    expect(kernelWhack.isTerminal(a)).toBe(false);
    expect(kernelWhack.checksum(a)).toBe(kernelWhack.checksum(b));
  });
});

describe('kernel-whack: spawner', () => {
  it('does not spawn before the first delay and spawns exactly one critter after it', () => {
    const start = kernelWhack.createInitialState(7, {});
    const before = tickFor(start, 600);
    expect(before.state.active).toHaveLength(0);
    expect(before.events.some((e) => e.type === 'spawn')).toBe(false);

    const after = tickFor(before.state, 200);
    expect(after.state.active).toHaveLength(1);
    expect(after.events.filter((e) => e.type === 'spawn')).toHaveLength(1);
    const spawned = after.state.active[0]!;
    expect(spawned.hole).toBeGreaterThanOrEqual(0);
    expect(spawned.hole).toBeLessThan(9);
    expect(['mole', 'gold', 'bomb']).toContain(spawned.kind);
  });

  it('never exceeds the difficulty concurrency cap during a long run', () => {
    let s = kernelWhack.createInitialState(99, { difficulty: 'hard', durationMs: 20_000 });
    let maxSeen = 0;
    let sawSpawn = false;
    for (let i = 0; i < 1250; i++) {
      const res = kernelWhack.tick!(s, 16);
      s = res.state;
      if (res.events.some((e) => e.type === 'spawn')) sawSpawn = true;
      maxSeen = Math.max(maxSeen, s.active.length);
      // No duplicate hole may hold two critters at once.
      expect(new Set(s.active.map((c) => c.hole)).size).toBe(s.active.length);
    }
    expect(sawSpawn).toBe(true);
    expect(maxSeen).toBeLessThanOrEqual(3);
    expect(s.status).toBe('over');
  });

  it('simulation is independent of how time is chunked (25ms slices)', () => {
    const a = state({ rngState: 2024, spawnInMs: 300, durationMs: 20_000 });
    const b = state({ rngState: 2024, spawnInMs: 300, durationMs: 20_000 });
    const big = kernelWhack.tick!(a, 3000).state;
    let small = b;
    for (let i = 0; i < 12; i++) small = kernelWhack.tick!(small, 250).state;
    expect(kernelWhack.checksum(small)).toBe(kernelWhack.checksum(big));
  });
});

describe('kernel-whack: hitting', () => {
  it('scores a mole, increments the combo and removes it from the board', () => {
    const s = state({ active: [critter(1, 4, 'mole')] });
    const res = kernelWhack.dispatch(s, { type: 'hit', hole: 4 });
    expect(res.state.active).toEqual([]);
    expect(res.state.score).toBe(10);
    expect(res.state.combo).toBe(1);
    expect(res.state.bestCombo).toBe(1);
    expect(res.state.hits).toBe(1);
    expect(res.events).toEqual([
      { type: 'hit', id: 1, hole: 4, kind: 'mole', gained: 10, score: 10, combo: 1 },
    ]);
  });

  it('adds a growing combo bonus (capped) and pays more for gold moles', () => {
    const s = state({
      combo: 2,
      score: 30,
      active: [critter(1, 0, 'mole', 500), critter(2, 8, 'gold', 500)],
    });
    const first = kernelWhack.dispatch(s, { type: 'hit', hole: 0 });
    expect(first.state.score).toBe(30 + 10 + 4);
    expect(first.state.combo).toBe(3);

    const gold = kernelWhack.dispatch(first.state, { type: 'hit', hole: 8 });
    expect(gold.state.score).toBe(44 + 30 + 6);
    expect(gold.state.combo).toBe(4);

    const capped = kernelWhack.dispatch(state({ combo: 50, active: [critter(3, 1, 'mole')] }), { type: 'hit', hole: 1 });
    expect(capped.state.score).toBe(10 + 16);
  });

  it('bomb resets the combo and subtracts points without going negative', () => {
    const s = state({ combo: 5, score: 15, active: [critter(1, 2, 'bomb')] });
    const res = kernelWhack.dispatch(s, { type: 'hit', hole: 2 });
    expect(res.state.score).toBe(0);
    expect(res.state.combo).toBe(0);
    expect(res.state.bombsHit).toBe(1);
    expect(res.state.hits).toBe(0);
    expect(res.events).toEqual([{ type: 'bomb', id: 1, hole: 2, penalty: 20, score: 0 }]);
  });

  it('an empty tap breaks the combo only when one exists; otherwise it is invalid and returns the same state', () => {
    const withCombo = state({ combo: 4, active: [critter(1, 3, 'mole')] });
    const miss = kernelWhack.dispatch(withCombo, { type: 'hit', hole: 0 });
    expect(miss.state.combo).toBe(0);
    expect(miss.events).toEqual([{ type: 'miss', hole: 0 }]);

    const idle = state({ combo: 0 });
    const invalid = kernelWhack.dispatch(idle, { type: 'hit', hole: 0 });
    expect(invalid.state).toBe(idle);
    expect(invalid.events).toEqual([{ type: 'invalid' }]);
    expect(kernelWhack.dispatch(idle, { type: 'hit', hole: 99 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('expired moles escape and break the combo; expired bombs just disappear', () => {
    const s = state({
      combo: 3,
      active: [critter(1, 0, 'mole', 40, 1000), critter(2, 5, 'bomb', 30, 1000)],
    });
    const res = kernelWhack.tick!(s, 50);
    expect(res.state.active).toEqual([]);
    expect(res.state.escaped).toBe(1);
    expect(res.state.combo).toBe(0);
    expect(res.events).toEqual([{ type: 'escape', id: 1, hole: 0, kind: 'mole' }]);
  });

  it('a simulated player can score by hitting spawned moles', () => {
    let s = kernelWhack.createInitialState(11, { durationMs: 10_000 });
    let hits = 0;
    for (let frame = 0; frame < 700 && s.status === 'playing'; frame++) {
      let res = kernelWhack.tick!(s, 16);
      s = res.state;
      const target = s.active.find((c) => c.kind === 'mole');
      if (target) {
        res = kernelWhack.dispatch(s, { type: 'hit', hole: target.hole });
        s = res.state;
        hits += 1;
      }
    }
    expect(hits).toBeGreaterThan(2);
    expect(s.score).toBeGreaterThan(0);
    expect(s.status).toBe('over');
    expect(s.hits).toBe(hits);
  });
});

describe('kernel-whack: round end', () => {
  it('ends exactly at duration, emits gameover once and returns the same state afterwards', () => {
    const start = kernelWhack.createInitialState(5, { durationMs: 10_000 });
    const early = tickFor(start, 9900);
    expect(early.state.status).toBe('playing');

    const end = kernelWhack.tick!(early.state, 500);
    expect(end.state.status).toBe('over');
    expect(end.state.elapsedMs).toBe(10_000);
    expect(end.events.filter((e) => e.type === 'gameover')).toHaveLength(1);
    expect(kernelWhack.isTerminal(end.state)).toBe(true);
    expect(kernelWhack.score(end.state)).toBe(end.state.score);

    const afterHit = kernelWhack.dispatch(end.state, { type: 'hit', hole: 0 });
    expect(afterHit.state).toBe(end.state);
    expect(afterHit.events).toEqual([{ type: 'invalid' }]);
    const afterTick = kernelWhack.tick!(end.state, 100);
    expect(afterTick.state).toBe(end.state);
    expect(afterTick.events).toEqual([]);
  });

  it('is deterministic for the same seed and same input script', () => {
    const play = (seed: number) => {
      let s = kernelWhack.createInitialState(seed, { durationMs: 10_000, difficulty: 'normal' });
      for (let frame = 0; frame < 800 && s.status === 'playing'; frame++) {
        s = kernelWhack.tick!(s, 16).state;
        if (frame % 14 === 0) {
          const pick = s.active[0];
          if (pick) s = kernelWhack.dispatch(s, { type: 'hit', hole: pick.hole }).state;
        }
      }
      return s;
    };
    const a = play(31);
    const b = play(31);
    expect(kernelWhack.checksum(a)).toBe(kernelWhack.checksum(b));
    expect(a.score).toBe(b.score);
    expect(a.status).toBe('over');
    expect(play(32).score).not.toBe(a.score);
  });
});

describe('kernel-whack: spawn event wiring', () => {
  it('spawn events carry an id that matches the active critter', () => {
    const { state: s, spawn } = advanceUntilSpawn(777);
    expect(s.active).toHaveLength(1);
    expect(s.active[0]).toMatchObject({ id: spawn.id, hole: spawn.hole, kind: spawn.kind });
    expect(s.nextId).toBe(spawn.id + 1);
  });
});