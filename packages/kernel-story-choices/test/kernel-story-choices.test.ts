import { describe, expect, it } from 'vitest';
import { validateNarrativeScript } from '@games/narrative';
import {
  createStateStoryChoices,
  dispatchStoryChoices,
  normalizeConfigStoryChoices,
  STORY_CHOICES_SCRIPTS,
  storyChoicesAvailable,
  storyChoicesEnding,
  storyChoicesEndingCount,
  storyChoicesNode,
  storyChoicesScript,
  storyChoicesTraits,
  type ConfigStoryChoices,
  type StateStoryChoices,
} from '../src/index';

function play(config: ConfigStoryChoices, picks: string[]): StateStoryChoices {
  let state = createStateStoryChoices(1, config);
  for (const choiceId of picks) {
    const res = dispatchStoryChoices(state, { type: 'choose', choiceId });
    expect(res.events.length).toBeGreaterThan(0);
    state = res.state;
  }
  return state;
}

describe('kernel-story-choices', () => {
  it('normalizes config and exposes a well-formed script for each story', () => {
    expect(normalizeConfigStoryChoices()).toEqual({ story: 'bookshop', guide: 'on' });
    expect(normalizeConfigStoryChoices({ story: 'lighthouse', guide: 'off' })).toEqual({ story: 'lighthouse', guide: 'off' });
    expect(normalizeConfigStoryChoices({ story: 'x', guide: 'y' })).toEqual({ story: 'bookshop', guide: 'on' });
    for (const id of ['bookshop', 'lighthouse'] as const) {
      const config = normalizeConfigStoryChoices({ story: id });
      expect(storyChoicesScript(config).id).toBe(id);
      expect(storyChoicesEndingCount(config)).toBe(3);
      expect(validateNarrativeScript(STORY_CHOICES_SCRIPTS[id])).toEqual([]);
    }
  });

  it('opens each story at its start node with two selectable choices', () => {
    for (const id of ['bookshop', 'lighthouse'] as const) {
      const config = normalizeConfigStoryChoices({ story: id });
      const state = createStateStoryChoices(7, config);
      expect(state.narrative.nodeId).toBe('start');
      expect(state.narrative.endingId).toBeNull();
      expect(storyChoicesNode(config, state.narrative).lines.length).toBeGreaterThanOrEqual(2);
      expect(storyChoicesAvailable(config, state.narrative).map((c) => c.id)).toEqual(id === 'bookshop' ? ['read', 'shelve'] : ['panel', 'climb']);
    }
  });

  it('applies trait effects and advances the narrative on choose', () => {
    const config = normalizeConfigStoryChoices({ story: 'bookshop' });
    const start = createStateStoryChoices(3, config);
    const res = dispatchStoryChoices(start, { type: 'choose', choiceId: 'read' });
    expect(res.events.map((e) => e.type)).toEqual(['choice', 'enter']);
    expect(res.state.narrative.nodeId).toBe('read');
    expect(storyChoicesTraits(res.state.narrative)).toEqual({ insight: 1, warmth: 0, courage: 0 });
    expect(res.state.narrative.trail).toEqual(['read']);
    const waitRes = dispatchStoryChoices(start, { type: 'choose', choiceId: 'shelve' });
    expect(waitRes.state.narrative.nodeId).toBe('wait');
    expect(storyChoicesTraits(waitRes.state.narrative)).toEqual({ insight: 0, warmth: 1, courage: 0 });
  });

  it('locks a choice until its flag requirement is met (lighthouse beacon needs insight)', () => {
    const config = normalizeConfigStoryChoices({ story: 'lighthouse' });
    const noInsight = play(config, ['climb', 'gear', 'fix']);
    expect(storyChoicesAvailable(config, noInsight.narrative).map((c) => c.id)).toEqual(['voice', 'wait']);
    const blocked = dispatchStoryChoices(noInsight, { type: 'choose', choiceId: 'beacon' });
    expect(blocked.state).toBe(noInsight);
    expect(blocked.events).toEqual([]);
    const withInsight = play(config, ['panel', 'battery', 'fix']);
    expect(storyChoicesAvailable(config, withInsight.narrative).map((c) => c.id)).toEqual(['beacon', 'voice', 'wait']);
  });

  it('reaches each bookshop ending with the right ending metadata and rank', () => {
    const config = normalizeConfigStoryChoices({ story: 'bookshop' });
    const letter = play(config, ['read', 'check', 'greet', 'go', 'give']);
    const ending = storyChoicesEnding(config, letter.narrative);
    expect(letter.narrative.endingId).toBe('letter');
    expect(ending).toMatchObject({ title: '寄到灯塔的信', rank: 'S' });
    expect(storyChoicesAvailable(config, letter.narrative)).toEqual([]);
    expect(storyChoicesTraits(letter.narrative)).toEqual({ insight: 2, warmth: 1, courage: 2 });

    const lamp = play(config, ['shelve', 'show', 'stay', 'door']);
    expect(lamp.narrative.endingId).toBe('lamp');
    expect(storyChoicesEnding(config, lamp.narrative)?.rank).toBe('A');

    const mail = play(config, ['read', 'call', 'ask', 'stay', 'envelope']);
    expect(mail.narrative.endingId).toBe('mail');
    expect(storyChoicesEnding(config, mail.narrative)?.rank).toBe('B');
  });

  it('reaches the S rank lighthouse ending only through the insight route', () => {
    const config = normalizeConfigStoryChoices({ story: 'lighthouse' });
    const s = play(config, ['panel', 'battery', 'fix', 'beacon']);
    expect(s.narrative.endingId).toBe('beacon');
    expect(storyChoicesEnding(config, s.narrative)).toMatchObject({ title: '雾中灯亮', rank: 'S' });
    const a = play(config, ['climb', 'radio', 'answer', 'voice']);
    expect(a.narrative.endingId).toBe('radio');
    expect(storyChoicesEnding(config, a.narrative)?.rank).toBe('A');
    const b = play(config, ['climb', 'gear', 'answer', 'wait']);
    expect(b.narrative.endingId).toBe('dawn');
    expect(storyChoicesEnding(config, b.narrative)?.rank).toBe('B');
  });

  it('ignores invalid picks after an ending and is deterministic for the same trail', () => {
    const config = normalizeConfigStoryChoices({ story: 'bookshop' });
    const ended = play(config, ['read', 'check', 'greet', 'go', 'give']);
    expect(dispatchStoryChoices(ended, { type: 'choose', choiceId: 'give' }).state).toBe(ended);
    expect(dispatchStoryChoices(ended, { type: 'choose', choiceId: 'nope' }).state).toBe(ended);
    const a = play(config, ['read', 'call', 'ask', 'go', 'tea']);
    const b = play(config, ['read', 'call', 'ask', 'go', 'tea']);
    expect(a).toEqual(b);
    expect(dispatchStoryChoices(createStateStoryChoices(1, config), { type: 'choose', choiceId: 'missing' }).events).toEqual([]);
  });
});