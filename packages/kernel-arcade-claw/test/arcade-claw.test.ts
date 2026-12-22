import { describe, expect, it } from 'vitest';
import {
  CLAW_DROP_MS,
  CLAW_MACHINES,
  CLAW_MODES,
  CLAW_NEW_BONUS,
  CLAW_TRIES,
  arcadeClawSummary,
  clawCollectionProgress,
  clawCurrentX,
  clawDropProgress,
  clawSlotsFor,
  clawXAt,
  createStateArcadeClaw,
  dispatchArcadeClaw,
  normalizeConfigArcadeClaw,
  type ArcadeClawEvent,
  type StateArcadeClaw,
} from '../src/index';

function swingMsForX(x: number, periodMs: number): number {
  const c = Math.max(0, Math.min(1, (x - 0.08) / (0.92 - 0.08)));
  return (c / 2) * periodMs;
}

function dropAtX(state: StateArcadeClaw, x: number): { state: StateArcadeClaw; events: ArcadeClawEvent[] } {
  const ms = swingMsForX(x, state.swingPeriodMs);
  const moved = dispatchArcadeClaw(state, { type: 'tick', ms });
  const dropped = dispatchArcadeClaw(moved.state, { type: 'drop' });
  const events = [...moved.events, ...dropped.events];
  let s = dropped.state;
  if (s.phase === 'drop') {
    const res = dispatchArcadeClaw(s, { type: 'tick', ms: CLAW_DROP_MS });
    s = res.state;
    events.push(...res.events);
  }
  return { state: s, events };
}

describe('kernel-arcade-claw config and layout', () => {
  it('normalizes machine and mode with defaults', () => {
    expect(normalizeConfigArcadeClaw(undefined)).toEqual({ machine: 'candy', mode: 'standard' });
    expect(normalizeConfigArcadeClaw({ machine: 'space', mode: 'steady' })).toEqual({ machine: 'space', mode: 'steady' });
    expect(normalizeConfigArcadeClaw({ machine: 'ocean', mode: 'turbo' })).toEqual({ machine: 'candy', mode: 'standard' });
    expect(normalizeConfigArcadeClaw({ machine: 'forest' })).toEqual({ machine: 'forest', mode: 'standard' });
  });

  it('each machine lays out six slots with four original characters and unique pools', () => {
    const names = new Set<string>();
    for (const machine of ['candy', 'forest', 'space'] as const) {
      const spec = CLAW_MACHINES[machine];
      expect(spec.prizes).toHaveLength(4);
      const slots = clawSlotsFor(machine);
      expect(slots).toHaveLength(6);
      expect(new Set(slots.map((s) => s.index)).size).toBe(6);
      expect(new Set(slots.map((s) => s.prizeId)).size).toBe(4);
      expect(slots.every((s) => s.caught === false)).toBe(true);
      expect(slots.every((s) => s.x > 0 && s.x < 1 && s.y > 0 && s.y < 1)).toBe(true);
      for (const p of spec.prizes) {
        expect(names.has(p.id)).toBe(false);
        names.add(p.id);
      }
    }
    expect(names.size).toBe(12);
  });

  it('boots a deterministic round with sanitized saved collection', () => {
    const a = createStateArcadeClaw({ machine: 'forest', mode: 'steady' }, { 'forest-deer': 2, 'forest-squirrel': -3, unknown: 9 });
    const b = createStateArcadeClaw({ machine: 'forest', mode: 'steady' }, { 'forest-deer': 2 });
    expect(a).toEqual(b);
    expect(a.collection).toEqual({ 'forest-deer': 2 });
    expect(a.phase).toBe('aim');
    expect(a.triesTotal).toBe(CLAW_TRIES);
    expect(a.triesLeft).toBe(CLAW_TRIES);
    expect(a.caught).toBe(0);
    expect(a.score).toBe(0);
    expect(a.swingMs).toBe(0);
    expect(a.swingPeriodMs).toBe(CLAW_MODES.steady.periodMs);
    expect(a.zoneHalfWidth).toBe(CLAW_MODES.steady.zone.halfWidth);
    expect(a.drop).toBeNull();
    expect(a.lastEvent).toBe('');
    expect(clawCollectionProgress(a.collection, 'forest')).toEqual({ owned: 1, total: 4, catches: 2 });
    expect(arcadeClawSummary(a)).toMatchObject({ caught: 0, triesLeft: 6, owned: 1, total: 4, progress: 0, newThisRound: 0 });
    const fresh = createStateArcadeClaw({ machine: 'forest', mode: 'steady' });
    expect(fresh.collection).toEqual({});
  });

  it('clawXAt is a triangle sweep between 0.08 and 0.92', () => {
    expect(clawXAt(0, 1800)).toBeCloseTo(0.08, 6);
    expect(clawXAt(900, 1800)).toBeCloseTo(0.92, 6);
    expect(clawXAt(1800, 1800)).toBeCloseTo(0.08, 6);
    expect(clawXAt(450, 1800)).toBeCloseTo(0.5, 6);
    expect(clawXAt(1200, 2400)).toBeCloseTo(0.92, 6);
    const s = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    expect(clawCurrentX(s)).toBeCloseTo(0.08, 6);
    const moved = dispatchArcadeClaw(s, { type: 'tick', ms: 450 }).state;
    expect(moved.swingMs).toBe(450);
    expect(moved.timeMs).toBe(450);
    expect(clawCurrentX(moved)).toBeCloseTo(0.5, 6);
    expect(moved.phase).toBe('aim');
  });
});

