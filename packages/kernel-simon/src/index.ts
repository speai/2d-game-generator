import { Rng } from '@games/core';

export type SimonTimbre = 'wood' | 'glass' | 'bubble';
export type SimonPace = 'calm' | 'brisk';

export const SIMON_PADS = 4;

export interface ConfigSimon {
  timbre: SimonTimbre;
  pace: SimonPace;
}

export type SimonPhase = 'show' | 'input' | 'over';

export interface StateSimon {
  config: ConfigSimon;
  rngState: number;
  sequence: number[];
  index: number;
  score: number;
  phase: SimonPhase;
}

export type SimonEvent =
  | { type: 'hit'; pad: number; index: number; length: number }
  | { type: 'cleared'; score: number; nextLength: number }
  | { type: 'wrong'; expected: number; got: number; score: number };

export type SimonCommand = { type: 'ready' } | { type: 'input'; pad: number };

export interface SimonStep {
  state: StateSimon;
  events: SimonEvent[];
}

const TIMBRES: readonly SimonTimbre[] = ['wood', 'glass', 'bubble'];
const PACES: readonly SimonPace[] = ['calm', 'brisk'];

export function normalizeConfigSimon(raw?: { timbre?: unknown; pace?: unknown } | null): ConfigSimon {
  const timbre: SimonTimbre = TIMBRES.includes(raw?.timbre as SimonTimbre) ? (raw?.timbre as SimonTimbre) : 'wood';
  const pace: SimonPace = PACES.includes(raw?.pace as SimonPace) ? (raw?.pace as SimonPace) : 'calm';
  return { timbre, pace };
}

/** Milliseconds between highlighted pads while the sequence is shown. */
export function simonSpeedMs(config: ConfigSimon): number {
  return config.pace === 'brisk' ? 420 : 640;
}

export function simonLitMs(config: ConfigSimon): number {
  return config.pace === 'brisk' ? 260 : 380;
}

function drawPad(rng: Rng): number {
  return rng.int(0, SIMON_PADS);
}

export function createStateSimon(seed: number, rawConfig?: { timbre?: unknown; pace?: unknown } | null): StateSimon {
  const config = normalizeConfigSimon(rawConfig);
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

export function dispatchSimon(state: StateSimon, command: SimonCommand): SimonStep {
  if (state.phase === 'over') return { state, events: [] };
  if (command.type === 'ready') {
    if (state.phase !== 'show') return { state, events: [] };
    return { state: { ...state, phase: 'input', index: 0 }, events: [] };
  }
  if (state.phase !== 'input') return { state, events: [] };
  const pad = command.pad;
  if (!Number.isInteger(pad) || pad < 0 || pad >= SIMON_PADS) return { state, events: [] };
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