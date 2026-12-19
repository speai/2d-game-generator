import { describe, expect, it } from 'vitest';
import {
  createNarrativeState,
  narrativeApplyEffects,
  narrativeAvailableChoices,
  narrativeChoose,
  narrativeConditionMet,
  narrativeCurrentNode,
  narrativeEnding,
  validateNarrativeScript,
  type NarrativeScript,
} from '../src/index';

const SCRIPT: NarrativeScript = {
  id: 'mini',
  title: '测试故事',
  start: 'a',
  nodes: {
    a: {
      id: 'a',
      chapter: '第一章',
      lines: [{ text: '雨夜，你站在门口。' }],
      choices: [
        { id: 'read', label: '读完那封信', next: 'b', hint: '洞察 +1', effects: [{ flag: 'insight', delta: 1 }] },
        { id: 'wait', label: '等雨停', next: 'c' },
      ],
    },
    b: {
      id: 'b',
      lines: [{ text: '信里提到一座灯塔。' }],
      choices: [
        { id: 'go', label: '去灯塔', next: 'end_good', effects: [{ flag: 'courage', delta: 1 }] },
        { id: 'locked', label: '需要两点洞察', next: 'end_bad', requires: [{ flag: 'insight', atLeast: 2 }] },
        { id: 'back', label: '先回去', next: 'a' },
      ],
    },
    c: { id: 'c', lines: [{ text: '雨停了。' }], ending: 'end_bad' },
    end_good: { id: 'end_good', lines: [{ text: '灯亮了。' }], ending: 'end_good' },
    end_bad: { id: 'end_bad', lines: [{ text: '夜还很长。' }], ending: 'end_bad' },
  },
  endings: {
    end_good: { id: 'end_good', title: '好结局', rank: 'S', summary: '你把信送到了。' },
    end_bad: { id: 'end_bad', title: '普通结局', rank: 'B', summary: '故事停在原地。' },
  },
};