describe('kernel-arcade-claw dropping and judgement', () => {
  it('dropping exactly on a prize is perfect, takes the drop 900ms and catches it with new bonus', () => {
    const base = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    const target = base.slots[1]!;
    const moved = dispatchArcadeClaw(base, { type: 'tick', ms: swingMsForX(target.x, base.swingPeriodMs) }).state;
    const drop = dispatchArcadeClaw(moved, { type: 'drop' });
    expect(drop.state.phase).toBe('drop');
    expect(drop.events).toEqual([{ type: 'drop', slot: target.index, prizeId: target.prizeId, x: expect.any(Number), grade: 'perfect', distance: expect.any(Number) }]);
    expect(drop.state.drop).toMatchObject({ slot: target.index, prizeId: target.prizeId, grade: 'perfect', timerMs: CLAW_DROP_MS, durationMs: CLAW_DROP_MS });
    expect(drop.state.lastEvent).toBe('drop');
    expect(drop.state.lastGrade).toBe('perfect');
    expect(drop.state.triesLeft).toBe(6);
    expect(drop.state.score).toBe(0);
    expect(clawDropProgress(drop.state)).toBe(0);
    // Drop is frozen at the pressed x; ticking mid-way keeps the drop pending.
    const mid = dispatchArcadeClaw(drop.state, { type: 'tick', ms: 450 });
    expect(mid.events).toEqual([]);
    expect(mid.state.phase).toBe('drop');
    expect(clawDropProgress(mid.state)).toBeCloseTo(0.5, 2);
    expect(clawCurrentX(mid.state)).toBeCloseTo(drop.state.drop!.x, 6);
    const done = dispatchArcadeClaw(mid.state, { type: 'tick', ms: 450 });
    const A = done.state;
    expect(A.phase).toBe('aim');
    expect(A.drop).toBeNull();
    expect(A.swingMs).toBe(0);
    expect(A.triesLeft).toBe(5);
    expect(A.caught).toBe(1);
    expect(A.score).toBe(100 + CLAW_NEW_BONUS);
    expect(A.collection[target.prizeId]).toBe(1);
    expect(A.newThisRound).toBe(1);
    expect(A.slots[target.index]?.caught).toBe(true);
    expect(A.lastEvent).toBe('catch');
    expect(A.lastGrade).toBe('perfect');
    expect(A.lastPrizeId).toBe(target.prizeId);
    expect(A.lastPrizeName).toBe(target.prizeName);
    expect(A.lastIsNew).toBe(1);
    expect(A.lastPoints).toBe(150);
    expect(A.lastCount).toBe(1);
    expect(done.events).toEqual([{ type: 'catch', slot: target.index, prizeId: target.prizeId, prizeName: target.prizeName, grade: 'perfect', points: 150, isNew: true, count: 1, triesLeft: 5, score: 150 }]);
  });

  it('grades off-centre drops as good / ok and awards 70 / 40 base points', () => {
    const base = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    // slot 2 at 0.46; +0.032 is good (0.022 < d <= 0.042)
    const goodX = base.slots[2]!.x + 0.032;
    const g = dropAtX(base, goodX);
    expect(g.events[0]).toMatchObject({ type: 'drop', slot: 2, grade: 'good', prizeId: base.slots[2]!.prizeId });
    expect(g.state.lastGrade).toBe('good');
    expect(g.state.lastPoints).toBe(70 + CLAW_NEW_BONUS);
    expect(g.state.score).toBe(120);

    const okX = base.slots[2]!.x + 0.052;
    const o = dropAtX(base, okX);
    expect(o.events[0]).toMatchObject({ type: 'drop', slot: 2, grade: 'ok' });
    expect(o.state.lastPoints).toBe(40 + CLAW_NEW_BONUS);
    expect(o.state.score).toBe(90);
  });

  it('a steady claw has a wider zone and slower period than the standard claw', () => {
    const standard = createStateArcadeClaw({ machine: 'space', mode: 'standard' });
    const steady = createStateArcadeClaw({ machine: 'space', mode: 'steady' });
    expect(steady.swingPeriodMs).toBeGreaterThan(standard.swingPeriodMs);
    expect(steady.zoneHalfWidth).toBeGreaterThan(standard.zoneHalfWidth);
    const xOkForSteadyOnly = standard.slots[1]!.x + 0.068; // standard halfWidth 0.062 < 0.068 <= steady 0.078
    const std = dropAtX(standard, xOkForSteadyOnly);
    const stdGrade = (std.events[0] as { grade?: string } | undefined)?.grade;
    expect(stdGrade).toBe('miss');
    const st = dropAtX(steady, xOkForSteadyOnly);
    expect(st.events[0]).toMatchObject({ type: 'drop', grade: 'ok' });
    expect(st.state.lastEvent).toBe('catch');
  });

  it('pressing between two prizes can miss entirely, consumes a try and leaves slots untouched', () => {
    const base = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    const between = (base.slots[0]!.x + base.slots[1]!.x) / 2; // 0.22, 0.08 from both slots > 0.062
    const res = dropAtX(base, between);
    expect(res.events[0]).toMatchObject({ type: 'drop', grade: 'miss' });
    expect(res.events[1]).toMatchObject({ type: 'miss', grade: 'miss', triesLeft: 5, score: 0 });
    const A = res.state;
    expect(A.phase).toBe('aim');
    expect(A.triesLeft).toBe(5);
    expect(A.caught).toBe(0);
    expect(A.score).toBe(0);
    expect(A.collection).toEqual({});
    expect(A.slots.every((s) => !s.caught)).toBe(true);
    expect(A.lastEvent).toBe('miss');
    expect(A.lastGrade).toBe('miss');
    expect(A.lastPrizeId).toBe('');
    expect(A.lastPoints).toBe(0);
    expect(A.lastCount).toBe(0);
  });

  it('catching the same character twice counts both but only pays the new bonus once', () => {
    const base = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    // Candy layout [0,1,2,3,0,2]: slot 0 and slot 4 share prize 0.
    const p0 = base.slots[0]!;
    const p4 = base.slots[4]!;
    expect(p0.prizeId).toBe(p4.prizeId);
    const first = dropAtX(base, p0.x);
    expect(first.state.lastIsNew).toBe(1);
    expect(first.state.lastPoints).toBe(150);
    const second = dropAtX(first.state, p4.x);
    expect(second.state.lastIsNew).toBe(0);
    expect(second.state.lastCount).toBe(2);
    expect(second.state.lastPoints).toBe(100);
    expect(second.state.collection[p0.prizeId]).toBe(2);
    expect(second.state.newThisRound).toBe(1);
    expect(clawCollectionProgress(second.state.collection, 'candy').owned).toBe(1);
    expect(second.state.score).toBe(250);
    expect(second.state.caught).toBe(2);
    expect(clawCollectionProgress(second.state.collection, 'candy')).toEqual({ owned: 1, total: 4, catches: 2 });
  });

  it('rejects invalid commands, ignores drops while busy and refuses ticks after done', () => {
    const base = createStateArcadeClaw({ machine: 'candy', mode: 'standard' });
    for (const cmd of [{ type: 'tick', ms: 0 }, { type: 'tick', ms: -5 }, { type: 'tick', ms: Number.NaN }] as const) {
      const res = dispatchArcadeClaw(base, cmd as never);
      expect(res.state).toBe(base);
      expect(res.events[0]?.type).toBe('invalid');
    }
    const drop = dispatchArcadeClaw(base, { type: 'drop' }).state;
    const busy = dispatchArcadeClaw(drop, { type: 'drop' });
    expect(busy.state).toBe(drop);
    expect(busy.events).toEqual([{ type: 'invalid', reason: 'busy' }]);
    const after1 = dispatchArcadeClaw(drop, { type: 'tick', ms: CLAW_DROP_MS }).state;
    const after2 = dispatchArcadeClaw({ ...after1, phase: 'done' }, { type: 'drop' });
    expect(after2.state.phase).toBe('done');
    expect(after2.events).toEqual([{ type: 'invalid', reason: 'done' }]);
    const doneTick = dispatchArcadeClaw({ ...after1, phase: 'done' }, { type: 'tick', ms: 100 });
    expect(doneTick.events).toEqual([]);
    expect(doneTick.state.phase).toBe('done');
  });
});

