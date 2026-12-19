// @games/kernel-dice — five-dice scorecard game (0.16.0).
// A public-domain "yacht / category dice" ruleset: thirteen categories, up to
// three rolls per round with holds, and a 35-point upper-section bonus when
// the six number categories total at least 63. Fully deterministic via Rng.
import { Rng } from '@games/core';

export const DICE_COUNT = 5;
export const DICE_ROLLS = 3;
export const DICE_UPPER_BONUS = 35;
export const DICE_UPPER_TARGET = 63;

export type DiceCategory =
  | 'ones'
  | 'twos'
  | 'threes'
  | 'fours'
  | 'fives'
  | 'sixes'
  | 'threeKind'
  | 'fourKind'
  | 'fullHouse'
  | 'smallStraight'
  | 'largeStraight'
  | 'yacht'
  | 'chance';

export type DiceScorecard = Record<DiceCategory, number | null>;

export interface StateDice {
  readonly seed: number;
  readonly rngState: number;
  readonly dice: readonly number[];
  readonly held: readonly boolean[];
  readonly rollsLeft: number;
  /** Rolls used in the current round (0 means no score may be written yet). */
  readonly rollCount: number;
  readonly scores: DiceScorecard;
  readonly upperBonus: number;
  /** Number of categories already filled (0–13). */
  readonly round: number;
  readonly status: 'playing' | 'done';
}

export type DiceCommand =
  | { type: 'roll' }
  | { type: 'hold'; index: number }
  | { type: 'score'; category: DiceCategory };

export type DiceEvent =
  | { type: 'rolled'; dice: number[]; rollsLeft: number }
  | { type: 'held'; index: number; held: boolean }
  | { type: 'scored'; category: DiceCategory; value: number; total: number; bonus: number }
  | { type: 'done'; total: number };

export interface DiceStep {
  state: StateDice;
  events: DiceEvent[];
}

export const DICE_CATEGORIES: readonly DiceCategory[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeKind',
  'fourKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'yacht',
  'chance',
];

export const UPPER_CATEGORIES: readonly DiceCategory[] = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];

export function emptyScorecard(): DiceScorecard {
  return {
    ones: null,
    twos: null,
    threes: null,
    fours: null,
    fives: null,
    sixes: null,
    threeKind: null,
    fourKind: null,
    fullHouse: null,
    smallStraight: null,
    largeStraight: null,
    yacht: null,
    chance: null,
  };
}

export function createStateDice(seed: number): StateDice {
  return {
    seed: seed >>> 0,
    rngState: seed >>> 0,
    dice: [1, 2, 3, 4, 5],
    held: [false, false, false, false, false],
    rollsLeft: DICE_ROLLS,
    rollCount: 0,
    scores: emptyScorecard(),
    upperBonus: 0,
    round: 0,
    status: 'playing',
  };
}

function countsOf(dice: readonly number[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) {
    if (d >= 1 && d <= 6) counts[d] = (counts[d] ?? 0) + 1;
  }
  return counts;
}

/** Score `dice` (five values 1–6) in a single category; 0 when the pattern fails. */
export function scoreDice(dice: readonly number[], category: DiceCategory): number {
  const counts = countsOf(dice);
  const sum = dice.reduce((a, b) => a + b, 0);
  const faces = counts.slice(1).map((n) => n ?? 0);
  const has = (n: number): boolean => faces.includes(n);
  switch (category) {
    case 'ones':
      return (counts[1] ?? 0) * 1;
    case 'twos':
      return (counts[2] ?? 0) * 2;
    case 'threes':
      return (counts[3] ?? 0) * 3;
    case 'fours':
      return (counts[4] ?? 0) * 4;
    case 'fives':
      return (counts[5] ?? 0) * 5;
    case 'sixes':
      return (counts[6] ?? 0) * 6;
    case 'threeKind':
      return has(3) || has(4) || has(5) ? sum : 0;
    case 'fourKind':
      return has(4) || has(5) ? sum : 0;
    case 'fullHouse':
      return has(3) && has(2) ? 25 : 0;
    case 'smallStraight': {
      const s = new Set(dice);
      const runs = [
        [1, 2, 3, 4],
        [2, 3, 4, 5],
        [3, 4, 5, 6],
      ];
      return runs.some((run) => run.every((v) => s.has(v))) ? 30 : 0;
    }
    case 'largeStraight': {
      const s = [...new Set(dice)].sort((a, b) => a - b).join(',');
      return s === '1,2,3,4,5' || s === '2,3,4,5,6' ? 40 : 0;
    }
    case 'yacht':
      return has(5) ? 50 : 0;
    case 'chance':
      return sum;
    default:
      return 0;
  }
}

