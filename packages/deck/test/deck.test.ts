import { describe, expect, it } from 'vitest';
import { STARTER_DECK, createDeckState, drawCards, endTurn, playCard } from '../src/index';

const ids = STARTER_DECK.map((c) => c.id);

describe('@games/deck', () => {
  it('shuffles deterministically and draws opening hand', () => {
    const a = createDeckState(ids, 7);
    const b = createDeckState(ids, 7);
    expect(a).toEqual(b);
    expect(a.hand.length).toBe(5);
    expect(a.draw.length).toBe(5);
    expect(a.energy).toBe(3);
  });

  it('playing a card spends energy and deals damage', () => {
    let s = createDeckState(['strike', 'defend', 'bash', 'strike', 'strike'], 1);
    const idx = s.hand.indexOf('strike');
    const res = playCard(s, idx);
    expect(res.ok).toBe(true);
    expect(res.damage).toBe(6);
    expect(res.state.energy).toBe(2);
    expect(res.state.damageDealt).toBe(6);
    expect(res.state.played).toBe(1);
    s = res.state;
    expect(s.hand.length).toBe(4);
  });

  it('rejects invalid index and insufficient energy', () => {
    const base = createDeckState(['bash', 'bash', 'strike', 'defend', 'defend'], 2);
    const s = { ...base, hand: ['bash', 'bash', 'strike', 'defend', 'defend'], energy: 2 };
    expect(playCard(s, 99).error).toBe('invalid-index');
    const b = playCard(s, 0);
    expect(b.ok).toBe(true);
    expect(playCard(b.state, 0).error).toBe('not-enough-energy');
  });

  it('reshuffles discard when draw pile is empty', () => {
    let s = createDeckState(['strike', 'defend'], 3, { handSize: 2 });
    expect(s.draw.length).toBe(0);
    s = { ...s, discard: ['strike', 'defend'], hand: [] };
    const out = drawCards(s, 2);
    expect(out.drawn.length).toBe(2);
    expect(out.state.hand.length).toBe(2);
  });

  it('endTurn discards hand, clears block and restores energy', () => {
    let s = createDeckState(ids, 4);
    const res = playCard(s, 0);
    const played = res.state;
    const after = endTurn(played);
    expect(after.state.block).toBe(0);
    expect(after.state.energy).toBe(3);
    expect(after.state.hand.length).toBe(5);
    expect(after.drawn.length).toBe(5);
  });

  it('power cards exhaust', () => {
    const s = createDeckState(['fury', 'strike', 'strike', 'strike', 'strike'], 5);
    const res = playCard(s, s.hand.indexOf('fury'));
    expect(res.ok).toBe(true);
    expect(res.state.exhaust).toContain('fury');
    expect(res.state.block).toBe(2);
  });
});