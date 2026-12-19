import { fnv1a, type GameKernel, type StepResult } from '@games/core';
import { BOXPUSH_PACKS } from './levels';
import type {
  CommandBoxPush,
  ConfigBoxPush,
  EventBoxPush,
  HistoryStep,
  LevelBoxPushRaw,
  BoxPushDir,
  BoxPushPackId,
  StateBoxPush,
} from './types';

export const KERNEL_ID = 'grid-box-push';
export const KERNEL_VERSION = '1.0.0';

export const DIR_VECTORS: Record<BoxPushDir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export interface NormalizedConfigBoxPush {
  pack: BoxPushPackId;
  undo: boolean;
}

export function normalizeConfigBoxPush(config: ConfigBoxPush | undefined): NormalizedConfigBoxPush {
  const pack = config?.pack;
  return {
    pack: pack === 'classic' || pack === 'expert' ? pack : 'starter',
    undo: config?.undo !== false,
  };
}

export interface ParsedBoxPush {
  width: number;
  height: number;
  walls: number[];
  goals: number[];
  boxes: number[];
  player: number;
}

/** Parses ASCII rows into flat grid arrays. Throws when the level has no player. */
export function parseBoxPushLevel(raw: LevelBoxPushRaw): ParsedBoxPush {
  const width = raw.rows.reduce((m, row) => Math.max(m, row.length), 0);
  const height = raw.rows.length;
  const walls: number[] = [];
  const goals: number[] = [];
  const boxes: number[] = [];
  let player = -1;
  for (let r = 0; r < height; r++) {
    const row = raw.rows[r] ?? '';
    for (let c = 0; c < width; c++) {
      const ch = row[c] ?? ' ';
      walls.push(ch === '#' ? 1 : 0);
      goals.push(ch === '.' || ch === '*' || ch === '+' ? 1 : 0);
      boxes.push(ch === '$' || ch === '*' ? 1 : 0);
      if (ch === '@' || ch === '+') player = r * width + c;
    }
  }
  if (player < 0) throw new Error('BoxPush level has no player (@)');
  return { width, height, walls, goals, boxes, player };
}

function loadLevel(pack: BoxPushPackId, levelIndex: number): StateBoxPush {
  const levels = BOXPUSH_PACKS[pack].levels;
  const index = ((levelIndex % levels.length) + levels.length) % levels.length;
  const entry = levels[index] as (typeof levels)[number];
  const parsed = parseBoxPushLevel(entry.data);
  return {
    pack,
    levelIndex: index,
    levelCount: levels.length,
    levelId: entry.id,
    levelName: entry.name,
    width: parsed.width,
    height: parsed.height,
    walls: parsed.walls,
    goals: parsed.goals,
    boxes: parsed.boxes,
    player: parsed.player,
    moves: 0,
    pushes: 0,
    history: [],
    status: 'playing',
    canUndo: true,
  };
}

function createInitialState(_seed: number, config: ConfigBoxPush = {}): StateBoxPush {
  const { pack } = normalizeConfigBoxPush(config);
  const base = loadLevel(pack, 0);
  return { ...base, canUndo: normalizeConfigBoxPush(config).undo };
}

function isWon(goals: readonly number[], boxes: readonly number[]): boolean {
  for (let i = 0; i < boxes.length; i++) {
    if (boxes[i] === 1 && goals[i] !== 1) return false;
  }
  return true;
}

function dispatch(state: StateBoxPush, cmd: CommandBoxPush): StepResult<StateBoxPush, EventBoxPush> {
  if (cmd.type === 'restart') {
    const fresh = loadLevel(state.pack, state.levelIndex);
    return { state: { ...fresh, canUndo: state.canUndo }, events: [{ type: 'restart' }] };
  }

  if (cmd.type === 'undo') {
    if (!state.canUndo || state.history.length === 0 || state.status !== 'playing') {
      return { state, events: [{ type: 'invalid' }] };
    }
    const last = state.history[state.history.length - 1] as HistoryStep;
    const boxes = state.boxes.slice();
    if (last.boxFrom >= 0 && last.boxTo >= 0) {
      boxes[last.boxTo] = 0;
      boxes[last.boxFrom] = 1;
    }
    return {
      state: {
        ...state,
        boxes,
        player: last.prevPlayer,
        moves: state.moves - 1,
        pushes: last.boxFrom >= 0 ? state.pushes - 1 : state.pushes,
        history: state.history.slice(0, -1),
      },
      events: [{ type: 'undo' }],
    };
  }

  if (cmd.type !== 'move') return { state, events: [{ type: 'invalid' }] };
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };

  const [vx, vy] = DIR_VECTORS[cmd.dir];
  const { width, height } = state;
  const px = state.player % width;
  const py = Math.floor(state.player / width);
  const nx = px + vx;
  const ny = py + vy;
  if (nx < 0 || nx >= width || ny < 0 || ny >= height) return { state, events: [{ type: 'blocked' }] };
  const next = ny * width + nx;
  if (state.walls[next] === 1) return { state, events: [{ type: 'blocked' }] };

  const boxes = state.boxes.slice();
  let pushed = false;
  let boxFrom = -1;
  let boxTo = -1;
  if (boxes[next] === 1) {
    const bx = nx + vx;
    const by = ny + vy;
    if (bx < 0 || bx >= width || by < 0 || by >= height) return { state, events: [{ type: 'blocked' }] };
    const beyond = by * width + bx;
    if (state.walls[beyond] === 1 || boxes[beyond] === 1) return { state, events: [{ type: 'blocked' }] };
    boxes[next] = 0;
    boxes[beyond] = 1;
    pushed = true;
    boxFrom = next;
    boxTo = beyond;
  }

  const history: HistoryStep[] = [...state.history, { prevPlayer: state.player, boxFrom, boxTo }];
  const won = pushed && isWon(state.goals, boxes);
  const nextState: StateBoxPush = {
    ...state,
    boxes,
    player: next,
    moves: state.moves + 1,
    pushes: state.pushes + (pushed ? 1 : 0),
    history,
    status: won ? 'won' : 'playing',
  };
  const events: EventBoxPush[] = [{ type: 'move', pushed }];
  if (won) events.push({ type: 'win', levelIndex: state.levelIndex, moves: nextState.moves, pushes: nextState.pushes });
  return { state: nextState, events };
}

export const kernelBoxPush: Omit<GameKernel<StateBoxPush, CommandBoxPush, EventBoxPush, ConfigBoxPush>, 'createInitialState'> & {
  createInitialState: (seed: number, config?: ConfigBoxPush) => StateBoxPush;
  loadLevel: typeof loadLevel;
  normalizeConfig: typeof normalizeConfigBoxPush;
  pack: (pack?: BoxPushPackId) => (typeof BOXPUSH_PACKS)[BoxPushPackId];
  parseLevel: typeof parseBoxPushLevel;
} = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state: StateBoxPush) => state.status === 'won',
  score: (state: StateBoxPush) => state.moves,
  checksum: (state: StateBoxPush) => fnv1a(JSON.stringify(state)),
  loadLevel,
  normalizeConfig: normalizeConfigBoxPush,
  pack: (pack: BoxPushPackId = 'starter') => BOXPUSH_PACKS[pack],
  parseLevel: parseBoxPushLevel,
};