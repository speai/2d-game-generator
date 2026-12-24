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

  it('0.33 card effects: heal, draw and energy refund resolve inside playCard', () => {
    const catalog = [
      { id: 'potion', name: '药水', cost: 1, type: 'skill' as const, value: 0, heal: 6, draw: 2, energyGain: 1, desc: '回复 6，抽 2，回 1 能量' },
      ...STARTER_DECK,
    ];
    let s = createDeckState(['potion', 'strike', 'defend', 'strike', 'defend'], 9);
    s = { ...s, draw: ['strike', 'bash'], hand: ['potion', 'defend'], energy: 2 };
    const res = playCard(s, 0, catalog);
    expect(res.ok).toBe(true);
    expect(res.heal).toBe(6);
    expect(res.energyGain).toBe(1);
    expect(res.state.energy).toBe(2); // 2 - 1 + 1
    expect(res.drawn).toEqual(['strike', 'bash']);
    expect(res.state.hand).toEqual(['defend', 'strike', 'bash']);
    // Rejected plays carry neutral utility fields.
    const bad = playCard(s, 99, catalog);
    expect(bad).toMatchObject({ ok: false, error: 'invalid-index', heal: 0, drawn: [], energyGain: 0 });
  });

  it('0.33 card draw reshuffles discard when the draw pile is empty', () => {
    const catalog = [{ id: 'insight', name: '灵光', cost: 0, type: 'skill' as const, value: 0, draw: 2, desc: '抽 2' }];
    const base = createDeckState(['strike', 'strike', 'strike', 'strike', 'strike'], 11, { handSize: 1 });
    const s = { ...base, draw: [], hand: ['insight'], discard: ['strike', 'strike', 'strike'] };
    const res = playCard(s, 0, catalog);
    expect(res.ok).toBe(true);
    expect(res.drawn.length).toBe(2);
    expect(res.state.hand.length).toBe(2);
    expect(res.state.discard.length).toBe(0); // 4 cards shuffled back into the draw pile, 2 drawn, 2 remain
    expect(res.state.draw.length).toBe(2);
  });
});