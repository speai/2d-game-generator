import { describe, expect, it } from 'vitest';
import {
  BOXER_ACTIONS,
  BOXER_DIFFS,
  BOXER_MAX_HEARTS,
  arcadeBoxerSummary,
  createStateArcadeBoxer,
  dispatchArcadeBoxer,
  normalizeConfigArcadeBoxer,
  type ArcadeBoxerEvent,
  type StateArcadeBoxer,
} from '../src/index';

function tick(state: StateArcadeBoxer, ms: number) {
  return dispatchArcadeBoxer(state, { type: 'tick', ms });
}

/** Advance in small slices until the next cue spawns or a stop condition returns true. */
function advanceUntilCue(state: StateArcadeBoxer, step = 20): { state: StateArcadeBoxer; events: ArcadeBoxerEvent[] } {
  let s = state;
  const events: ArcadeBoxerEvent[] = [];
  let guard = 0;
  while (!s.activeCue && s.status === 'playing' && guard < 5000) {
    guard += 1;
    const r = tick(s, step);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

describe('kernel-arcade-boxer config and spawn', () => {
  it('normalizes difficulty and duration with defaults', () => {
    expect(normalizeConfigArcadeBoxer(undefined)).toEqual({ difficulty: 'normal', duration: '30' });
    expect(normalizeConfigArcadeBoxer({ difficulty: 'hard', duration: '60' })).toEqual({ difficulty: 'hard', duration: '60' });
    expect(normalizeConfigArcadeBoxer({ difficulty: 'expert', duration: '999' })).toEqual({ difficulty: 'normal', duration: '30' });
    expect(normalizeConfigArcadeBoxer({ difficulty: 'easy', duration: '60' })).toEqual({ difficulty: 'easy', duration: '60' });
  });

  it('boots deterministic state with difficulty-derived HP, interval and windows', () => {
    const a = createStateArcadeBoxer({ difficulty: 'hard', duration: '60' }, 42);
    const b = createStateArcadeBoxer({ difficulty: 'hard', duration: '60' }, 42);
    expect(a).toEqual(b);
    expect(a.seed).toBe(42);
    expect(a.rngState).toBe(42);
    expect(a.totalMs).toBe(60000);
    expect(a.opponentMaxHp).toBe(BOXER_DIFFS.hard.opponentHp);
    expect(a.opponentHp).toBe(BOXER_DIFFS.hard.opponentHp);
    expect(a.intervalMs).toBe(BOXER_DIFFS.hard.intervalMs);
    expect(a.windows).toEqual(BOXER_DIFFS.hard.windows);
    expect(a.hearts).toBe(BOXER_MAX_HEARTS);
    expect(a.maxHearts).toBe(BOXER_MAX_HEARTS);
    expect(a.status).toBe('playing');
    expect(a.activeCue).toBeNull();
    expect(a.nextCueAtMs).toBe(a.leadInMs);
    expect(a.cueSeq).toBe(0);
    expect(a.cuesSpawned).toBe(0);
    expect(a.accuracy.judged).toBe(0);
    expect(a.score).toBe(0);
    expect(a.lastEvent).toBe('');
    expect(arcadeBoxerSummary(a).progress).toBe(0);
    expect(createStateArcadeBoxer(undefined, 1).difficulty).toBe('normal');
    expect(createStateArcadeBoxer(undefined, Number.NaN).seed).toBe(20260401);
  });

  it('spawns the first cue exactly at lead-in and advances RNG only on spawn', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 7);
    const early = tick(base, 500);
    expect(early.state.timeMs).toBe(500);
    expect(early.state.activeCue).toBeNull();
    expect(early.state.rngState).toBe(base.rngState);
    expect(early.events).toEqual([]);
    const spawned = tick(base, base.leadInMs);
    expect(spawned.state.timeMs).toBe(base.leadInMs);
    expect(spawned.state.activeCue).toMatchObject({ id: 1, atMs: base.leadInMs });
    expect(BOXER_ACTIONS).toContain(spawned.state.activeCue?.kind);
    expect(spawned.state.cuesSpawned).toBe(1);
    expect(spawned.state.nextCueAtMs).toBe(base.leadInMs + base.intervalMs);
    expect(spawned.events).toEqual([{ type: 'spawn', cueId: 1, kind: spawned.state.activeCue?.kind, atMs: base.leadInMs }]);
    expect(spawned.state.rngState).not.toBe(base.rngState);
  });

  it('different seeds generate different cue sequences and never three identical cues in a row', () => {
    const run = (seed: number) => {
      let s = createStateArcadeBoxer({ difficulty: 'hard', duration: '60' }, seed);
      const kinds: string[] = [];
      for (let i = 0; i < 40; i++) {
        const adv = advanceUntilCue(s);
        s = adv.state;
        const kind = s.activeCue?.kind ?? '';
        kinds.push(kind);
        // resolve correctly with a large HP pool so the 40-cue sequence never ends early by KO
        const r = dispatchArcadeBoxer({ ...s, opponentHp: 999 }, { type: 'act', action: s.activeCue!.kind });
        s = r.state;
      }
      return { kinds, s };
    };
    const a = run(1);
    const b = run(2);
    expect(a.kinds).not.toEqual(b.kinds);
    for (let i = 2; i < a.kinds.length; i++) {
      expect(a.kinds[i] === a.kinds[i - 1] && a.kinds[i] === a.kinds[i - 2]).toBe(false);
    }
    for (let i = 2; i < b.kinds.length; i++) {
      expect(b.kinds[i] === b.kinds[i - 1] && b.kinds[i] === b.kinds[i - 2]).toBe(false);
    }
    expect(a.kinds).toHaveLength(40);
    expect(a.s.hits).toBe(40);
  });
});

