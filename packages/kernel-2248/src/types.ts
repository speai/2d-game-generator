export type Dir2248 =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right';

export const DIRS_4: readonly Dir2248[] = ['up', 'down', 'left', 'right'];
export const DIRS_8: readonly Dir2248[] = ['up', 'down', 'left', 'right', 'up-left', 'up-right', 'down-left', 'down-right'];

export type Status2248 = 'playing' | 'over';

export interface Config2248 {
  /** Board is size × size. Clamped to 3–6. Default 4. */
  size?: number;
  /** Value that triggers the "target reached" event once. Default 2048. */
  target?: number;
  /** Allow diagonal swipes (8 directions). Default false (4 directions like 2048). */
  diagonals?: boolean;
  /** Tiles spawned at start. Default 2. */
  seedTiles?: number;
}

export interface Tile2248 {
  readonly id: number;
  readonly value: number;
  readonly r: number;
  readonly c: number;
}

export interface State2248 {
  readonly size: number;
  readonly tiles: readonly Tile2248[];
  readonly nextTileId: number;
  readonly score: number;
  readonly moves: number;
  readonly target: number;
  readonly targetReached: boolean;
  readonly diagonals: boolean;
  readonly status: Status2248;
  readonly rngState: number;
}

export type Command2248 = { readonly type: 'move'; readonly dir: Dir2248 };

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
  readonly value: number;
  readonly gained: number;
}

export type Event2248 =
  | { readonly type: 'slide'; readonly moves: readonly TileMove[] }
  | { readonly type: 'merge'; readonly merges: readonly TileMerge[] }
  | { readonly type: 'spawn'; readonly tileId: number; readonly r: number; readonly c: number; readonly value: number }
  | { readonly type: 'score'; readonly gained: number; readonly total: number }
  | { readonly type: 'target'; readonly value: number }
  | { readonly type: 'gameover' }
  | { readonly type: 'invalid' };