import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandSolitaire,
  ConfigSolitaire,
  DrawCount,
  EventSolitaire,
  MoveSource,
  MoveTarget,
  SolitaireSnapshot,
  StateSolitaire,
  Suit,
} from './types';

export const KERNEL_ID = 'solitaire';
export const KERNEL_VERSION = '1.0.0';
export const SUITS: readonly Suit[] = [0, 1, 2, 3];
export const FOUNDATION_TOTAL = 52;

/** Card encoding: suit * 13 + rank, rank 0 = Ace … 12 = King. */
export function cardOf(suit: Suit, rank: number): number {
  return suit * 13 + rank;
}
export function cardSuit(card: number): Suit {
  return Math.floor(card / 13) as Suit;
}
export function cardRank(card: number): number {
  return card % 13;
}
export function isRed(card: number): boolean {
  const s = cardSuit(card);
  return s === 1 || s === 2;
}

export function normalizeConfigSolitaire(config: ConfigSolitaire = {}): { drawCount: DrawCount } {
  return { drawCount: config.drawCount === 3 ? 3 : 1 };
}

/** Can `moving` (single card or bottom of a run) be placed on face-up `target`? */
export function canStackTableau(moving: number, target: number): boolean {
  return isRed(moving) !== isRed(target) && cardRank(moving) === cardRank(target) - 1;
}

/** Is `cards` (bottom → top) a valid descending, alternating-color run? */
export function isRun(cards: readonly number[]): boolean {
  for (let i = 0; i + 1 < cards.length; i++) {
    if (!canStackTableau(cards[i + 1] as number, cards[i] as number)) return false;
  }
  return true;
}

/** Can this card go to its foundation right now? */
export function canToFoundation(foundations: readonly (readonly number[])[], card: number): boolean {
  const pile = foundations[cardSuit(card)];
  return pile !== undefined && pile.length === cardRank(card);
}

export function foundationCount(state: StateSolitaire): number {
  return state.foundations.reduce((sum, pile) => sum + pile.length, 0);
}

export function topOf(pile: readonly number[]): number | null {
  return pile.length > 0 ? (pile[pile.length - 1] as number) : null;
}

export interface FoundationMove {
  readonly from: MoveSource;
  readonly card: number;
}

/** All currently legal single-card moves onto the foundations (waste top + tableau tops). */
export function listFoundationMoves(state: StateSolitaire): FoundationMove[] {
  const moves: FoundationMove[] = [];
  const w = topOf(state.waste);
  if (w !== null && canToFoundation(state.foundations, w)) moves.push({ from: { kind: 'waste' }, card: w });
  for (let col = 0; col < 7; col++) {
    const pile = state.tableau[col] as readonly number[];
    if ((state.faceUp[col] ?? 0) < 1 || pile.length === 0) continue;
    const top = pile[pile.length - 1] as number;
    if (canToFoundation(state.foundations, top)) moves.push({ from: { kind: 'tableau', col }, card: top });
  }
  return moves;
}

function snapshot(state: StateSolitaire): SolitaireSnapshot {
  return {
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: state.foundations.map((p) => [...p]),
    tableau: state.tableau.map((p) => [...p]),
    faceUp: [...state.faceUp],
    moves: state.moves,
  };
}

function clonePiles(state: StateSolitaire): {
  stock: number[];
  waste: number[];
  foundations: number[][];
  tableau: number[][];
  faceUp: number[];
} {
  return {
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: state.foundations.map((p) => [...p]),
    tableau: state.tableau.map((p) => [...p]),
    faceUp: [...state.faceUp],
  };
}

function isWon(foundations: readonly (readonly number[])[]): boolean {
  return foundations.every((p) => p.length === 13);
}

function invalid(state: StateSolitaire, reason: Extract<EventSolitaire, { type: 'invalid' }>['reason']): StepResult<StateSolitaire, EventSolitaire> {
  return { state, events: [{ type: 'invalid', reason }] };
}

function isSuit(v: unknown): v is Suit {
  return v === 0 || v === 1 || v === 2 || v === 3;
}

