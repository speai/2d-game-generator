import { Rng } from '@games/core';

export type MemoryTimbre = 'wood' | 'glass' | 'bubble';
export type MemoryPace = 'calm' | 'brisk';

export const MEMORY_PADS = 4;

export interface ConfigMemory {
  timbre: MemoryTimbre;
  pace: MemoryPace;
}

export type MemoryPhase = 'show' | 'input' | 'over';

export interface StateMemory {
  config: ConfigMemory;
  rngState: number;
  sequence: number[];
  index: number;
  score: number;
  phase: MemoryPhase;
}

export type MemoryEvent =
  | { type: 'hit'; pad: number; index: number; length: number }
  | { type: 'cleared'; score: number; nextLength: number }
  | { type: 'wrong'; expected: number; got: number; score: number };

export type MemoryCommand = { type: 'ready' } | { type: 'input'; pad: number };

export interface MemoryStep {
  state: StateMemory;
  events: MemoryEvent[];
}

const TIMBRES: readonly MemoryTimbre[] = ['wood', 'glass', 'bubble'];
const PACES: readonly MemoryPace[] = ['calm', 'brisk'];

export function normalizeConfigMemory(raw?: { timbre?: unknown; pace?: unknown } | null): ConfigMemory {
  const timbre: MemoryTimbre = TIMBRES.includes(raw?.timbre as MemoryTimbre) ? (raw?.timbre as MemoryTimbre) : 'wood';
  const pace: MemoryPace = PACES.includes(raw?.pace as MemoryPace) ? (raw?.pace as MemoryPace) : 'calm';
  return { timbre, pace };
}

/** Milliseconds between highlighted pads while the sequence is shown. */
export function memorySpeedMs(config: ConfigMemory): number {
  return config.pace === 'brisk' ? 420 : 640;
}

export function memoryLitMs(config: ConfigMemory): number {
  return config.pace === 'brisk' ? 260 : 380;
}

function drawPad(rng: Rng): number {
  return rng.int(0, MEMORY_PADS);
}

export function createStateMemory(seed: number, rawConfig?: { timbre?: unknown; pace?: unknown } | null): StateMemory {
  const config = normalizeConfigMemory(rawConfig);
  const rng = new Rng(seed);
  const sequence: number[] = [drawPad(rng), drawPad(rng)];
  return {
    config,
    rngState: rng.state,
    sequence,
    index: 0,
    score: 0,
    phase: 'show',
  };
}

export function dispatchMemory(state: StateMemory, command: MemoryCommand): MemoryStep {
  if (state.phase === 'over') return { state, events: [] };
  if (command.type === 'ready') {
    if (state.phase !== 'show') return { state, events: [] };
    return { state: { ...state, phase: 'input', index: 0 }, events: [] };
  }
  if (state.phase !== 'input') return { state, events: [] };
  const pad = command.pad;
  if (!Number.isInteger(pad) || pad < 0 || pad >= MEMORY_PADS) return { state, events: [] };
  const expected = state.sequence[state.index];
  if (expected === undefined) return { state, events: [] };
  if (pad !== expected) {
    return {
      state: { ...state, phase: 'over' },
      events: [{ type: 'wrong', expected, got: pad, score: state.score }],
    };
  }
  const nextIndex = state.index + 1;
  if (nextIndex < state.sequence.length) {
    return {
      state: { ...state, index: nextIndex },
      events: [{ type: 'hit', pad, index: nextIndex, length: state.sequence.length }],
    };
  }
  const rng = new Rng(state.rngState);
  const nextPad = drawPad(rng);
  const sequence = [...state.sequence, nextPad];
  return {
    state: {
      ...state,
      rngState: rng.state,
      sequence,
      index: 0,
      score: state.score + 1,
      phase: 'show',
    },
    events: [{ type: 'cleared', score: state.score + 1, nextLength: sequence.length }],
  };
}