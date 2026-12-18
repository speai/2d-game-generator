export type BubbleColor = 'coral' | 'amber' | 'mint' | 'sky' | 'violet' | 'rose';
export type BubbleStatus = 'playing' | 'won' | 'lost';

export interface ConfigBubble {
  /** Number of colours in play: 4 / 5 / 6. Default 5. */
  colors?: number;
  /** Shots between ceiling drops: 9 (宽松) / 7 (标准) / 5 (紧凑). Default 7. */
  pushEvery?: number;
  /** Show the dashed aim guide in the renderer. Default true. */
  guide?: boolean;
}

export interface BubbleRow {
  /** True for half-shifted rows (11 bubbles), false for aligned rows (12 bubbles). */
  readonly odd: boolean;
  readonly cells: readonly (BubbleColor | null)[];
}

export interface FlyingBubble {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly color: BubbleColor;
  readonly r: number;
}

export interface CellRef {
  readonly row: number;
  readonly col: number;
}

export interface StateBubble {
  readonly colors: number;
  readonly pushEvery: number;
  readonly guide: boolean;
  readonly status: BubbleStatus;
  /** Always MAX_ROWS long; empty rows stay as null-filled rows. */
  readonly rows: readonly BubbleRow[];
  /** Aim angle in degrees from straight up: negative left, positive right. */
  readonly angleDeg: number;
  readonly current: BubbleColor;
  readonly next: BubbleColor;
  readonly flying: FlyingBubble | null;
  readonly shotsSincePush: number;
  readonly shots: number;
  readonly score: number;
  readonly popped: number;
  readonly dropped: number;
  readonly elapsedMs: number;
  readonly rngState: number;
}

export type CommandBubble =
  | { readonly type: 'aim'; readonly deg: number }
  | { readonly type: 'shoot' };

export type EventBubble =
  | { readonly type: 'shoot'; readonly color: BubbleColor }
  | { readonly type: 'snap'; readonly row: number; readonly col: number; readonly color: BubbleColor }
  | { readonly type: 'pop'; readonly count: number; readonly gained: number; readonly score: number }
  | { readonly type: 'drop'; readonly count: number; readonly gained: number; readonly score: number }
  | { readonly type: 'push'; readonly lost: boolean }
  | { readonly type: 'win'; readonly score: number }
  | { readonly type: 'lose'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'busy' | 'range' };