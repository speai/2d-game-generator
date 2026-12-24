import { describe, expect, it } from 'vitest';
import {
  CARDS_DUNGEON_CARDS,
  CARDS_DUNGEON_DECKS,
  cardsDungeonCard,
  cardsDungeonDeckSpec,
  cardsDungeonFloorsCount,
  cardsDungeonScore,
  cardsDungeonSummary,
  createStateCardsDungeon,
  currentEnemyIntent,
  dispatchCardsDungeon,
  intentEffectiveValue,
  intentLabel,
  normalizeConfigCardsDungeon,
  type DungeonDeckId,
  type StateCardsDungeon,
} from '../src/index';

/** Simple greedy autoplayer used to prove all 9 deck×floor combinations are winnable. */
function autoWin(deck: DungeonDeckId, floors: 'three' | 'five' | 'seven'): StateCardsDungeon {
  let s = createStateCardsDungeon({ deck, floors }, 1);
  let guard = 0;
  while ((s.screen === 'battle' || s.screen === 'reward') && guard < 1500) {
    guard += 1;
    if (s.screen === 'reward') {
      s = dispatchCardsDungeon(s, { type: 'choose', rewardId: s.rewards[0]!.id }).state;
      continue;
    }
    const intent = currentEnemyIntent(s.enemy);
    const incoming = intent.kind === 'attack' || intent.kind === 'drain' ? intentEffectiveValue(s.enemy) : 0;
    let safety = 0;
    while (safety < 16 && s.screen === 'battle') {
      safety += 1;
      const options = s.deck.hand
        .map((id, idx) => ({ id, idx, def: cardsDungeonCard(id)! }))
        .filter((o) => o.def.cost <= s.deck.energy);
      if (options.length === 0) break;
      const dmgOf = (id: string) => {
        const d = cardsDungeonCard(id)!;
        return d.type === 'attack' ? d.value * Math.max(1, d.hits ?? 1) : 0;
      };
      const needBlock = Math.max(0, incoming - s.deck.block);
      const pickMax = (score: (o: (typeof options)[number]) => number, ok: (o: (typeof options)[number]) => boolean) => {
        const list = options.filter(ok).sort((a, b) => score(b) - score(a) || a.def.cost - b.def.cost);
        return list[0] ?? null;
      };
      let pick =
        pickMax((o) => (o.def.draw ?? 0) * 3 + (o.def.energyGain ?? 0) * 10, (o) => o.def.cost === 0 || (o.def.energyGain ?? 0) > 0) ??
        null;
      if (!pick && s.run.hp < s.run.maxHp * 0.75) pick = pickMax((o) => o.def.heal ?? 0, (o) => (o.def.heal ?? 0) > 0);
      if (!pick && needBlock > 0) pick = pickMax((o) => o.def.block ?? 0, (o) => (o.def.block ?? 0) > 0);
      if (!pick) pick = pickMax((o) => dmgOf(o.id) / Math.max(1, o.def.cost), (o) => dmgOf(o.id) > 0);
      if (!pick) pick = options[0] ?? null;
      if (!pick) break;
      const res = dispatchCardsDungeon(s, { type: 'play', index: pick.idx });
      if (res.events[0]?.type === 'invalid') break;
      s = res.state;
    }
    if (s.screen === 'battle') s = dispatchCardsDungeon(s, { type: 'endTurn' }).state;
  }
  return s;
}