export function diceUpperSubtotal(state: Pick<StateDice, 'scores'>): number {
  let total = 0;
  for (const cat of UPPER_CATEGORIES) total += state.scores[cat] ?? 0;
  return total;
}

export function diceTotal(state: Pick<StateDice, 'scores' | 'upperBonus'>): number {
  let total = state.upperBonus;
  for (const cat of DICE_CATEGORIES) total += state.scores[cat] ?? 0;
  return total;
}

export function diceOpenCategories(state: Pick<StateDice, 'scores'>): DiceCategory[] {
  return DICE_CATEGORIES.filter((cat) => state.scores[cat] === null);
}

/** Category with the highest immediate value among open slots (first in rules order on ties). */
export function diceHintCategory(state: Pick<StateDice, 'scores' | 'dice' | 'rollCount'>): DiceCategory | null {
  if (state.rollCount <= 0) return null;
  let best: DiceCategory | null = null;
  let bestValue = -1;
  for (const cat of DICE_CATEGORIES) {
    if (state.scores[cat] !== null) continue;
    const value = scoreDice(state.dice, cat);
    if (value > bestValue) {
      bestValue = value;
      best = cat;
    }
  }
  return best;
}

export function dispatchDice(state: StateDice, cmd: DiceCommand): DiceStep {
  switch (cmd.type) {
    case 'roll': {
      if (state.status !== 'playing' || state.rollsLeft <= 0) return { state, events: [] };
      const rng = new Rng(state.rngState);
      const dice = state.dice.map((old, i) => {
        if (state.rollCount > 0 && state.held[i]) return old;
        return 1 + rng.int(0, 6);
      });
      const next: StateDice = {
        ...state,
        dice,
        rollsLeft: state.rollsLeft - 1,
        rollCount: state.rollCount + 1,
        rngState: rng.state,
      };
      return { state: next, events: [{ type: 'rolled', dice: dice.slice(), rollsLeft: next.rollsLeft }] };
    }
    case 'hold': {
      if (state.status !== 'playing' || state.rollCount <= 0 || state.rollsLeft <= 0) return { state, events: [] };
      if (!Number.isInteger(cmd.index) || cmd.index < 0 || cmd.index >= DICE_COUNT) return { state, events: [] };
      const held = state.held.map((v, i) => (i === cmd.index ? !v : v));
      return {
        state: { ...state, held },
        events: [{ type: 'held', index: cmd.index, held: held[cmd.index]! }],
      };
    }
    case 'score': {
      if (state.status !== 'playing' || state.rollCount <= 0) return { state, events: [] };
      const cat = cmd.category;
      if (!DICE_CATEGORIES.includes(cat) || state.scores[cat] !== null) return { state, events: [] };
      const value = scoreDice(state.dice, cat);
      const scores: DiceScorecard = { ...state.scores, [cat]: value };
      let upperBonus = state.upperBonus;
      if (UPPER_CATEGORIES.includes(cat) && upperBonus === 0) {
        const allUpper = UPPER_CATEGORIES.every((u) => scores[u] !== null);
        if (allUpper && diceUpperSubtotal({ scores }) >= DICE_UPPER_TARGET) upperBonus = DICE_UPPER_BONUS;
      }
      const round = state.round + 1;
      const done = round >= DICE_CATEGORIES.length;
      const next: StateDice = {
        ...state,
        scores,
        upperBonus,
        round,
        status: done ? 'done' : 'playing',
        rollsLeft: DICE_ROLLS,
        rollCount: 0,
        held: [false, false, false, false, false],
      };
      const total = diceTotal(next);
      const events: DiceEvent[] = [{ type: 'scored', category: cat, value, total, bonus: upperBonus }];
      if (done) events.push({ type: 'done', total });
      return { state: next, events };
    }
    default:
      return { state, events: [] };
  }
}