describe('kernel-arcade-boxer actions and judgement', () => {
  it('a matching action at cue time is a perfect hit: damage 3, score 100, combo 1', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 3);
    const spawned = tick(base, base.leadInMs).state;
    const kind = spawned.activeCue!.kind;
    const res = dispatchArcadeBoxer(spawned, { type: 'act', action: kind });
    expect(res.events).toEqual([{ type: 'hit', cueId: 1, action: kind, grade: 'perfect', offsetMs: 0, points: 100, combo: 1, damage: 3, opponentHp: spawned.opponentMaxHp - 3 }]);
    expect(res.state.activeCue).toBeNull();
    expect(res.state.opponentHp).toBe(spawned.opponentMaxHp - 3);
    expect(res.state.score).toBe(100);
    expect(res.state.hits).toBe(1);
    expect(res.state.perfects).toBe(1);
    expect(res.state.accuracy.counts.perfect).toBe(1);
    expect(res.state.combo).toEqual({ combo: 1, best: 1, total: 100 });
    expect(res.state.reactionCount).toBe(1);
    expect(res.state.reactionTotalMs).toBe(0);
    expect(res.state.lastEvent).toBe('hit');
    expect(res.state.lastGrade).toBe('perfect');
    expect(res.state.lastDamage).toBe(3);
  });

  it('rate-limits judgements by difficulty: 500ms is good on easy, perfect on normal? (normal is 340)', () => {
    const easy = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 3);
    const spawnedEasy = tick(easy, easy.leadInMs).state;
    const at500 = tick(spawnedEasy, 500).state;
    const good = dispatchArcadeBoxer(at500, { type: 'act', action: at500.activeCue!.kind });
    expect(good.events[0]).toMatchObject({ type: 'hit', grade: 'good', offsetMs: 500, damage: 2, opponentHp: easy.opponentMaxHp - 2 });
    expect(good.state.score).toBe(72);

    const normal = createStateArcadeBoxer({ difficulty: 'normal', duration: '30' }, 3);
    const spawnedNormal = tick(normal, normal.leadInMs).state;
    const at500n = tick(spawnedNormal, 500).state;
    const goodN = dispatchArcadeBoxer(at500n, { type: 'act', action: at500n.activeCue!.kind });
    expect(goodN.events[0]).toMatchObject({ type: 'hit', grade: 'good', damage: 2 });
    expect(goodN.state.score).toBe(72);

    const at800 = tick(spawnedEasy, 800).state;
    const ok = dispatchArcadeBoxer(at800, { type: 'act', action: at800.activeCue!.kind });
    expect(ok.events[0]).toMatchObject({ type: 'hit', grade: 'ok', offsetMs: 800, damage: 1 });
    expect(ok.state.score).toBe(42);
    expect(ok.state.oks).toBe(1);
  });

  it('pressing a wrong action breaks combo and costs one heart', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 3);
    const spawned = tick(base, base.leadInMs).state;
    const kind = spawned.activeCue!.kind;
    // first get a combo point
    const hit = dispatchArcadeBoxer({ ...spawned, combo: { combo: 2, best: 2, total: 200 } }, { type: 'act', action: kind }).state;
    expect(hit.combo.combo).toBe(3);
    // next cue
    const next = advanceUntilCue(hit).state;
    expect(next.activeCue).toBeTruthy();
    const wrongAction = BOXER_ACTIONS.find((a) => a !== next.activeCue!.kind)!;
    const res = dispatchArcadeBoxer(next, { type: 'act', action: wrongAction });
    expect(res.events[0]).toMatchObject({ type: 'wrong', cueId: next.activeCue!.id, action: wrongAction, expected: next.activeCue!.kind, hearts: BOXER_MAX_HEARTS - 1 });
    expect(res.state.hearts).toBe(2);
    expect(res.state.wrongs).toBe(1);
    expect(res.state.misses).toBe(1);
    expect(res.state.combo.combo).toBe(0);
    expect(res.state.combo.best).toBeGreaterThanOrEqual(1);
    expect(res.state.accuracy.counts.miss).toBe(1);
    expect(res.state.activeCue).toBeNull();
    expect(res.state.lastEvent).toBe('wrong');
    expect(res.state.lastAuto).toBe(0);
    expect(res.state.score).toBe(hit.score);
  });

  it('pressing with no active cue is an empty action and leaves state untouched', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 3);
    const res = dispatchArcadeBoxer(base, { type: 'act', action: 'punch' });
    expect(res.state).toBe(base);
    expect(res.events).toEqual([{ type: 'empty', action: 'punch' }]);
  });

  it('auto-misses when the reaction window expires, dropping a heart each time until KO loss', () => {
    let s = tick(createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 5), 1600).state;
    const expire = s.activeCue!.atMs + s.windows.ok;
    const r1 = tick(s, s.windows.ok + 10);
    expect(r1.events[0]).toMatchObject({ type: 'miss', cueId: 1, expected: s.activeCue!.kind, auto: true, hearts: 2 });
    expect(r1.state.activeCue).toBeNull();
    expect(r1.state.hearts).toBe(2);
    expect(r1.state.misses).toBe(1);
    expect(r1.state.lastEvent).toBe('miss');
    expect(r1.state.lastAuto).toBe(1);
    expect(r1.state.timeMs).toBe(expire + 10);
    let events: ArcadeBoxerEvent[] = [];
    s = r1.state;
    while (s.status === 'playing') {
      const adv = advanceUntilCue(s);
      events = adv.events;
      s = adv.state;
      if (!s.activeCue) break;
      const miss = tick(s, s.windows.ok + 5);
      s = miss.state;
      events = miss.events;
    }
    expect(events.some((e) => e.type === 'done' && e.reason === 'ko-loss' && e.won === false && e.hearts === 0)).toBe(true);
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('ko-loss');
    expect(s.won).toBe(false);
    expect(s.hearts).toBe(0);
    expect(s.misses).toBe(3);
  });
});

