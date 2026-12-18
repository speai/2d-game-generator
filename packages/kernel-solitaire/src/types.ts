export type Suit = 0 | 1 | 2 | 3;
export type DrawCount = 1 | 3;
export type SolitaireStatus = 'playing' | 'won';

export interface ConfigSolitaire {
  /** Cards drawn per stock tap: 1 (easier) or 3 (classic). */
  drawCount?: DrawCount;
}

export interface MoveSourceWaste {
  readonly kind: 'waste';
}
export interface MoveSourceTableau {
  readonly kind: 'tableau';
  readonly col: number;
}
export interface MoveSourceFoundation {
  readonly kind: 'foundation';
  readonly suit: Suit;
}
export type MoveSource = MoveSourceWaste | MoveSourceTableau | MoveSourceFoundation;

export type MoveTarget = { readonly kind: 'tableau'; readonly col: number } | { readonly kind: 'foundation' };

export interface SolitaireSnapshot {
  readonly stock: readonly number[];
  readonly waste: readonly number[];
  readonly foundations: readonly (readonly number[])[];
  readonly tableau: readonly (readonly number[])[];
  readonly faceUp: readonly number[];
  readonly moves: number;
}

export interface StateSolitaire {
  readonly drawCount: DrawCount;
  /** Face-down pile; the top card is the last element. */
  readonly stock: readonly number[];
  /** Face-up discard pile; the playable card is the last element. */
  readonly waste: readonly number[];
  /** Four foundations indexed by suit (0 ♠, 1 ♥, 2 ♦, 3 ♣); cards ascend from Ace. */
  readonly foundations: readonly (readonly number[])[];
  /** Seven tableau columns; the bottom card is the first element, the top is the last. */
  readonly tableau: readonly (readonly number[])[];
  /** Number of face-up cards at the top of each tableau column. */
  readonly faceUp: readonly number[];
  readonly moves: number;
  readonly status: SolitaireStatus;
  /** Snapshots for undo (most recent last). */
  readonly history: readonly SolitaireSnapshot[];
  readonly rngState: number;
}

export type CommandSolitaire =
  | { readonly type: 'draw' }
  | { readonly type: 'move'; readonly from: MoveSource; readonly to: MoveTarget; readonly count?: number }
  | { readonly type: 'undo' };

export type EventSolitaire =
  | { readonly type: 'draw'; readonly recycled: boolean; readonly count: number }
  | { readonly type: 'move'; readonly from: MoveSource; readonly to: MoveTarget; readonly count: number; readonly flipped: boolean }
  | { readonly type: 'undo' }
  | { readonly type: 'win' }
  | {
      readonly type: 'invalid';
      readonly reason: 'finished' | 'empty' | 'range' | 'no-move' | 'nothing-to-undo';
    };