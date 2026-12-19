export type BoxPushPackId = 'starter' | 'classic' | 'expert';
export type BoxPushDir = 'up' | 'down' | 'left' | 'right';
export type BoxPushStatus = 'playing' | 'won';

export interface ConfigBoxPush {
  pack?: BoxPushPackId;
  /** Allow taking moves back (default true). */
  undo?: boolean;
}

export interface LevelBoxPushRaw {
  readonly rows: readonly string[];
}

export interface HistoryStep {
  /** Player index before the move. */
  readonly prevPlayer: number;
  /** Box origin index, or -1 when the move did not push. */
  readonly boxFrom: number;
  /** Box destination index, or -1 when the move did not push. */
  readonly boxTo: number;
}

export interface StateBoxPush {
  readonly pack: BoxPushPackId;
  readonly levelIndex: number;
  readonly levelCount: number;
  readonly levelId: string;
  readonly levelName: string;
  readonly width: number;
  readonly height: number;
  /** 1 = wall, 0 = floor. */
  readonly walls: readonly number[];
  /** 1 = goal, 0 = not. */
  readonly goals: readonly number[];
  /** 1 = box, 0 = empty. */
  readonly boxes: readonly number[];
  readonly player: number;
  readonly moves: number;
  readonly pushes: number;
  readonly history: readonly HistoryStep[];
  readonly status: BoxPushStatus;
  readonly canUndo: boolean;
}

export type CommandBoxPush =
  | { readonly type: 'move'; readonly dir: BoxPushDir }
  | { readonly type: 'undo' }
  | { readonly type: 'restart' };

export type EventBoxPush =
  | { readonly type: 'move'; readonly pushed: boolean }
  | { readonly type: 'blocked' }
  | { readonly type: 'undo' }
  | { readonly type: 'restart' }
  | { readonly type: 'win'; readonly levelIndex: number; readonly moves: number; readonly pushes: number }
  | { readonly type: 'invalid' };