export function dealSolitaire(seed: number, drawCount: DrawCount = 1): StateSolitaire {
  const rng = new Rng(seed >>> 0);
  const deck = rng.shuffle(Array.from({ length: 52 }, (_, i) => i));
  const tableau: number[][] = [];
  const faceUp: number[] = [];
  let cursor = 0;
  for (let col = 0; col < 7; col++) {
    const count = col + 1;
    tableau.push(deck.slice(cursor, cursor + count));
    faceUp.push(1);
    cursor += count;
  }
  const stock = deck.slice(cursor); // 24 cards face-down
  return {
    drawCount,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    faceUp,
    moves: 0,
    status: 'playing',
    history: [],
    rngState: rng.state,
  };
}

function doDraw(state: StateSolitaire): StepResult<StateSolitaire, EventSolitaire> {
  if (state.stock.length === 0 && state.waste.length === 0) return invalid(state, 'empty');
  const piles = clonePiles(state);
  const snap = snapshot(state);
  if (piles.stock.length === 0) {
    // Recycle waste back into the stock (reverse so the next pass repeats the same order).
    piles.stock = [...piles.waste].reverse();
    piles.waste = [];
    const next: StateSolitaire = {
      ...state,
      ...piles,
      moves: state.moves + 1,
      history: [...state.history, snap],
    };
    return { state: next, events: [{ type: 'draw', recycled: true, count: 0 }] };
  }
  const n = Math.min(state.drawCount, piles.stock.length);
  const drawn = piles.stock.splice(piles.stock.length - n, n);
  piles.waste.push(...drawn);
  const next: StateSolitaire = {
    ...state,
    ...piles,
    moves: state.moves + 1,
    history: [...state.history, snap],
  };
  return { state: next, events: [{ type: 'draw', recycled: false, count: n }] };
}

function doMove(
  state: StateSolitaire,
  from: MoveSource,
  to: MoveTarget,
  count: number | undefined,
): StepResult<StateSolitaire, EventSolitaire> {
  const piles = clonePiles(state);
  const snap = snapshot(state);

  // ---- extract source cards ----
  let cards: number[];
  if (from.kind === 'waste') {
    if (count !== undefined && count !== 1) return invalid(state, 'range');
    if (piles.waste.length === 0) return invalid(state, 'empty');
    cards = [piles.waste[piles.waste.length - 1] as number];
  } else if (from.kind === 'foundation') {
    if (!isSuit(from.suit)) return invalid(state, 'range');
    if (count !== undefined && count !== 1) return invalid(state, 'range');
    const pile = piles.foundations[from.suit] as number[];
    if (pile.length === 0) return invalid(state, 'empty');
    cards = [pile[pile.length - 1] as number];
  } else if (from.kind === 'tableau') {
    if (!Number.isInteger(from.col) || from.col < 0 || from.col > 6) return invalid(state, 'range');
    const pile = piles.tableau[from.col] as number[];
    const k = count ?? 1;
    if (!Number.isInteger(k) || k < 1) return invalid(state, 'range');
    const up = piles.faceUp[from.col] as number;
    if (k > up || k > pile.length) return invalid(state, 'no-move');
    cards = pile.slice(pile.length - k);
    if (!isRun(cards)) return invalid(state, 'no-move');
  } else {
    return invalid(state, 'range');
  }
  if (cards.some((c) => c < 0 || c > 51 || !Number.isInteger(c))) return invalid(state, 'range');

  // ---- validate target ----
  if (to.kind === 'foundation') {
    if (cards.length !== 1) return invalid(state, 'no-move');
    const card = cards[0] as number;
    if (!canToFoundation(piles.foundations, card)) return invalid(state, 'no-move');
    if (from.kind === 'foundation') return invalid(state, 'no-move');
  } else if (to.kind === 'tableau') {
    if (!Number.isInteger(to.col) || to.col < 0 || to.col > 6) return invalid(state, 'range');
    if (from.kind === 'tableau' && from.col === to.col) return invalid(state, 'no-move');
    const dest = piles.tableau[to.col] as number[];
    const bottom = cards[0] as number;
    if (dest.length === 0) {
      if (cards.length !== 1 || cardRank(bottom) !== 12) return invalid(state, 'no-move');
    } else {
      if ((piles.faceUp[to.col] as number) < 1) return invalid(state, 'no-move');
      const destTop = dest[dest.length - 1] as number;
      if (!canStackTableau(bottom, destTop)) return invalid(state, 'no-move');
    }
  } else {
    return invalid(state, 'range');
  }

  // ---- apply removal ----
  let flipped = false;
  if (from.kind === 'waste') {
    piles.waste.pop();
  } else if (from.kind === 'foundation') {
    (piles.foundations[from.suit] as number[]).pop();
  } else {
    const pile = piles.tableau[from.col] as number[];
    pile.splice(pile.length - cards.length, cards.length);
    piles.faceUp[from.col] = (piles.faceUp[from.col] as number) - cards.length;
    if (pile.length > 0 && piles.faceUp[from.col] === 0) {
      piles.faceUp[from.col] = 1;
      flipped = true;
    } else if (pile.length === 0) {
      piles.faceUp[from.col] = 0;
    }
  }

  // ---- apply placement ----
  if (to.kind === 'foundation') {
    const card = cards[0] as number;
    (piles.foundations[cardSuit(card)] as number[]).push(card);
  } else {
    const dest = piles.tableau[to.col] as number[];
    dest.push(...cards);
    piles.faceUp[to.col] = (piles.faceUp[to.col] as number) + cards.length;
  }

  const won = isWon(piles.foundations);
  const next: StateSolitaire = {
    ...state,
    ...piles,
    moves: state.moves + 1,
    status: won ? 'won' : 'playing',
    history: [...state.history, snap],
  };
  const events: EventSolitaire[] = [
    { type: 'move', from, to, count: cards.length, flipped },
    ...(won ? [{ type: 'win' } as const] : []),
  ];
  return { state: next, events };
}

