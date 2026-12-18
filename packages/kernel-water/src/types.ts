export type StatusWater = 'playing' | 'won';

export interface ConfigWater {
  /** Distinct liquid colors, 3–7. Default 5. */
  colors?: number;
  /** Empty tubes, 1–2. Default 2. */
  empties?: number;
  /** Tube capacity in units, 3–5. Default 4. */
  capacity?: number;
}

/** A tube's liquid stack from bottom (index 0) to top (last index). Color ids are 0-based. */
export interface StateWater {
  readonly tubes: readonly (readonly number[])[];
  readonly capacity: number;
  readonly colors: number;
  readonly moves: number;
  readonly status: StatusWater;
}

export type CommandWater = { readonly type: 'pour'; readonly from: number; readonly to: number };

export type EventWater =
  | { readonly type: 'pour'; readonly from: number; readonly to: number; readonly count: number; readonly color: number }
  | { readonly type: 'select'; readonly index: number }
  | { readonly type: 'invalid' }
  | { readonly type: 'won' };

export interface WaterMove {
  readonly from: number;
  readonly to: number;
}