describe('kernel-arcade-boxer end states and purity', () => {
  it('perfect hits knock the opponent out early with ko-win', () => {
    let s = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 8);
    const hitsNeeded = Math.ceil(s.opponentMaxHp / 3);
    let doneEv: ArcadeBoxerEvent | null = null;
    const events: ArcadeBoxerEvent[] = [];
    for (let i = 0; i < hitsNeeded; i++) {
      const adv = advanceUntilCue(s);
      s = adv.state;
      events.push(...adv.events);
      const r = dispatchArcadeBoxer(s, { type: 'act', action: s.activeCue!.kind });
      s = r.state;
      events.push(...r.events);
      if (r.events.some((e) => e.type === 'done')) doneEv = r.events.find((e) => e.type === 'done')!;
      if (s.status === 'done') break;
    }
    expect(hitsNeeded).toBe(6);
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('ko-win');
    expect(s.won).toBe(true);
    expect(s.opponentHp).toBe(0);
    expect(s.hearts).toBe(3);
    expect(s.hits).toBe(6);
    expect(s.accuracy.counts.perfect).toBe(6);
    expect(s.combo.combo).toBe(6);
    expect(s.score).toBeGreaterThanOrEqual(600);
    expect(doneEv).toMatchObject({ type: 'done', reason: 'ko-win', won: true, opponentHp: 0, hearts: 3 });
    expect(arcadeBoxerSummary(s)).toMatchObject({ won: true, hits: 6, damageDealt: 18, opponentHp: 0, avgOffsetMs: 0 });
  });

  it('time up decides the round: judge-win at <=40% HP left, otherwise a decision loss', () => {
    const base = createStateArcadeBoxer({ difficulty: 'hard', duration: '30' }, 9);
    const tank = { ...base, opponentMaxHp: 100, opponentHp: 100, hearts: 99, maxHearts: 99 };
    const timeLoss = tick(tank, 30000);
    expect(timeLoss.state.status).toBe('done');
    expect(timeLoss.state.endedReason).toBe('time');
    expect(timeLoss.state.won).toBe(false);
    expect(timeLoss.events.some((e) => e.type === 'done' && e.reason === 'time' && e.won === false)).toBe(true);
    expect(timeLoss.state.activeCue).toBeNull();

    const near = { ...base, opponentMaxHp: 100, opponentHp: 40, hearts: 99, maxHearts: 99 };
    const timeWin = tick(near, 30000);
    expect(timeWin.state.endedReason).toBe('time');
    expect(timeWin.state.won).toBe(true);
    expect(timeWin.events.some((e) => e.type === 'done' && e.reason === 'time' && e.won === true)).toBe(true);
  });

  it('large ticks spawn and expire cues deterministically in event order', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 11);
    const big = tick(base, 6000);
    const steps: { state: StateArcadeBoxer; events: ArcadeBoxerEvent[] } = { state: base, events: [] };
    let s = base;
    for (let i = 0; i < 600; i++) {
      const r = tick(s, 10);
      s = r.state;
      steps.events.push(...r.events);
      if (s.status === 'done') break;
    }
    expect(big.state).toEqual(s);
    expect(big.events).toEqual(steps.events);
    expect(big.state.hearts).toBe(0);
    expect(big.state.endedReason).toBe('ko-loss');
    expect(big.events.filter((e) => e.type === 'spawn').length).toBeGreaterThanOrEqual(3);
    expect(big.events.filter((e) => e.type === 'miss').length).toBe(3);
  });

  it('rejects invalid commands and ignores ticks/actions after done', () => {
    const base = createStateArcadeBoxer({ difficulty: 'easy', duration: '30' }, 4);
    for (const cmd of [
      { type: 'tick', ms: 0 },
      { type: 'tick', ms: -1 },
      { type: 'tick', ms: Number.NaN },
      { type: 'act', action: 'jump' },
    ] as const) {
      const res = dispatchArcadeBoxer(base, cmd as never);
      expect(res.state).toBe(base);
      expect(res.events[0]?.type).toBe('invalid');
    }
    const done = tick({ ...base, opponentHp: 0 }, 1).state;
    // opponentHp 0 isn't auto-ended until an action/tick end check; with time<total just tick; construct finished via KO:
    let s = tick(base, base.leadInMs).state;
    const act = dispatchArcadeBoxer(s, { type: 'act', action: s.activeCue!.kind }).state;
    s = { ...act, opponentHp: 3 };
    const adv = advanceUntilCue(s).state;
    s = dispatchArcadeBoxer(adv, { type: 'act', action: adv.activeCue!.kind }).state;
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('ko-win');
    expect(dispatchArcadeBoxer(s, { type: 'tick', ms: 50 }).state).toBe(s);
    expect(dispatchArcadeBoxer(s, { type: 'tick', ms: 50 }).events).toEqual([]);
    const afterAct = dispatchArcadeBoxer(s, { type: 'act', action: 'punch' });
    expect(afterAct.state).toBe(s);
    expect(afterAct.events[0]?.type).toBe('invalid');
    expect(done.timeMs).toBeGreaterThanOrEqual(0);
  });

  it('same seed and same command sequence replay identically', () => {
    const run = () => {
      let s = createStateArcadeBoxer({ difficulty: 'normal', duration: '30' }, 123);
      const log: string[] = [];
      for (let i = 0; i < 40; i++) {
        const adv = advanceUntilCue(s);
        s = adv.state;
        log.push(...adv.events.map((e) => e.type));
        if (s.activeCue) {
          const delay = i % 3 === 0 ? 50 : i % 3 === 1 ? 500 : 850;
          s = tick(s, delay).state;
          const act = dispatchArcadeBoxer(s, { type: 'act', action: s.activeCue?.kind ?? 'punch' });
          s = act.state;
          log.push(...act.events.map((e) => e.type));
        }
        if (s.status === 'done') break;
      }
      return { s, log };
    };
    const a = run();
    const b = run();
    expect(a.s).toEqual(b.s);
    expect(a.log).toEqual(b.log);
    expect(a.log.length).toBeGreaterThan(3);
  });

  it('summary reports avg response, accuracy and combo fields', () => {
    const base = createStateArcadeBoxer({ difficulty: 'normal', duration: '60' }, 6);
    let s = tick(base, base.leadInMs).state;
    s = dispatchArcadeBoxer(s, { type: 'act', action: s.activeCue!.kind }).state; // offset 0
    const adv = advanceUntilCue(s).state;
    s = tick(adv, 400).state;
    s = dispatchArcadeBoxer(s, { type: 'act', action: s.activeCue!.kind }).state; // offset 400 => good
    const sum = arcadeBoxerSummary(s);
    expect(sum.hits).toBe(2);
    expect(sum.totalCues).toBe(2);
    expect(sum.maxCombo).toBe(2);
    expect(sum.perfects).toBe(1);
    expect(sum.goods).toBe(1);
    expect(sum.avgOffsetMs).toBe(200);
    expect(sum.accuracy).toBeCloseTo(((1 + 0.72) / 2) * 100, 1);
    expect(sum.progress).toBeGreaterThan(0);
    expect(sum.progress).toBeLessThan(1);
  });
});