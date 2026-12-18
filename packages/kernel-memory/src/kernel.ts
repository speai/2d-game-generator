import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type { CommandMemory, ConfigMemory, EventMemory, MemoryStatus, StateMemory } from './types';

export const KERNEL_ID = 'grid-memory';
export const KERNEL_VERSION = '1.0.0';

export const MIN_PAIRS = 4;
export const MAX_PAIRS = 12;
export const DEFAULT_PAIRS = 8;

export function normalizeConfigMemory(config: ConfigMemory | undefined): { pairs: number } {
  const raw = Number(config?.pairs);
  const pairs = Number.isFinite(raw) ? Math.min(MAX_PAIRS, Math.max(MIN_PAIRS, Math.round(raw))) : DEFAULT_PAIRS;
  return { pairs };
}

function createInitialState(seed: number, config: ConfigMemory = {}): StateMemory {
  const { pairs } = normalizeConfigMemory(config);
  const rng = new Rng(seed);
  const deck: number[] = [];
  for (let id = 0; id < pairs; id++) deck.push(id, id);
  const cards = rng.shuffle(deck);
  return {
    pairs,
    cards,
    matched: new Array<boolean>(pairs * 2).fill(false),
    open: [],
    mismatch: false,
    moves: 0,
    status: 'playing',
  };
}

function dispatch(state: StateMemory, command: CommandMemory): StepResult<StateMemory, EventMemory> {
  if (command.type === 'hide') {
    if (!state.mismatch) return { state, events: [{ type: 'invalid' }] };
    return { state: { ...state, open: [], mismatch: false }, events: [{ type: 'hide' }] };
  }

  // flip
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  if (state.mismatch) return { state, events: [{ type: 'invalid' }] }; // must hide the mismatched pair first
  const { index } = command;
  if (!Number.isInteger(index) || index < 0 || index >= state.cards.length) {
    return { state, events: [{ type: 'invalid' }] };
  }
  if (state.matched[index] || state.open.includes(index)) return { state, events: [{ type: 'invalid' }] };
  const card = state.cards[index] as number;

  if (state.open.length === 0) {
    return {
      state: { ...state, open: [index] },
      events: [{ type: 'flip', index, card }],
    };
  }

  // Second card of the attempt.
  const first = state.open[0] as number;
  const moves = state.moves + 1;
  const events: EventMemory[] = [{ type: 'flip', index, card }];
  if (state.cards[first] === card) {
    const matched = state.matched.slice();
    matched[first] = true;
    matched[index] = true;
    events.push({ type: 'match', indices: [first, index] });
    const won = matched.every(Boolean);
    if (won) events.push({ type: 'win' });
    const status: MemoryStatus = won ? 'won' : 'playing';
    return { state: { ...state, matched, open: [], moves, status }, events };
  }

  events.push({ type: 'mismatch', indices: [first, index] });
  return { state: { ...state, open: [first, index], mismatch: true, moves }, events };
}

function checksum(state: StateMemory): string {
  return fnv1a(
    JSON.stringify({
      pairs: state.pairs,
      cards: state.cards.join(','),
      matched: state.matched.map((m) => (m ? '1' : '0')).join(''),
      open: state.open.join(','),
      mismatch: state.mismatch,
      moves: state.moves,
      status: state.status,
    }),
  );
}

export const kernelMemory: GameKernel<StateMemory, CommandMemory, EventMemory, ConfigMemory> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status === 'won',
  score: (state) => state.moves,
  checksum,
};