import { describe, expect, it } from 'vitest';
import { validateNarrativeScript } from '@games/narrative';
import {
  createStateStoryChat,
  dispatchStoryChat,
  normalizeConfigStoryChat,
  STORY_CHAT_CASES,
  storyChatCase,
  storyChatClues,
  storyChatClueTotal,
  storyChatEnding,
  storyChatNode,
  storyChatReplies,
  storyChatSolved,
  storyChatTurns,
  type ConfigStoryChat,
  type StateStoryChat,
} from '../src/index';

function play(config: ConfigStoryChat, picks: string[]): StateStoryChat {
  let state = createStateStoryChat(11, config);
  for (const choiceId of picks) {
    const res = dispatchStoryChat(state, { type: 'reply', choiceId });
    expect(res.events.length).toBeGreaterThan(0);
    state = res.state;
  }
  return state;
}

describe('kernel-story-chat', () => {
  it('normalizes config and ships two valid cases with three clues each', () => {
    expect(normalizeConfigStoryChat()).toEqual({ case: 'lostfound', hints: 'on' });
    expect(normalizeConfigStoryChat({ case: 'radio', hints: 'off' })).toEqual({ case: 'radio', hints: 'off' });
    expect(normalizeConfigStoryChat({ case: 'x', hints: 'y' })).toEqual({ case: 'lostfound', hints: 'on' });
    for (const id of ['lostfound', 'radio'] as const) {
      const def = STORY_CHAT_CASES[id];
      expect(validateNarrativeScript(def.script)).toEqual([]);
      expect(def.clues.length).toBe(3);
      expect(storyChatClueTotal(normalizeConfigStoryChat({ case: id }))).toBe(3);
    }
  });

  it('opens with the contact introduction and a single opener reply', () => {
    const config = normalizeConfigStoryChat();
    const state = createStateStoryChat(1, config);
    const node = storyChatNode(config, state.narrative);
    expect(node.id).toBe('start');
    expect(node.lines.length).toBe(3);
    expect(node.lines.every((l) => l.speaker === '林夏')).toBe(true);
    expect(storyChatReplies(config, state.narrative).map((c) => c.id)).toEqual(['open']);
    const opened = dispatchStoryChat(state, { type: 'reply', choiceId: 'open' }).state;
    expect(opened.narrative.nodeId).toBe('hub');
    expect(storyChatReplies(config, opened.narrative).map((c) => c.id)).toEqual(['ask_log', 'ask_receipt', 'ask_cam', 'ready']);
  });

  it('asking a question unlocks its clue, is idempotent and returns to the hub', () => {
    const config = normalizeConfigStoryChat();
    let s = play(config, ['open', 'ask_log']);
    expect(s.narrative.nodeId).toBe('log');
    expect(storyChatClues(config, s.narrative).map((c) => c.label)).toEqual(['值班记录']);
    s = play(config, ['open', 'ask_log', 'log_back']);
    expect(s.narrative.nodeId).toBe('hub');
    expect(storyChatClues(config, s.narrative)).toHaveLength(1);
    s = play(config, ['open', 'ask_log', 'log_back', 'ask_log', 'log_back']);
    expect(storyChatClues(config, s.narrative)).toHaveLength(1);
    s = play(config, ['open', 'ask_receipt', 'receipt_back', 'ask_cam']);
    expect(storyChatClues(config, s.narrative).map((c) => c.label)).toEqual(['购物小票', '站台监控']);
    expect(storyChatTurns(s.narrative)).toBe(4);
  });

  it('locks the correct claimant until the required clue flags exist', () => {
    const config = normalizeConfigStoryChat();
    const early = play(config, ['open', 'ready']);
    expect(early.narrative.nodeId).toBe('accuse');
    expect(storyChatReplies(config, early.narrative).map((c) => c.id)).toEqual(['claim_blue', 'claim_courier', 'hold']);
    const blocked = dispatchStoryChat(early, { type: 'reply', choiceId: 'claim_scarf' });
    expect(blocked.state).toBe(early);
    expect(blocked.events).toEqual([]);

    const withRecord = play(config, ['open', 'ask_log', 'log_back', 'ready']);
    expect(storyChatReplies(config, withRecord.narrative).map((c) => c.id)).toEqual(['claim_blue', 'claim_courier', 'hold']);
    const withEvidence = play(config, ['open', 'ask_log', 'log_back', 'ask_cam', 'cam_back', 'ready']);
    expect(storyChatReplies(config, withEvidence.narrative).map((c) => c.id)).toEqual(['claim_blue', 'claim_scarf', 'claim_courier', 'hold']);
  });

  it('solves the lostfound case with the evidence route and reports rank S', () => {
    const config = normalizeConfigStoryChat();
    const end = play(config, ['open', 'ask_log', 'log_back', 'ask_cam', 'cam_back', 'ready', 'claim_scarf']);
    expect(end.narrative.endingId).toBe('solved');
    expect(storyChatSolved(config, end.narrative)).toBe(true);
    expect(storyChatEnding(config, end.narrative)).toMatchObject({ title: '物归原主', rank: 'S' });
    expect(storyChatReplies(config, end.narrative)).toEqual([]);
    expect(storyChatCase(config).contact).toBe('林夏');
  });

  it('reaches the careful and wrong endings, and the radio case has its own evidence gate', () => {
    const config = normalizeConfigStoryChat();
    const careful = play(config, ['open', 'ready', 'hold']);
    expect(careful.narrative.endingId).toBe('careful');
    expect(storyChatSolved(config, careful.narrative)).toBe(false);
    expect(storyChatEnding(config, careful.narrative)?.rank).toBe('A');
    const wrong = play(config, ['open', 'ready', 'claim_blue']);
    expect(wrong.narrative.endingId).toBe('wrong');
    expect(storyChatEnding(config, wrong.narrative)?.rank).toBe('B');

    const radio = normalizeConfigStoryChat({ case: 'radio', hints: 'off' });
    const early = play(radio, ['open', 'ready']);
    expect(storyChatReplies(radio, early.narrative).map((c) => c.id)).toEqual(['guess_florist', 'guess_driver', 'guess_wait']);
    const solved = play(radio, ['open', 'ask_post', 'post_back', 'ask_voice', 'voice_back', 'ready', 'guess_keeper']);
    expect(solved.narrative.endingId).toBe('solved');
    expect(storyChatSolved(radio, solved.narrative)).toBe(true);
    expect(storyChatEnding(radio, solved.narrative)).toMatchObject({ title: '电波里的回信', rank: 'S' });
    expect(storyChatClues(radio, solved.narrative).map((c) => c.label)).toEqual(['邮戳', '留言背景音']);
  });

  it('ignores replies after an ending, unknown picks, and stays deterministic', () => {
    const config = normalizeConfigStoryChat();
    const ended = play(config, ['open', 'ready', 'claim_blue']);
    expect(dispatchStoryChat(ended, { type: 'reply', choiceId: 'claim_blue' }).state).toBe(ended);
    expect(dispatchStoryChat(ended, { type: 'reply', choiceId: 'nope' }).state).toBe(ended);
    const a = play(config, ['open', 'ask_receipt', 'receipt_back', 'ready', 'claim_blue']);
    const b = play(config, ['open', 'ask_receipt', 'receipt_back', 'ready', 'claim_blue']);
    expect(a).toEqual(b);
  });
});