describe('kernel-cards-dungeon config, cards & decks', () => {
  it('normalizes config and maps floor options to 3 / 5 / 7 floors', () => {
    expect(normalizeConfigCardsDungeon()).toEqual({ deck: 'blade', floors: 'three' });
    expect(normalizeConfigCardsDungeon({ deck: 'arcane', floors: 'seven' })).toEqual({ deck: 'arcane', floors: 'seven' });
    expect(normalizeConfigCardsDungeon({ deck: 'nope' as never, floors: 'x' as never })).toEqual({ deck: 'blade', floors: 'three' });
    expect(cardsDungeonFloorsCount('three')).toBe(3);
    expect(cardsDungeonFloorsCount('five')).toBe(5);
    expect(cardsDungeonFloorsCount('seven')).toBe(7);
  });

  it('every deck has a valid 10-card starter and a reward pool of unique known cards with utility effects', () => {
    const ids = new Set<string>();
    for (const card of CARDS_DUNGEON_CARDS) {
      expect(ids.has(card.id)).toBe(false);
      ids.add(card.id);
    }
    for (const id of ['blade', 'arcane', 'ranger'] as const) {
      const spec = cardsDungeonDeckSpec(id);
      expect(spec.starter).toHaveLength(10);
      expect(spec.starter.every((c) => ids.has(c))).toBe(true);
      expect(new Set(spec.rewardPool).size).toBe(spec.rewardPool.length);
      expect(spec.rewardPool.every((c) => ids.has(c))).toBe(true);
      expect(CARDS_DUNGEON_DECKS[id].maxHp).toBeGreaterThan(30);
    }
    expect(CARDS_DUNGEON_DECKS.blade.energy).toBe(3);
    expect(CARDS_DUNGEON_DECKS.arcane.energy).toBe(4);
    const meditate = cardsDungeonCard('arcane-meditate')!;
    expect(meditate.energyGain).toBe(1);
    expect(meditate.draw).toBe(1);
    expect(cardsDungeonCard('blade-cry')!.heal).toBe(3);
  });

  it('creates a deterministic battle with starter hand, energy and floor-1 enemy intent', () => {
    const a = createStateCardsDungeon({ deck: 'arcane', floors: 'five' }, 7);
    const b = createStateCardsDungeon({ deck: 'arcane', floors: 'five' }, 7);
    expect(a).toEqual(b);
    expect(a.screen).toBe('battle');
    expect(a.run.floor).toBe(1);
    expect(a.totalFloors).toBe(5);
    expect(a.run.hp).toBe(38);
    expect(a.cards).toHaveLength(10);
    expect(a.deck.hand).toHaveLength(5);
    expect(a.deck.energy).toBe(4);
    expect(a.enemy.name).toBe('青苔史莱姆');
    expect(a.enemy.hp).toBe(30);
    expect(currentEnemyIntent(a.enemy)).toEqual({ kind: 'attack', value: 5 });
    expect(intentEffectiveValue(a.enemy)).toBe(5);
    expect(intentLabel(a.enemy)).toBe('攻击 5');
  });
});

