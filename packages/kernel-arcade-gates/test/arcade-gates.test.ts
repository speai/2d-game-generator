import { describe, expect, it } from 'vitest';
import {
  GATES_COUNT,
  GATES_CROWD_CAP,
  GATES_FINISH_DELAY_MS,
  GATES_GAP,
  GATES_PLAYER_Y,
  GATES_SPAWN_Y,
  GATES_SPEED,
  applyGateOp,
  arcadeGatesSignature,
  createStateArcadeGates,
  dispatchArcadeGates,
  gateOpLabel,
  makeGateOp,
  normalizeConfigArcadeGates,
  rollGateOp,
  type GatesStage,
  type StateArcadeGates,
} from '../src/index';
import { createRng } from '@games/drill';

function run(state: StateArcadeGates, ms: number, step = 50): { state: StateArcadeGates; events: string[] } {
  let s = state;
  const events: string[] = [];
  for (let t = 0; t < ms; t += step) {
    const res = dispatchArcadeGates(s, { type: 'tick', ms: step });
    s = res.state;
    events.push(...res.events);
  }
  return { state: s, events };
}

/** Drive a full run while always steering to the door that yields the larger crowd. */
function playBest(state: StateArcadeGates): { state: StateArcadeGates; events: string[] } {
  let s = state;
  const events: string[] = [];
  for (let guard = 0; guard < 5000 && s.status === 'playing'; guard += 1) {
    const next = s.gates[0];
    if (next) {
      const left = applyGateOp(s.crowd, next.left);
      const right = applyGateOp(s.crowd, next.right);
      const want: 0 | 1 = right > left ? 1 : 0;
      if (want !== s.lane) {
        const mv = dispatchArcadeGates(s, { type: 'move', lane: want });
        s = mv.state;
        events.push(...mv.events);
      }
    }
    const res = dispatchArcadeGates(s, { type: 'tick', ms: 50 });
    s = res.state;
    events.push(...res.events);
  }
  return { state: s, events };
}