describe('@games/narrative', () => {
  it('validates a script and reports dangling targets, unknown endings and dead ends', () => {
    expect(validateNarrativeScript(SCRIPT)).toEqual([]);
    const broken: NarrativeScript = {
      ...SCRIPT,
      start: 'missing',
      nodes: {
        a: { id: 'a', lines: [{ text: 'x' }], choices: [{ id: 'go', label: 'go', next: 'nowhere' }, { id: 'go', label: 'dup', next: 'a' }] },
        dead: { id: 'dead', lines: [{ text: 'dead' }] },
        bad: { id: 'wrong-id', lines: [{ text: 'bad' }], ending: 'ghost' },
      },
    };
    const errors = validateNarrativeScript(broken);
    expect(errors.some((e) => e.includes('start node missing'))).toBe(true);
    expect(errors.some((e) => e.includes('targets missing node nowhere'))).toBe(true);
    expect(errors.some((e) => e.includes('duplicate choice id go'))).toBe(true);
    expect(errors.some((e) => e.includes('dead-end node dead'))).toBe(true);
    expect(errors.some((e) => e.includes('unknown ending ghost'))).toBe(true);
    expect(errors.some((e) => e.includes('key/id mismatch'))).toBe(true);
  });

  it('creates a fresh state at the start node with an empty flags bag', () => {
    const s = createNarrativeState(SCRIPT);
    expect(s).toEqual({
      scriptId: 'mini',
      nodeId: 'a',
      endingId: null,
      flags: {},
      visited: ['a'],
      trail: [],
      moves: 0,
    });
    expect(narrativeCurrentNode(SCRIPT, s).chapter).toBe('第一章');
    expect(narrativeEnding(SCRIPT, s)).toBeNull();
  });

  it('evaluates flag conditions with default, atLeast and equals semantics', () => {
    expect(narrativeConditionMet({ flags: {} }, { flag: 'k' })).toBe(false);
    expect(narrativeConditionMet({ flags: { k: 1 } }, { flag: 'k' })).toBe(true);
    expect(narrativeConditionMet({ flags: { k: 1 } }, { flag: 'k', atLeast: 2 })).toBe(false);
    expect(narrativeConditionMet({ flags: { k: 2 } }, { flag: 'k', atLeast: 2 })).toBe(true);
    expect(narrativeConditionMet({ flags: { k: 1 } }, { flag: 'k', equals: 1 })).toBe(true);
    expect(narrativeConditionMet({ flags: { k: 2 } }, { flag: 'k', equals: 1 })).toBe(false);
    expect(narrativeConditionMet({ flags: { k: 0 } }, { flag: 'k', equals: 0 })).toBe(true);
  });

  it('applies additive and absolute effects without mutating the previous state', () => {
    const s = createNarrativeState(SCRIPT);
    const a = narrativeApplyEffects(s, [{ flag: 'insight', delta: 2 }, { flag: 'mood', set: 3 }]);
    expect(a.flags).toEqual({ insight: 2, mood: 3 });
    const b = narrativeApplyEffects(a, [{ flag: 'insight', delta: 1 }, { flag: 'mood', set: 0, delta: 9 }]);
    expect(b.flags).toEqual({ insight: 3, mood: 0 });
    expect(s.flags).toEqual({});
  });

  it('filters locked choices and ignores locked or unknown picks', () => {
    let s = createNarrativeState(SCRIPT);
    s = narrativeChoose(SCRIPT, s, 'read').state;
    expect(s.flags).toEqual({ insight: 1 });
    const ids = narrativeAvailableChoices(SCRIPT, s).map((c) => c.id);
    expect(ids).toEqual(['go', 'back']);
    const locked = narrativeChoose(SCRIPT, s, 'locked');
    expect(locked.state).toBe(s);
    expect(locked.events).toEqual([]);
    const unknown = narrativeChoose(SCRIPT, s, 'nope');
    expect(unknown.state).toBe(s);
    expect(unknown.events).toEqual([]);
  });

  it('advances the cursor, records visits and trail, and emits enter/ending events', () => {
    let s = createNarrativeState(SCRIPT);
    const first = narrativeChoose(SCRIPT, s, 'read');
    expect(first.events.map((e) => e.type)).toEqual(['choice', 'enter']);
    s = first.state;
    expect(s.nodeId).toBe('b');
    expect(s.visited).toEqual(['a', 'b']);
    expect(s.trail).toEqual(['read']);
    const second = narrativeChoose(SCRIPT, s, 'go');
    expect(second.events).toEqual([
      { type: 'choice', choiceId: 'go' },
      { type: 'enter', nodeId: 'end_good' },
      { type: 'ending', endingId: 'end_good' },
    ]);
    s = second.state;
    expect(s.endingId).toBe('end_good');
    expect(s.flags).toEqual({ insight: 1, courage: 1 });
    expect(s.moves).toBe(2);
    expect(narrativeEnding(SCRIPT, s)?.title).toBe('好结局');
    expect(narrativeAvailableChoices(SCRIPT, s)).toEqual([]);
    expect(narrativeChoose(SCRIPT, s, 'go').state).toBe(s);
  });

  it('is deterministic: the same choice trail produces an identical state', () => {
    const run = () => {
      let s = createNarrativeState(SCRIPT);
      s = narrativeChoose(SCRIPT, s, 'read').state;
      s = narrativeChoose(SCRIPT, s, 'back').state;
      s = narrativeChoose(SCRIPT, s, 'wait').state;
      return s;
    };
    const a = run();
    const b = run();
    expect(a).toEqual(b);
    expect(a.endingId).toBe('end_bad');
    expect(a.visited).toEqual(['a', 'b', 'a', 'c']);
    expect(a.trail).toEqual(['read', 'back', 'wait']);
    expect(a.moves).toBe(3);
  });

  it('rejects choices from a different script id', () => {
    const s = createNarrativeState(SCRIPT);
    const other = { ...SCRIPT, id: 'other' };
    expect(narrativeChoose(other, s, 'read').events).toEqual([]);
  });
});