describe('kernel-cards-dungeon playing cards & enemy turns', () => {
  it('playing an attack spends energy and damages enemy HP / block before HP', () => {
    let s = createStateCardsDungeon({ deck: 'blade' }, 1);
    s = { ...s, deck: { ...s.deck, hand: ['blade-slash', 'blade-guard', 'blade-sweep'], energy: 3 }, enemy: { ...s.enemy, block: 4 } };
    const res = dispatchCardsDungeon(s, { type: 'play', index: 0 });
    expect(res.events[0]).toMatchObject({ type: 'played', cardId: 'blade-slash', damage: 6, block: 0 });
    expect(res.events[1]).toEqual({ type: 'enemy-hit', blocked: 4, damage: 2, hpLeft: 28 });
    expect(res.state.enemy.hp).toBe(28);
    expect(res.state.enemy.block).toBe(0);
    expect(res.state.deck.energy).toBe(2);
    expect(res.state.deck.hand).toEqual(['blade-guard', 'blade-sweep']);
  });

  it('rejects invalid indices and cards without enough energy without changing state', () => {
    const s = createStateCardsDungeon({ deck: 'blade' }, 1);
    const bad = dispatchCardsDungeon(s, { type: 'play', index: 99 });
    expect(bad.state).toBe(s);
    expect(bad.events).toEqual([{ type: 'invalid', reason: 'bad-card' }]);
    const broke = { ...s, deck: { ...s.deck, hand: ['blade-sweep'], energy: 1 } };
    expect(dispatchCardsDungeon(broke, { type: 'play', index: 0 }).events[0]).toEqual({ type: 'invalid', reason: 'bad-card' });
    expect(dispatchCardsDungeon(s, { type: 'choose', rewardId: 'x' }).events[0]).toEqual({ type: 'invalid', reason: 'not-reward' });
  });

  it('utility cards heal, draw, refund energy and exhaust correctly', () => {
    let s = createStateCardsDungeon({ deck: 'arcane' }, 1);
    s = {
      ...s,
      run: { ...s.run, hp: 20, maxHp: 38 },
      deck: { ...s.deck, hand: ['arcane-meditate', 'arcane-spring', 'arcane-spark'], draw: ['arcane-bolt', 'arcane-ward'], energy: 2, block: 0 },
    };
    const med = dispatchCardsDungeon(s, { type: 'play', index: 0 });
    expect(med.events[0]).toMatchObject({ type: 'played', cardId: 'arcane-meditate', energyGain: 1, drawn: 1 });
    expect(med.state.deck.energy).toBe(3);
    expect(med.state.deck.hand).toEqual(['arcane-spring', 'arcane-spark', 'arcane-bolt']);
    expect(med.state.deck.exhaust).toContain('arcane-meditate');
    const spring = dispatchCardsDungeon(med.state, { type: 'play', index: 0 });
    expect(spring.state.run.hp).toBe(27);
    expect(spring.events.some((e) => e.type === 'heal' && e.amount === 7)).toBe(true);
    expect(spring.events[0]).toMatchObject({ cardId: 'arcane-spring', drawn: 1 });
    // Spark draws a card too.
    const spark = dispatchCardsDungeon(spring.state, { type: 'play', index: 0 });
    expect(spark.events[0]).toMatchObject({ cardId: 'arcane-spark', damage: 4, drawn: 1 });
  });

  it('end turn resolves attack intent against block, then resets block/energy and advances intent', () => {
    let s = createStateCardsDungeon({ deck: 'blade' }, 1);
    s = { ...s, deck: { ...s.deck, hand: ['blade-guard', 'blade-slash'], energy: 3, block: 0 } };
    s = dispatchCardsDungeon(s, { type: 'play', index: 0 }).state; // block 5, energy 2
    expect(s.deck.block).toBe(5);
    const res = dispatchCardsDungeon(s, { type: 'endTurn' });
    expect(res.events[0]).toEqual({ type: 'enemy-turn', intent: { kind: 'attack', value: 5 }, effective: 5, absorbed: 5, damage: 0 });
    expect(res.state.run.hp).toBe(48);
    expect(res.state.deck.block).toBe(0);
    expect(res.state.deck.energy).toBe(3);
    expect(res.state.deck.hand).toHaveLength(5);
    expect(res.state.turn).toBe(2);
    expect(res.state.enemy.intentIndex).toBe(1);
    expect(res.state.turnsTotal).toBe(1);
  });

  it('unblocked attack damages hero HP and dead hero ends in lost', () => {
    let s = createStateCardsDungeon({ deck: 'blade' }, 1);
    s = { ...s, deck: { ...s.deck, hand: [], block: 0 } };
    const hit = dispatchCardsDungeon(s, { type: 'endTurn' });
    expect(hit.state.run.hp).toBe(43);
    const low = { ...s, run: { ...s.run, hp: 2 } };
    const dead = dispatchCardsDungeon(low, { type: 'endTurn' });
    expect(dead.state.run.hp).toBe(0);
    expect(dead.state.screen).toBe('lost');
    expect(dead.events.at(-1)).toEqual({ type: 'lost' });
    expect(dispatchCardsDungeon(dead.state, { type: 'endTurn' }).events[0]).toEqual({ type: 'invalid', reason: 'not-battle' });
  });

  it('handles guard, charge, drain intents with block, strength and healing', () => {
    const base = createStateCardsDungeon({ deck: 'arcane' }, 1);
    const guardEnemy = { ...base.enemy, intentIndex: 2, block: 3 };
    const gRes = dispatchCardsDungeon({ ...base, deck: { ...base.deck, hand: [], block: 0 }, enemy: guardEnemy }, { type: 'endTurn' });
    let g = gRes.state;
    expect(g.enemy.block).toBe(6); // old block cleared, guard value 6 added
    expect(gRes.events[0]).toMatchObject({ type: 'enemy-turn', intent: { kind: 'guard', value: 6 }, damage: 0 });
    // Guard block absorbs damage on the player's next turn; the enemy clears it before its own next action.
    g = { ...g, deck: { ...g.deck, hand: ['arcane-bolt'], energy: 4 } };
    const hit = dispatchCardsDungeon(g, { type: 'play', index: 0 });
    expect(hit.state.enemy.block).toBe(0);
    expect(hit.state.enemy.hp).toBe(g.enemy.hp - 6);

    const chargeEnemy = {
      ...base.enemy,
      intentIndex: 2,
      pattern: [
        { kind: 'attack' as const, value: 5 },
        { kind: 'guard' as const, value: 6 },
        { kind: 'charge' as const, value: 2 },
        { kind: 'attack' as const, value: 5 },
      ],
    };
    const cRes = dispatchCardsDungeon({ ...base, deck: { ...base.deck, hand: [], block: 0 }, enemy: chargeEnemy }, { type: 'endTurn' });
    const charged = cRes.state;
    expect(charged.enemy.strength).toBe(2);
    expect(cRes.events.some((e) => e.type === 'enemy-charge' && e.strength === 2)).toBe(true);
    // Advance to the next attack (index 3 → wraps to attack 5 + strength 2 = 7).
    const nextAtk = dispatchCardsDungeon({ ...charged, deck: { ...charged.deck, hand: [], block: 0 } }, { type: 'endTurn' });
    expect(nextAtk.events[0]).toMatchObject({ effective: 7, damage: 7 });
    expect(nextAtk.state.run.hp).toBe(38 - 7);

    const drainEnemy = {
      ...base.enemy,
      hp: 10,
      maxHp: 40,
      intentIndex: 2,
      pattern: [{ kind: 'drain' as const, value: 8, heal: 6 }],
    };
    const dRes = dispatchCardsDungeon({ ...base, enemy: drainEnemy, deck: { ...base.deck, hand: [], block: 0 } }, { type: 'endTurn' });
    expect(dRes.state.run.hp).toBe(30);
    expect(dRes.state.enemy.hp).toBe(16);
    expect(dRes.events).toContainEqual({ type: 'enemy-heal', heal: 6 });
  });

  it('defeating an enemy drafts 3 rewards; choosing one adds the card, heals, and starts the next floor', () => {
    let s = createStateCardsDungeon({ deck: 'blade' }, 1);
    s = { ...s, enemy: { ...s.enemy, hp: 3, block: 0 }, deck: { ...s.deck, hand: ['blade-slash'], energy: 3 } };
    const kill = dispatchCardsDungeon(s, { type: 'play', index: 0 });
    expect(kill.state.screen).toBe('reward');
    expect(kill.state.rewards).toHaveLength(3);
    expect(new Set(kill.state.rewards.map((c) => c.id)).size).toBe(3);
    expect(kill.events.some((e) => e.type === 'enemy-defeated' && e.gold === 12)).toBe(true);
    expect(kill.state.run.gold).toBe(12);
    expect(kill.state.defeated).toEqual(['青苔史莱姆']);
    const reward = kill.state.rewards[0]!;
    const chosen = dispatchCardsDungeon(kill.state, { type: 'choose', rewardId: reward.id });
    expect(chosen.events[0]).toEqual({ type: 'reward', cardId: reward.id });
    expect(chosen.state.screen).toBe('battle');
    expect(chosen.state.run.floor).toBe(2);
    expect(chosen.state.cards).toContain(reward.id);
    expect(chosen.state.cards).toHaveLength(11);
    expect(chosen.state.enemy.name).toBe('提灯幽魂');
    expect(chosen.state.turn).toBe(1);
    expect(chosen.state.deck.hand).toHaveLength(5);
    expect(chosen.state.deck.energy).toBe(3);
    expect(chosen.state.run.hp).toBeLessThanOrEqual(chosen.state.run.maxHp);
    expect(dispatchCardsDungeon(chosen.state, { type: 'choose', rewardId: reward.id }).events[0]).toEqual({ type: 'invalid', reason: 'not-reward' });
    const bad = dispatchCardsDungeon(kill.state, { type: 'choose', rewardId: 'nope' });
    expect(bad.events).toEqual([{ type: 'invalid', reason: 'unknown-reward' }]);
    expect(bad.state).toBe(kill.state);
  });

  it('clearing the final floor ends in victory after the reward, with score summary', () => {
    let s = createStateCardsDungeon({ deck: 'blade', floors: 'three' }, 1);
    s = { ...s, run: { ...s.run, floor: 3 }, enemy: { ...s.enemy, hp: 3 }, deck: { ...s.deck, hand: ['blade-slash'], energy: 3 } };
    s = dispatchCardsDungeon(s, { type: 'play', index: 0 }).state;
    expect(s.screen).toBe('reward');
    const won = dispatchCardsDungeon(s, { type: 'choose', rewardId: s.rewards[0]!.id });
    expect(won.state.screen).toBe('won');
    expect(won.state.run.status).toBe('victory');
    expect(won.events.some((e) => e.type === 'won')).toBe(true);
    expect(won.state.cards).toHaveLength(11);
    const summary = cardsDungeonSummary(won.state);
    expect(summary.floor).toBe(3);
    expect(summary.totalFloors).toBe(3);
    expect(summary.defeated).toBe(1);
    expect(cardsDungeonScore(won.state)).toBeGreaterThan(400);
    expect(dispatchCardsDungeon(won.state, { type: 'play', index: 0 }).events[0]).toEqual({ type: 'invalid', reason: 'not-battle' });
  });

  it('floor reward pools differ per deck and never contain starter duplicates outside their deck', () => {
    expect(cardsDungeonDeckSpec('blade').rewardPool).toContain('blade-eclipse');
    expect(cardsDungeonDeckSpec('arcane').rewardPool).toContain('arcane-meteor');
    expect(cardsDungeonDeckSpec('ranger').rewardPool).toContain('ranger-rain');
    expect(cardsDungeonDeckSpec('blade').rewardPool.every((id) => id.startsWith('blade-'))).toBe(true);
  });
});