function doUndo(state: StateSolitaire): StepResult<StateSolitaire, EventSolitaire> {
  if (state.history.length === 0) return invalid(state, 'nothing-to-undo');
  const prev = state.history[state.history.length - 1] as SolitaireSnapshot;
  const next: StateSolitaire = {
    ...state,
    stock: [...prev.stock],
    waste: [...prev.waste],
    foundations: prev.foundations.map((p) => [...p]),
    tableau: prev.tableau.map((p) => [...p]),
    faceUp: [...prev.faceUp],
    moves: prev.moves,
    status: 'playing',
    history: state.history.slice(0, -1),
  };
  return { state: next, events: [{ type: 'undo' }] };
}

export const kernelSolitaire: GameKernel<StateSolitaire, CommandSolitaire, EventSolitaire, ConfigSolitaire> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',

  createInitialState(seed: number, config?: ConfigSolitaire): StateSolitaire {
    const cfg = normalizeConfigSolitaire(config);
    return dealSolitaire(seed, cfg.drawCount);
  },

  dispatch(state: StateSolitaire, cmd: CommandSolitaire): StepResult<StateSolitaire, EventSolitaire> {
    if (cmd.type === 'undo') return doUndo(state);
    if (state.status === 'won') return invalid(state, 'finished');
    if (cmd.type === 'draw') return doDraw(state);
    if (cmd.type === 'move') return doMove(state, cmd.from, cmd.to, cmd.count);
    return invalid(state, 'range');
  },

  isTerminal(state: StateSolitaire): boolean {
    return state.status === 'won';
  },

  score(state: StateSolitaire): number {
    return foundationCount(state) * 10;
  },

  checksum(state: StateSolitaire): string {
    const sig = [
      'sol',
      state.drawCount,
      state.status,
      state.moves,
      state.stock.join(','),
      state.waste.join(','),
      state.foundations.map((p) => p.join(',')).join('/'),
      state.tableau.map((p) => p.join(',')).join('/'),
      state.faceUp.join(','),
    ].join('|');
    return fnv1a(sig);
  },
};