export type MemoryStatus = 'playing' | 'won';

export interface ConfigMemory {
  /** Number of pairs, 4–12. Default 8 (16 cards). */
  pairs?: number;
}

export interface StateMemory {
  readonly pairs: number;
  /** pairs*2 cards; value = symbol id (0..pairs-1), each appearing exactly twice. */
  readonly cards: readonly number[];
  readonly matched: readonly boolean[];
  /** Indices of currently face-up cards (0–2). */
  readonly open: readonly number[];
  /** True after a mismatching pair is showing; the UI must dispatch `hide` to continue. */
  readonly mismatch: boolean;
  /** Completed pair attempts. */
  readonly moves: number;
  readonly status: MemoryStatus;
}

export type CommandMemory = { readonly type: 'flip'; readonly index: number } | { readonly type: 'hide' };

export type EventMemory =
  | { readonly type: 'flip'; readonly index: number; readonly card: number }
  | { readonly type: 'match'; readonly indices: readonly [number, number] }
  | { readonly type: 'mismatch'; readonly indices: readonly [number, number] }
  | { readonly type: 'hide' }
  | { readonly type: 'win' }
  | { readonly type: 'invalid' };