describe('kernel-arcade-claw full round and persistence', () => {
  it('six perfect grabs end the round with all slots caught, 4 owned and a done event', () => {
    let s = createStateArcadeClaw({ machine: 'space', mode: 'standard' });
    const events: ArcadeClawEvent[] = [];
    for (let i = 0; i < 6; i++) {
      const target = s.slots.find((slot) => !slot.caught)!;
      const r = dropAtX(s, target.x);
      s = r.state;
      events.push(...r.events);
    }
    expect(s.phase).toBe('done');
    expect(s.triesLeft).toBe(0);
    expect(s.caught).toBe(6);
    expect(s.slots.every((x) => x.caught)).toBe(true);
    expect(clawCollectionProgress(s.collection, 'space')).toEqual({ owned: 4, total: 4, catches: 6 });
    expect(s.newThisRound).toBe(4);
    const expected = 4 * (100 + CLAW_NEW_BONUS) + 2 * 100;
    expect(s.score).toBe(expected);
    expect(events.filter((e) => e.type === 'catch')).toHaveLength(6);
    const doneEv = events[events.length - 1];
    expect(doneEv).toMatchObject({ type: 'done', caught: 6, score: expected, owned: 4, total: 4 });
    expect(s.lastEvent).toBe('done');
    const tickAfter = dispatchArcadeClaw(s, { type: 'tick', ms: 100 });
    expect(tickAfter.state).toBe(s);
    expect(tickAfter.events).toEqual([]);
    const dropAfter = dispatchArcadeClaw(s, { type: 'drop' });
    expect(dropAfter.state).toBe(s);
    expect(dropAfter.events).toEqual([{ type: 'invalid', reason: 'done' }]);
    expect(arcadeClawSummary(s)).toMatchObject({ caught: 6, triesLeft: 0, owned: 4, total: 4, progress: 1, newThisRound: 4 });
  });

  it('six misses finish with zero caught and score, and the done event still reports collection', () => {
    let s = createStateArcadeClaw({ machine: 'forest', mode: 'standard' }, { 'forest-squirrel': 1 });
    const events: ArcadeClawEvent[] = [];
    const missX = (s.slots[0]!.x + s.slots[1]!.x) / 2;
    for (let i = 0; i < 6; i++) {
      const r = dropAtX(s, missX);
      s = r.state;
      events.push(...r.events);
    }
    expect(s.phase).toBe('done');
    expect(s.caught).toBe(0);
    expect(s.score).toBe(0);
    expect(s.triesLeft).toBe(0);
    expect(events.filter((e) => e.type === 'miss')).toHaveLength(6);
    expect(events[events.length - 1]).toMatchObject({ type: 'done', caught: 0, score: 0, owned: 1, total: 4, collection: { 'forest-squirrel': 1 } });
  });

  it('a new round restores saved collection, keeps old discoveries non-new and resets slots/tries', () => {
    const first = createStateArcadeClaw({ machine: 'candy', mode: 'steady' });
    const target = first.slots[0]!;
    const after = dropAtX(first, target.x).state;
    expect(after.collection[target.prizeId]).toBe(1);
    const nextRound = createStateArcadeClaw({ machine: 'candy', mode: 'steady' }, after.collection);
    expect(nextRound.triesLeft).toBe(6);
    expect(nextRound.caught).toBe(0);
    expect(nextRound.score).toBe(0);
    expect(nextRound.newThisRound).toBe(0);
    expect(nextRound.slots.every((s) => !s.caught)).toBe(true);
    expect(nextRound.collection).toEqual(after.collection);
    expect(clawCollectionProgress(nextRound.collection, 'candy').owned).toBe(1);
    const again = dropAtX(nextRound, nextRound.slots[0]!.x).state;
    expect(again.lastIsNew).toBe(0);
    expect(again.lastCount).toBe(2);
    expect(again.lastPoints).toBe(100);
    expect(again.newThisRound).toBe(0);
  });
});