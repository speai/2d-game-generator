export type SlideSize = 3 | 4 | 5;
export type SlideLimit = 'relaxed' | 'strict';

export interface ConfigSlide {
  size?: SlideSize;
  limit?: SlideLimit;
}

export interface ResolvedConfigSlide {
  size: SlideSize;
  limit: SlideLimit;
}

export interface SlideBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SlideMove {
  id: string;
  dx: number;
  dy: number;
}

export interface SlideLayout {
  size: SlideSize;
  w: number;
  h: number;
  exitCol: number;
  blocks: SlideBlock[];
  /** One verified move sequence that frees the main block (solvability proof). */
  solution: SlideMove[];
}

export interface StateSlide {
  size: SlideSize;
  limit: SlideLimit;
  w: number;
  h: number;
  exitCol: number;
  blocks: SlideBlock[];
  initial: SlideBlock[];
  moves: number;
  par: number;
  maxMoves: number;
  history: SlideBlock[][];
  status: 'playing' | 'won' | 'lost';
}

export type ActionSlide =
  | { type: 'move'; id: string; dx: number; dy: number }
  | { type: 'undo' }
  | { type: 'reset' };

export type EventSlide =
  | { type: 'move'; id: string; dx: number; dy: number }
  | { type: 'invalid' }
  | { type: 'win'; moves: number }
  | { type: 'lost'; moves: number }
  | { type: 'undo' }
  | { type: 'reset' };

export interface ResultSlide {
  state: StateSlide;
  events: EventSlide[];
}