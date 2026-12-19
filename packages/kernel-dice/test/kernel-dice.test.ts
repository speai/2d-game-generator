import { describe, expect, it } from 'vitest';
import {
  DICE_CATEGORIES,
  DICE_UPPER_BONUS,
  DICE_UPPER_TARGET,
  createStateDice,
  diceHintCategory,
  diceOpenCategories,
  diceTotal,
  diceUpperSubtotal,
  dispatchDice,
  scoreDice,
  type DiceCategory,
  type StateDice,
} from '../src/index';

function withDice(state: StateDice, dice: number[], rollCount = 1): StateDice {
  return { ...state, dice, rollCount, rollsLeft: rollCount >= 3 ? 0 : 3 - rollCount };
}

function fillUpper(state: StateDice, values: Partial<Record<DiceCategory, number>>): StateDice {
  const scores = { ...state.scores };
  let round = state.round;
  for (const [k, v] of Object.entries(values) as [DiceCategory, number][]) {
    scores[k] = v;
    round += 1;
  }
  return { ...state, scores, round };
}

describe('kernel-dice', () => {
  it('scores every category with public-domain rules', () => {
    expect(scoreDice([1, 1, 1, 2, 6], 'ones')).toBe(3);
    expect(scoreDice([2, 2, 2, 2, 3], 'twos')).toBe(8);
    expect(scoreDice([3, 3, 4, 4, 4], 'fours')).toBe(12);
    expect(scoreDice([5, 5, 5, 5, 5], 'fives')).toBe(25);
    expect(scoreDice([6, 6, 1, 2, 3], 'sixes')).toBe(12);
    expect(scoreDice([4, 4, 4, 2, 1], 'threeKind')).toBe(15);
    expect(scoreDice([4, 4, 2, 2, 1], 'threeKind')).toBe(0);
    expect(scoreDice([4, 4, 4, 4, 2], 'fourKind')).toBe(18);
    expect(scoreDice([4, 4, 4, 4, 4], 'fourKind')).toBe(20);
    expect(scoreDice([2, 2, 3, 3, 3], 'fullHouse')).toBe(25);
    expect(scoreDice([2, 2, 2, 2, 2], 'fullHouse')).toBe(0);
    expect(scoreDice([1, 2, 3, 4, 6], 'smallStraight')).toBe(30);
    expect(scoreDice([2, 3, 4, 5, 5], 'smallStraight')).toBe(30);
    expect(scoreDice([3, 4, 5, 6, 6], 'smallStraight')).toBe(30);
    expect(scoreDice([1, 2, 4, 5, 6], 'smallStraight')).toBe(0);
    expect(scoreDice([1, 2, 3, 4, 5], 'largeStraight')).toBe(40);
    expect(scoreDice([2, 3, 4, 5, 6], 'largeStraight')).toBe(40);
    expect(scoreDice([1, 2, 3, 4, 4], 'largeStraight')).toBe(0);
    expect(scoreDice([3, 3, 3, 3, 3], 'yacht')).toBe(50);
    expect(scoreDice([3, 3, 3, 3, 2], 'yacht')).toBe(0);
    expect(scoreDice([1, 2, 3, 4, 6], 'chance')).toBe(16);
  });

  it('rolls deterministically, keeps held dice and consumes rolls', () => {
    const s0 = createStateDice(2026);
    expect(s0.rollsLeft).toBe(3);
    expect(s0.rollCount).toBe(0);
    expect(dispatchDice(s0, { type: 'score', category: 'chance' }).state).toBe(s0);
    expect(dispatchDice(s0, { type: 'hold', index: 0 }).state).toBe(s0);

    const r1 = dispatchDice(s0, { type: 'roll' });
    expect(r1.state.rollsLeft).toBe(2);
    expect(r1.state.rollCount).toBe(1);
    // Same seed reproduces the same first roll.
    expect(dispatchDice(createStateDice(2026), { type: 'roll' }).state.dice).toEqual(r1.state.dice);
    expect(r1.state.dice.every((d) => d >= 1 && d <= 6)).toBe(true);

    const heldKeep = r1.state.dice[0]!;
    const h = dispatchDice(r1.state, { type: 'hold', index: 0 });
    expect(h.state.held[0]).toBe(true);
    const r2 = dispatchDice(h.state, { type: 'roll' });
    expect(r2.state.dice[0]).toBe(heldKeep);
    expect(r2.state.rollsLeft).toBe(1);
    const r3 = dispatchDice(r2.state, { type: 'roll' });
    expect(r3.state.rollsLeft).toBe(0);
    expect(dispatchDice(r3.state, { type: 'roll' }).state).toBe(r3.state);
    expect(dispatchDice(r3.state, { type: 'hold', index: 1 }).state).toBe(r3.state);
  });

  it('writes scores once, advances rounds and resets rolls/holds', () => {
    let s = withDice(createStateDice(1), [1, 1, 1, 2, 6]);
    s = dispatchDice(s, { type: 'hold', index: 0 }).state;
    expect(s.held[0]).toBe(true);
    const scored = dispatchDice(s, { type: 'score', category: 'ones' });
    expect(scored.state.scores.ones).toBe(3);
    expect(scored.state.round).toBe(1);
    expect(scored.state.rollCount).toBe(0);
    expect(scored.state.rollsLeft).toBe(3);
    expect(scored.state.held.every((v) => !v)).toBe(true);
    expect(scored.events[0]).toMatchObject({ type: 'scored', category: 'ones', value: 3 });
    // Cannot overwrite a filled category or score before rolling again.
    expect(dispatchDice(scored.state, { type: 'score', category: 'ones' }).state).toBe(scored.state);
    expect(dispatchDice(scored.state, { type: 'score', category: 'twos' }).state).toBe(scored.state);
    expect(diceOpenCategories(scored.state).length).toBe(12);
  });

  it('awards the 35-point upper bonus only when the upper section reaches 63', () => {
    expect(DICE_UPPER_TARGET).toBe(63);
    expect(DICE_UPPER_BONUS).toBe(35);
    const partial = fillUpper(createStateDice(2), { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15 });
    const hit = withDice({ ...partial, round: 5 }, [6, 6, 6, 1, 2]);
    const done = dispatchDice(hit, { type: 'score', category: 'sixes' });
    expect(diceUpperSubtotal(done.state)).toBe(63);
    expect(done.state.upperBonus).toBe(35);
    expect(done.events[0]).toMatchObject({ bonus: 35 });
    expect(diceTotal(done.state)).toBe(63 + 35);

    const missPartial = fillUpper(createStateDice(2), { ones: 3, twos: 6, threes: 9, fours: 12, fives: 10 });
    const miss = dispatchDice(withDice({ ...missPartial, round: 5 }, [6, 6, 6, 1, 2]), { type: 'score', category: 'sixes' });
    expect(diceUpperSubtotal(miss.state)).toBe(58);
    expect(miss.state.upperBonus).toBe(0);
    expect(diceTotal(miss.state)).toBe(58);
  });

  it('finishes after thirteen categories, keeps the hint honest and rejects bad input', () => {
    let s = createStateDice(9);
    for (const cat of DICE_CATEGORIES) {
      s = dispatchDice(s, { type: 'roll' }).state;
      expect(diceHintCategory(s)).not.toBeNull();
      const res = dispatchDice(s, { type: 'score', category: cat });
      expect(res.state.scores[cat]).not.toBeNull();
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.round).toBe(13);
    expect(diceOpenCategories(s)).toEqual([]);
    expect(dispatchDice(s, { type: 'roll' }).state).toBe(s);
    expect(dispatchDice(s, { type: 'score', category: 'chance' }).state).toBe(s);

    const fresh = withDice(createStateDice(3), [2, 2, 2, 2, 5]);
    expect(diceHintCategory(fresh)).toBe('threeKind');
    expect(dispatchDice(fresh, { type: 'hold', index: 9 }).state).toBe(fresh);
    expect(dispatchDice(fresh, { type: 'score', category: 'bogus' as DiceCategory }).state).toBe(fresh);
  });
});