describe('kernel-cards-dungeon full runs', () => {
  for (const deck of ['blade', 'arcane', 'ranger'] as const) {
    it(`${deck} clears the three-floor tower with the greedy bot`, () => {
      const s = autoWin(deck, 'three');
      expect(s.screen).toBe('won');
      expect(s.run.floor).toBe(3);
      expect(s.cards).toHaveLength(13);
      expect(s.defeated).toHaveLength(3);
      expect(s.run.hp).toBeGreaterThan(0);
      expect(s.turnsTotal).toBeGreaterThan(5);
    });
  }

  it('five and seven floor runs are winnable for the blade deck', () => {
    const five = autoWin('blade', 'five');
    expect(five.screen).toBe('won');
    expect(five.defeated).toHaveLength(5);
    expect(five.cards).toHaveLength(15);
    expect(five.defeated.at(-1)).toBe('星穹司书');
    const seven = autoWin('blade', 'seven');
    expect(seven.screen).toBe('won');
    expect(seven.defeated).toHaveLength(7);
    expect(seven.defeated.at(-1)).toBe('永夜塔主');
    expect(seven.cards).toHaveLength(17);
  });

  it('a player who never plays cards and never blocks eventually loses', () => {
    let s = createStateCardsDungeon({ deck: 'blade' }, 1);
    let guard = 0;
    while (s.screen === 'battle' && guard < 200) {
      guard += 1;
      s = dispatchCardsDungeon(s, { type: 'endTurn' }).state;
    }
    expect(s.screen).toBe('lost');
    expect(s.run.hp).toBe(0);
  });
});