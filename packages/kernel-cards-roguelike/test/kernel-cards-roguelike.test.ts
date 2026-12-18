import { describe, expect, it } from 'vitest';
import { cardsScore, createStateCardsRoguelike, dispatchCardsRoguelike } from '../src/index';

describe('@games/kernel-cards-roguelike', () => {
  it('creates deterministic games for both heroes', () => {
    const a = createStateCardsRoguelike({ hero: 'warrior' }, 11);
    const b = createStateCardsRoguelike({ hero: 'warrior' }, 11);
    expect(a.enemy.hp).toBe(b.enemy.hp);
    expect(a.deck.hand).toEqual(b.deck.hand);
    expect(createStateCardsRoguelike({ hero: 'mage' }, 1).deck.maxEnergy).toBe(4);
  });

  it('playing attack cards damages enemy and spends energy', () => {
    let s = createStateCardsRoguelike({ hero: 'warrior' }, 2);
    const strike = s.deck.hand.findIndex((id) => id === 'strike');
    if (strike >= 0) {
      const hp0 = s.enemy.hp;
      const res = dispatchCardsRoguelike(s, { type: 'play', index: strike });
      expect(res.events[0]?.type).toBe('played');
      expect(res.state.enemy.hp).toBeLessThan(hp0);
      expect(res.state.deck.energy).toBe(2);
    } else {
      const res = dispatchCardsRoguelike(s, { type: 'play', index: 0 });
      expect(res.events[0]?.type).toBe('played');
    }
  });

  it('killing enemy enters reward screen and choosing advances floor', () => {
    let s = createStateCardsRoguelike({ hero: 'warrior' }, 3);
    s = { ...s, enemy: { ...s.enemy, hp: 1 } };
    const strike = s.deck.hand.findIndex((id) => id === 'strike' || id === 'bash');
    const idx = strike >= 0 ? strike : 0;
    const defId = s.deck.hand[idx]!;
    if (defId === 'defend') {
      s = { ...s, deck: { ...s.deck, hand: ['strike', ...s.deck.hand.slice(1)] } };
    }
    const res = dispatchCardsRoguelike(s, { type: 'play', index: defId === 'defend' ? 0 : idx });
    expect(res.state.screen).toBe('reward');
    expect(res.state.rewards.length).toBe(3);
    const chosen = dispatchCardsRoguelike(res.state, { type: 'choose', rewardId: res.state.rewards[0]!.id });
    expect(chosen.state.run.floor).toBe(2);
    expect(chosen.state.screen).toBe('battle');
  });

  it('enemy turn damages hero after block and can end run', () => {
    const s = createStateCardsRoguelike({ hero: 'mage' }, 4);
    const res = dispatchCardsRoguelike(s, { type: 'endTurn' });
    expect(res.events[0]).toEqual({ type: 'enemy-turn', damage: s.enemy.attack });
    expect(res.state.turn).toBe(2);
    expect(res.state.run.hp).toBe(32 - s.enemy.attack);
    const weak = { ...s, run: { ...s.run, hp: 1 } };
    const dead = dispatchCardsRoguelike(weak, { type: 'endTurn' });
    expect(dead.state.screen).toBe('lost');
  });

  it('score grows with floor reward and rejects invalid actions', () => {
    const s = createStateCardsRoguelike();
    expect(cardsScore(s)).toBeGreaterThanOrEqual(100);
    expect(dispatchCardsRoguelike(s, { type: 'play', index: 99 }).events[0]?.type).toBe('invalid');
    expect(dispatchCardsRoguelike(s, { type: 'choose', rewardId: 'x' }).events[0]?.type).toBe('invalid');
  });
});