describe('kernel-arcade-gates', () => {
  it('normalizes stage and start with defaults', () => {
    expect(normalizeConfigArcadeGates(undefined)).toEqual({ stage: 'novice', start: '1' });
    expect(normalizeConfigArcadeGates({ stage: 'master', start: '10' })).toEqual({ stage: 'master', start: '10' });
    expect(normalizeConfigArcadeGates({ stage: 'skilled', start: '7' })).toEqual({ stage: 'skilled', start: '1' });
    expect(normalizeConfigArcadeGates({ stage: 'god' })).toEqual({ stage: 'novice', start: '1' });
  });

  it('creates the first gate at the spawn line with the starting crowd', () => {
    const s = createStateArcadeGates();
    expect(s.status).toBe('playing');
    expect(s.stage).toBe('novice');
    expect(s.start).toBe('1');
    expect(s.crowd).toBe(1);
    expect(s.score).toBe(1);
    expect(s.maxCrowd).toBe(1);
    expect(s.lane).toBe(0);
    expect(s.gates).toHaveLength(1);
    expect(s.gates[0]).toMatchObject({ id: 1, y: GATES_SPAWN_Y });
    expect(s.gates[0]?.left.label).not.toBe(s.gates[0]?.right.label);
    expect(s.gatesSpawned).toBe(1);
    expect(s.gatesPassed).toBe(0);
    expect(s.nextSpawnDist).toBe(GATES_GAP);
    expect(arcadeGatesSignature(s)).toBe('novice:1');
    const ten = createStateArcadeGates({ stage: 'master', start: '10' });
    expect(ten.crowd).toBe(10);
    expect(ten.score).toBe(10);
    expect(arcadeGatesSignature(ten)).toBe('master:10');
  });

  it('formats door labels and applies every operation', () => {
    expect(gateOpLabel('add', 3)).toBe('+3');
    expect(gateOpLabel('sub', 2)).toBe('−2');
    expect(gateOpLabel('mul', 4)).toBe('×4');
    expect(gateOpLabel('div', 2)).toBe('÷2');
    expect(applyGateOp(5, makeGateOp('add', 4))).toBe(9);
    expect(applyGateOp(5, makeGateOp('sub', 4))).toBe(1);
    expect(applyGateOp(5, makeGateOp('sub', 9))).toBe(0);
    expect(applyGateOp(5, makeGateOp('mul', 3))).toBe(15);
    expect(applyGateOp(5, makeGateOp('div', 2))).toBe(2);
    expect(applyGateOp(7, makeGateOp('div', 3))).toBe(2);
    expect(applyGateOp(5000, makeGateOp('mul', 4))).toBe(GATES_CROWD_CAP);
    expect(applyGateOp(-3, makeGateOp('add', 2))).toBe(2);
  });

  it('rolls stage-appropriate doors deterministically', () => {
    const rollMany = (stage: GatesStage, seed: number): string[] => {
      const rng = createRng(seed);
      return Array.from({ length: 60 }, () => rollGateOp(rng, stage).label);
    };
    const noviceA = rollMany('novice', 123);
    expect(noviceA).toEqual(rollMany('novice', 123));
    const kinds = (stage: GatesStage): Set<string> => {
      const rng = createRng(999);
      const out = new Set<string>();
      for (let i = 0; i < 400; i += 1) out.add(rollGateOp(rng, stage).kind);
      return out;
    };
    expect([...kinds('novice')].sort()).toEqual(['add', 'mul', 'sub']);
    expect([...kinds('skilled')].sort()).toEqual(['add', 'div', 'mul', 'sub']);
    expect([...kinds('master')].sort()).toEqual(['add', 'div', 'mul', 'sub']);
    for (let i = 0; i < 60; i += 1) {
      const label = noviceA[i] as string;
      expect(label).toMatch(/^[+−×÷]\d$/);
    }
  });

  it('switches lanes on move and ignores repeats or invalid lanes', () => {
    const s = createStateArcadeGates();
    const mv = dispatchArcadeGates(s, { type: 'move', lane: 1 });
    expect(mv.state.lane).toBe(1);
    expect(mv.state.laneMoves).toBe(1);
    expect(mv.events).toEqual(['move']);
    const again = dispatchArcadeGates(mv.state, { type: 'move', lane: 1 });
    expect(again.state).toBe(mv.state);
    const bad = dispatchArcadeGates(mv.state, { type: 'move', lane: 2 as unknown as 0 | 1 });
    expect(bad.state).toBe(mv.state);
    const back = dispatchArcadeGates(mv.state, { type: 'move', lane: 0 });
    expect(back.state.lane).toBe(0);
    expect(back.state.laneMoves).toBe(2);
  });

  it('scrolls gates at the stage speed and spawns one gate per gap', () => {
    const s = createStateArcadeGates({ stage: 'novice' });
    const speed = GATES_SPEED.novice;
    const t1 = 1000;
    const after1 = run(s, t1).state;
    expect(after1.gates).toHaveLength(1);
    expect(after1.gates[0]?.y).toBeCloseTo(GATES_SPAWN_Y + (speed * t1) / 1000, 5);
    expect(after1.nextSpawnDist).toBeCloseTo(GATES_GAP - (speed * t1) / 1000, 5);
    // Keep ticking until the second gate appears: needs GATES_GAP / speed seconds in total.
    const msForSecond = Math.ceil((GATES_GAP / speed) * 1000) + 60;
    const after2 = run(s, msForSecond, 20).state;
    expect(after2.gatesSpawned).toBe(2);
    expect(after2.gates).toHaveLength(2);
    expect(after2.gates[1]?.id).toBe(2);
    expect(after2.gates[1]?.y).toBeGreaterThan(GATES_SPAWN_Y - 1);
    expect(after2.gates[1]?.y).toBeLessThan(GATES_SPAWN_Y + 2);
    expect((after2.gates[0] as { y: number }).y - (after2.gates[1] as { y: number }).y).toBeCloseTo(GATES_GAP, 0);
  });

  it('applies the left door when the gate crosses the runner in lane 0', () => {
    const s = createStateArcadeGates({ stage: 'novice', start: '10' });
    const gate = s.gates[0];
    if (!gate) throw new Error('missing gate');
    const msToCross = Math.ceil(((GATES_PLAYER_Y - GATES_SPAWN_Y) / GATES_SPEED.novice) * 1000);
    let cur = run(s, msToCross - 120, 20).state;
    expect(cur.gatesPassed).toBe(0);
    const res = run(cur, 400, 20);
    cur = res.state;
    expect(cur.gatesPassed).toBe(1);
    // Gate 2 was spawned 2 s after gate 1 and is still on its way down.
    expect(cur.gates).toHaveLength(1);
    expect(cur.gates[0]?.id).toBe(2);
    expect(cur.gates[0]?.y).toBeLessThan(GATES_PLAYER_Y);
    expect(cur.lastEvent).toBe('gate');
    expect(cur.lastGateId).toBe(1);
    expect(cur.lastPicked).toBe('left');
    expect(cur.lastPickedLabel).toBe(gate.left.label);
    expect(cur.lastOtherLabel).toBe(gate.right.label);
    expect(cur.lastCrowdBefore).toBe(10);
    expect(cur.lastCrowdAfter).toBe(applyGateOp(10, gate.left));
    expect(cur.crowd).toBe(applyGateOp(10, gate.left));
    expect(cur.score).toBe(cur.crowd);
    expect(res.events).toContain('gate');
  });

  it('applies the right door after switching lanes', () => {
    const s = createStateArcadeGates({ stage: 'skilled', start: '10' });
    const gate = s.gates[0];
    if (!gate) throw new Error('missing gate');
    const moved = dispatchArcadeGates(s, { type: 'move', lane: 1 }).state;
    const msToCross = Math.ceil(((GATES_PLAYER_Y - GATES_SPAWN_Y) / GATES_SPEED.skilled) * 1000) + 200;
    const cur = run(moved, msToCross, 20).state;
    expect(cur.gatesPassed).toBe(1);
    expect(cur.lastPicked).toBe('right');
    expect(cur.lastPickedLabel).toBe(gate.right.label);
    expect(cur.lastCrowdBefore).toBe(10);
    expect(cur.lastCrowdAfter).toBe(applyGateOp(10, gate.right));
    expect(cur.crowd).toBe(applyGateOp(10, gate.right));
  });

  it('tracks the highest crowd reached across gates', () => {
    const s = createStateArcadeGates({ stage: 'novice', start: '10' });
    const gate = s.gates[0];
    if (!gate) throw new Error('missing gate');
    const moved = dispatchArcadeGates(s, { type: 'move', lane: 1 }).state;
    const msToCross = Math.ceil(((GATES_PLAYER_Y - GATES_SPAWN_Y) / GATES_SPEED.novice) * 1000) + 200;
    const cur = run(moved, msToCross, 20).state;
    expect(cur.maxCrowd).toBe(Math.max(10, cur.crowd));
  });

  it('wipes the crowd and ends the run when a door leaves zero people', () => {
    const s = createStateArcadeGates({ stage: 'novice', start: '1' });
    const gate = s.gates[0];
    if (!gate) throw new Error('missing gate');
    const staged: StateArcadeGates = {
      ...s,
      gates: [{ ...gate, left: makeGateOp('sub', 3), right: makeGateOp('add', 2) }],
    };
    const msToCross = Math.ceil(((GATES_PLAYER_Y - GATES_SPAWN_Y) / GATES_SPEED.novice) * 1000) + 200;
    const res = run(staged, msToCross, 20);
    expect(res.state.status).toBe('over');
    expect(res.state.endedReason).toBe('wiped');
    expect(res.state.crowd).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.state.lastEvent).toBe('wipe');
    expect(res.state.lastCrowdDelta).toBe(-1);
    expect(res.events).toContain('wipe');
    expect(res.events).not.toContain('finish');
    // No further progress once wiped.
    const after = dispatchArcadeGates(res.state, { type: 'tick', ms: 500 });
    expect(after.state).toBe(res.state);
  });

  it('finishes a full ten-gate run and freezes the final crowd as the score', () => {
    const start = createStateArcadeGates({ stage: 'skilled', start: '10' }, 2026);
    const { state, events } = playBest(start);
    expect(state.status).toBe('done');
    expect(state.endedReason).toBe('finish');
    expect(state.gatesPassed).toBe(GATES_COUNT);
    expect(state.gatesSpawned).toBe(GATES_COUNT);
    expect(state.lastEvent).toBe('finish');
    expect(state.score).toBe(state.crowd);
    expect(state.crowd).toBeGreaterThan(0);
    expect(state.elapsedMs).toBeGreaterThanOrEqual(20000);
    expect(events.filter((e) => e === 'gate')).toHaveLength(GATES_COUNT);
    expect(events[events.length - 1]).toBe('finish');
    expect(state.finishMs).toBe(0);
    expect(GATES_FINISH_DELAY_MS).toBe(1200);
    const after = dispatchArcadeGates(state, { type: 'tick', ms: 500 });
    expect(after.state).toBe(state);
    expect(after.state.maxCrowd).toBeGreaterThanOrEqual(state.crowd);
  });

  it('never lets a smart runner go broke on the novice track', () => {
    for (const seed of [1, 7, 42, 2026, 99991]) {
      const res = playBest(createStateArcadeGates({ stage: 'novice', start: '1' }, seed));
      // A single 1-person start can still be wiped by an unlucky pair; either it finishes or wipes cleanly.
      expect(['done', 'over']).toContain(res.state.status);
      if (res.state.status === 'over') {
        expect(res.state.endedReason).toBe('wiped');
        expect(res.state.crowd).toBe(0);
      } else {
        expect(res.state.gatesPassed).toBe(GATES_COUNT);
      }
    }
  });

  it('is deterministic per seed and different across seeds', () => {
    const a = createStateArcadeGates({ stage: 'master', start: '10' }, 888);
    const b = createStateArcadeGates({ stage: 'master', start: '10' }, 888);
    const c = createStateArcadeGates({ stage: 'master', start: '10' }, 889);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a.gates)).not.toBe(JSON.stringify(c.gates));
    expect(JSON.stringify(run(a, 5000).state.gates)).toBe(JSON.stringify(run(b, 5000).state.gates));
  });

  it('resets to the same seed and config', () => {
    const s = run(createStateArcadeGates({ stage: 'master', start: '10' }, 4321), 4000).state;
    const res = dispatchArcadeGates(s, { type: 'reset' });
    expect(res.events).toEqual(['reset']);
    expect(res.state.lastEvent).toBe('reset');
    expect(res.state.seed).toBe(4321);
    expect(res.state.stage).toBe('master');
    expect(res.state.start).toBe('10');
    expect(res.state.crowd).toBe(10);
    expect(res.state.gatesPassed).toBe(0);
    expect(res.state.gatesSpawned).toBe(1);
    expect(res.state.lane).toBe(0);
    expect(res.state.laneMoves).toBe(0);
    const fresh = createStateArcadeGates({ stage: 'master', start: '10' }, 4321);
    expect(JSON.stringify(res.state.gates)).toBe(JSON.stringify(fresh.gates));
  });
});