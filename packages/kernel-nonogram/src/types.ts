export type NonogramSize = 5 | 10 | 15;
export type NonogramPack = 'framed' | 'space';

export interface ConfigNonogram {
  size?: NonogramSize;
  pack?: NonogramPack;
}

export interface ResolvedConfigNonogram {
  size: NonogramSize;
  pack: NonogramPack;
}

/** 0 = empty, 1 = filled, 2 = crossed out. */
export type CellNonogram = 0 | 1 | 2;

export interface StateNonogram {
  size: NonogramSize;
  pack: NonogramPack;
  patternIndex: number;
  patternName: string;
  solution: string[];
  rowClues: number[][];
  colClues: number[][];
  cells: CellNonogram[];
  status: 'playing' | 'won';
  moves: number;
}

export type ActionNonogram =
  | { type: 'fill'; index: number }
  | { type: 'mark'; index: number }
  | { type: 'clear'; index: number };

export type EventNonogram =
  | { type: 'change'; index: number; value: CellNonogram }
  | { type: 'invalid' }
  | { type: 'win'; moves: number };

export interface ResultNonogram {
  state: StateNonogram;
  events: EventNonogram[];
}

export interface PatternNonogram {
  name: string;
  rows: string[];
}