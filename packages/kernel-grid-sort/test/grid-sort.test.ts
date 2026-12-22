import { describe, expect, it } from 'vitest';
import { awardScore } from '@games/drill';
import {
  SORT_QUEUE_LENGTH,
  SORT_SPEED_SPEC,
  buildSortQueue,
  createStateGridSort,
  currentSortAnswer,
  currentSortItem,
  dispatchGridSort,
  gridSortSignature,
  normalizeConfigGridSort,
  sortAnswer,
  type StateGridSort,
} from '../src/index';

const SEED = 20261222;

describe('kernel-grid-sort', () => {
  it('normalizes config with defaults', () => {
    expect(normalizeConfigGridSort(undefined)).toEqual({ rule: 'color', speed: 'calm' });
    expect(normalizeConfigGridSort({ rule: 'shape', speed: 'rush' })).toEqual({ rule: 'shape', speed: 'rush' });
    expect(normalizeConfigGridSort({ rule: 'dots', speed: 'calm' })).toEqual({ rule: 'dots', speed: 'calm' });
    expect(normalizeConfigGridSort({ rule: 'size', speed: 'turbo' })).toEqual({ rule: 'color', speed: 'calm' });
  });

  it('builds a deterministic balanced queue whose answers match the active rule', () => {
    for (const rule of ['color', 'shape', 'dots'] as const) {
      const q1 = buildSortQueue(SEED, rule);
      const q2 = buildSortQueue(SEED, rule);
      expect(q1).toEqual(q2);
      expect(q1).toHaveLength(SORT_QUEUE_LENGTH);
      const counts = [0, 0, 0];
      for (const item of q1) {
        expect(item.shape).toBeGreaterThanOrEqual(0);
        expect(item.shape).toBeLessThanOrEqual(2);
        expect(item.color).toBeGreaterThanOrEqual(0);
        expect(item.color).toBeLessThanOrEqual(2);
        expect(item.dots).toBeGreaterThanOrEqual(1);
        expect(item.dots).toBeLessThanOrEqual(3);
        counts[sortAnswer(rule, item)] = (counts[sortAnswer(rule, item)] ?? 0) + 1;
        if (rule === 'color') expect(item.color).toBe(sortAnswer(rule, item));
        if (rule === 'shape') expect(item.shape).toBe(sortAnswer(rule, item));
        if (rule === 'dots') expect(item.dots).toBe(sortAnswer(rule, item) + 1);
      }
      expect(counts).toEqual([60, 60, 60]);
    }
    expect(buildSortQueue(SEED, 'color')).not.toEqual(buildSortQueue(SEED + 1, 'color'));
    expect(buildSortQueue(SEED, 'color')).not.toEqual(buildSortQueue(SEED, 'shape'));
  });

  it('initial state carries speed time, first item and zeroed counters', () => {
    const s = createStateGridSort(SEED, { rule: 'shape', speed: 'rush' });
    expect(s.rule).toBe('shape');
    expect(s.speed).toBe('rush');
    expect(s.totalMs).toBe(SORT_SPEED_SPEC.rush.timeMs);
    expect(s.totalMs).toBe(45_000);
    expect(s.remainingMs).toBe(45_000);
    expect(s.elapsedMs).toBe(0);
    expect(s.itemIndex).toBe(0);
    expect(s.score).toBe(0);
    expect(s.streak).toBe(0);
    expect(s.correct).toBe(0);
    expect(s.wrong).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.lastEvent).toBe('');
    expect(currentSortItem(s)).toEqual(s.queue[0]);
    expect(currentSortAnswer(s)).toBe(sortAnswer('shape', s.queue[0]!));
    expect(gridSortSignature(s)).toBe('shape:rush');
    expect(createStateGridSort(SEED).totalMs).toBe(60_000);
  });

  it('a correct sort scores 10, advances the queue and keeps the streak', () => {
    const s = createStateGridSort(SEED, { rule: 'color', speed: 'calm' });
    const first = currentSortItem(s)!;
    const ans = sortAnswer('color', first);
    const res = dispatchGridSort(s, { type: 'sort', bin: ans });
    expect(res.events).toEqual(['correct']);
    expect(res.state.score).toBe(10);
    expect(res.state.lastPoints).toBe(10);
    expect(res.state.streak).toBe(1);
    expect(res.state.bestStreak).toBe(1);
    expect(res.state.correct).toBe(1);
    expect(res.state.wrong).toBe(0);
    expect(res.state.itemIndex).toBe(1);
    expect(res.state.lastEvent).toBe('sort-correct');
    expect(res.state.lastCorrect).toBe(true);
    expect(res.state.lastBin).toBe(ans);
    expect(res.state.lastAnswer).toBe(ans);
    expect(res.state.lastItem).toEqual(first);
    expect(currentSortItem(res.state)).toEqual(s.queue[1]);
  });

  it('consecutive correct sorts apply the streak multiplier', () => {
    let s = createStateGridSort(SEED, { rule: 'dots', speed: 'calm' });
    for (let i = 1; i <= 4; i++) {
      const ans = currentSortAnswer(s);
      const res = dispatchGridSort(s, { type: 'sort', bin: ans });
      s = res.state;
      expect(s.streak).toBe(i);
      expect(s.lastPoints).toBe(awardScore(10, i, { step: 0.1, cap: 2 }));
    }
    expect(s.score).toBe(10 + 11 + 12 + 13);
    expect(s.bestStreak).toBe(4);
    expect(s.itemIndex).toBe(4);
  });

  it('a wrong bin keeps the current item, resets the streak and counts a mistake', () => {
    let s = createStateGridSort(SEED, { rule: 'shape', speed: 'calm' });
    const item = currentSortItem(s)!;
    const ans = currentSortAnswer(s);
    const wrongBin = (ans + 1) % 3;
    s = dispatchGridSort(s, { type: 'sort', bin: ans }).state;
    expect(s.itemIndex).toBe(1);
    const second = currentSortItem(s)!;
    const secondAns = currentSortAnswer(s);
    const res = dispatchGridSort(s, { type: 'sort', bin: (secondAns + 1) % 3 });
    expect(res.events).toEqual(['wrong']);
    expect(res.state.itemIndex).toBe(1);
    expect(res.state.score).toBe(10);
    expect(res.state.streak).toBe(0);
    expect(res.state.wrong).toBe(1);
    expect(res.state.correct).toBe(1);
    expect(res.state.lastEvent).toBe('sort-wrong');
    expect(res.state.lastPoints).toBe(0);
    expect(res.state.lastCorrect).toBe(false);
    expect(res.state.lastAnswer).toBe(secondAns);
    expect(res.state.lastItem).toEqual(second);
    expect(res.state.bestStreak).toBe(1);
    expect(wrongBin).not.toBe(ans);
    expect(item).toBeDefined();
  });

  it('rejects out-of-range bins and non-integer bins without consuming the item', () => {
    const s = createStateGridSort(SEED);
    expect(dispatchGridSort(s, { type: 'sort', bin: -1 }).events).toEqual([]);
    expect(dispatchGridSort(s, { type: 'sort', bin: 3 }).events).toEqual([]);
    expect(dispatchGridSort(s, { type: 'sort', bin: 1.5 }).events).toEqual([]);
    const res = dispatchGridSort(s, { type: 'sort', bin: 1.5 });
    expect(res.state).toBe(s);
  });

  it('tick accumulates elapsed time and ends the round when the clock runs out', () => {
    let s = createStateGridSort(SEED, { rule: 'color', speed: 'rush' });
    const t1 = dispatchGridSort(s, { type: 'tick', ms: 5000 });
    expect(t1.events).toEqual([]);
    expect(t1.state.elapsedMs).toBe(5000);
    expect(t1.state.remainingMs).toBe(40_000);
    expect(t1.state.status).toBe('playing');
    s = t1.state;
    const t2 = dispatchGridSort(s, { type: 'tick', ms: 39_999 });
    expect(t2.state.remainingMs).toBe(1);
    expect(t2.state.status).toBe('playing');
    const t3 = dispatchGridSort(t2.state, { type: 'tick', ms: 1 });
    expect(t3.events).toEqual(['timeout', 'done']);
    expect(t3.state.status).toBe('done');
    expect(t3.state.endedReason).toBe('time');
    expect(t3.state.remainingMs).toBe(0);
    expect(t3.state.elapsedMs).toBe(45_000);
    expect(t3.state.lastEvent).toBe('timeout');
    expect(t3.state.lastCorrect).toBe(null);
    expect(t3.state.lastBin).toBe(-1);
  });

  it('ignores zero or negative ticks and any action after the round is over', () => {
    const s = createStateGridSort(SEED);
    expect(dispatchGridSort(s, { type: 'tick', ms: 0 }).state).toBe(s);
    expect(dispatchGridSort(s, { type: 'tick', ms: -300 }).state).toBe(s);
    const done: StateGridSort = { ...s, status: 'done', endedReason: 'time', remainingMs: 0 };
    const res = dispatchGridSort(done, { type: 'sort', bin: 0 });
    expect(res.events).toEqual([]);
    expect(res.state).toBe(done);
    expect(dispatchGridSort(done, { type: 'tick', ms: 500 }).state).toBe(done);
  });

  it('reset restores the same queue and clears progress with a reset event', () => {
    let s = createStateGridSort(SEED, { rule: 'dots', speed: 'rush' });
    const first = currentSortItem(s)!;
    s = dispatchGridSort(s, { type: 'tick', ms: 3000 }).state;
    s = dispatchGridSort(s, { type: 'sort', bin: currentSortAnswer(s) }).state;
    s = dispatchGridSort(s, { type: 'sort', bin: (currentSortAnswer(s) + 1) % 3 }).state;
    const reset = dispatchGridSort(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.lastEvent).toBe('reset');
    expect(reset.state.remainingMs).toBe(45_000);
    expect(reset.state.elapsedMs).toBe(0);
    expect(reset.state.score).toBe(0);
    expect(reset.state.streak).toBe(0);
    expect(reset.state.correct).toBe(0);
    expect(reset.state.wrong).toBe(0);
    expect(reset.state.itemIndex).toBe(0);
    expect(reset.state.queue).toEqual(s.queue);
    expect(currentSortItem(reset.state)).toEqual(first);
    expect(reset.state.rule).toBe('dots');
    expect(reset.state.speed).toBe('rush');
  });

  it('keeps distinct queues and signatures per rule and speed', () => {
    const a = createStateGridSort(SEED, { rule: 'color', speed: 'calm' });
    const b = createStateGridSort(SEED, { rule: 'shape', speed: 'calm' });
    const c = createStateGridSort(SEED, { rule: 'color', speed: 'rush' });
    expect(gridSortSignature(a)).toBe('color:calm');
    expect(gridSortSignature(b)).toBe('shape:calm');
    expect(gridSortSignature(c)).toBe('color:rush');
    expect(a.queue).not.toEqual(b.queue);
    expect(a.queue).toEqual(c.queue);
  });
});