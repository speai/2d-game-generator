export type Direction = 'up' | 'down' | 'left' | 'right';
export type Status2048 = 'playing' | 'over';

export const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];

export interface Config2048 {
  /** Board is size × size. Clamped to 3–6. Default 4. */
  size?: number;
  /** Value that triggers the "target reached" event once. Default 2048. */
  target?: number;
  /** How many tiles are spawned at game start. Default 2. */
  seedTiles?: number;
}

export interface Tile2048 {
  readonly id: number;
  readonly value: number;
  readonly r: number;
  readonly c: number;
}

/**
 * The complete, serializable state of a 2048 game.
 * Everything the kernel needs to continue a game is in here (including the RNG state).
 */
export interface State2048 {
  readonly size: number;
  readonly tiles: readonly Tile2048[];
  readonly nextTileId: number;
  readonly score: number;
  readonly moves: number;
  readonly target: number;
  readonly targetReached: boolean;
  readonly status: Status2048;
  readonly rngState: number;
}

export type Command2048 = { readonly type: 'move'; readonly dir: Direction };

export interface TileMove {
  readonly id: number;
  readonly fromR: number;
  readonly fromC: number;
  readonly toR: number;
  readonly toC: number;
}

export interface TileMerge {
  readonly survivorId: number;
  readonly consumedId: number;
  readonly r: number;
  readonly c: number;
  /** New value of the merged tile. */
  readonly value: number;
  /** Points gained by this merge. */
  readonly gained: number;
}

/** Events describe what happened, for animation, audio and HUD. They never change state. */
export type Event2048 =
  | { readonly type: 'slide'; readonly moves: readonly TileMove[] }
  | { readonly type: 'merge'; readonly merges: readonly TileMerge[] }
  | { readonly type: 'spawn'; readonly tileId: number; readonly r: number; readonly c: number; readonly value: number }
  | { readonly type: 'score'; readonly gained: number; readonly total: number }
  | { readonly type: 'target'; readonly value: number }
  | { readonly type: 'gameover' }
  | { readonly type: 'invalid' };