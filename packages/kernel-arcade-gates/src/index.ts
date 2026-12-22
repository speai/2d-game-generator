import { createRng } from '@games/drill';

export type GatesStage = 'novice' | 'skilled' | 'master';
export type GatesStart = '1' | '10';

export const GATES_STAGE_LABEL: Record<GatesStage, string> = {
  novice: '新手',
  skilled: '进阶',
  master: '大师',
};

export const GATES_START_LABEL: Record<GatesStart, string> = {
  '1': '1 人',
  '10': '10 人',
};

/** Logical track: y runs 0 (spawn line, top) → 100 (bottom). */
export const GATES_TRACK = 100;
/** Where the runner waits for gates, in logical y. */
export const GATES_PLAYER_Y = 86;
/** Where new gates appear. */
export const GATES_SPAWN_Y = 6;
/** Distance between two consecutive gates. */
export const GATES_GAP = 48;
/** Gates in one run. */
export const GATES_COUNT = 10;
/** Pause between the last gate and the finish line. */
export const GATES_FINISH_DELAY_MS = 1200;
/** Crowd cap to keep the arithmetic sane. */
export const GATES_CROWD_CAP = 9999;
export const GATES_DEFAULT_SEED = 20261222;

/** Scroll speed in logical units per second. */
export const GATES_SPEED: Record<GatesStage, number> = {
  novice: 16,
  skilled: 20,
  master: 24,
};

export interface GatesConfig {
  stage: GatesStage;
  start: GatesStart;
}

export function normalizeConfigArcadeGates(raw: unknown): GatesConfig {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const stage: GatesStage = g.stage === 'skilled' || g.stage === 'master' ? g.stage : 'novice';
  const start: GatesStart = g.start === '10' ? '10' : '1';
  return { stage, start };
}

export type GatesOpKind = 'add' | 'sub' | 'mul' | 'div';

export interface GatesOp {
  kind: GatesOpKind;
  value: number;
  /** Display text such as "+3", "×2", "−2", "÷2". */
  label: string;
}

export function gateOpLabel(kind: GatesOpKind, value: number): string {
  if (kind === 'add') return `+${value}`;
  if (kind === 'sub') return `−${value}`;
  if (kind === 'mul') return `×${value}`;
  return `÷${value}`;
}

export function makeGateOp(kind: GatesOpKind, value: number): GatesOp {
  return { kind, value, label: gateOpLabel(kind, value) };
}

/** Apply one door to the crowd. Never goes below 0, never above the cap. */
export function applyGateOp(crowd: number, op: GatesOp): number {
  const before = Math.max(0, Math.floor(Number(crowd) || 0));
  let out = before;
  if (op.kind === 'add') out = before + op.value;
  else if (op.kind === 'sub') out = Math.max(0, before - op.value);
  else if (op.kind === 'mul') out = before * op.value;
  else out = op.value > 0 ? Math.floor(before / op.value) : before;
  return Math.max(0, Math.min(GATES_CROWD_CAP, out));
}

function randIntFrom(rng: () => number, min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** One weighted roll for a door operation, tuned per stage. */
export function rollGateOp(rng: () => number, stage: GatesStage): GatesOp {
  const roll = rng();
  if (stage === 'novice') {
    if (roll < 0.6) return makeGateOp('add', randIntFrom(rng, 1, 5));
    if (roll < 0.8) return makeGateOp('mul', 2);
    return makeGateOp('sub', randIntFrom(rng, 1, 3));
  }
  if (stage === 'skilled') {
    if (roll < 0.45) return makeGateOp('add', randIntFrom(rng, 2, 7));
    if (roll < 0.7) return makeGateOp('mul', rng() < 0.55 ? 2 : 3);
    if (roll < 0.9) return makeGateOp('sub', randIntFrom(rng, 1, 4));
    return makeGateOp('div', 2);
  }
  if (roll < 0.4) return makeGateOp('add', randIntFrom(rng, 3, 9));
  if (roll < 0.7) return makeGateOp('mul', randIntFrom(rng, 2, 4));
  if (roll < 0.9) return makeGateOp('sub', randIntFrom(rng, 2, 6));
  return makeGateOp('div', rng() < 0.5 ? 2 : 3);
}

function rollGatePair(rng: () => number, stage: GatesStage): { left: GatesOp; right: GatesOp } {
  const left = rollGateOp(rng, stage);
  let right = rollGateOp(rng, stage);
  for (let i = 0; i < 8 && right.label === left.label; i += 1) {
    right = rollGateOp(rng, stage);
  }
  if (right.label === left.label) {
    right = makeGateOp('add', left.kind === 'add' && left.value === 1 ? 2 : 1);
    if (right.label === left.label) right = makeGateOp('add', 3);
  }
  return { left, right };
}

export interface GatesGate {
  id: number;
  y: number;
  left: GatesOp;
  right: GatesOp;
}

export type GatesEvent = '' | 'gate' | 'wipe' | 'finish' | 'reset';
export type GatesEndedReason = '' | 'finish' | 'wiped';

export interface StateArcadeGates {
  stage: GatesStage;
  start: GatesStart;
  seed: number;
  rngState: number;
  status: 'playing' | 'done' | 'over';
  endedReason: GatesEndedReason;
  elapsedMs: number;
  crowd: number;
  startCrowd: number;
  maxCrowd: number;
  score: number;
  lane: 0 | 1;
  laneMoves: number;
  gates: GatesGate[];
  gatesSpawned: number;
  gatesPassed: number;
  nextGateId: number;
  nextSpawnDist: number;
  finishMs: number;
  lastEvent: GatesEvent;
  lastGateId: number;
  lastPicked: '' | 'left' | 'right';
  lastPickedLabel: string;
  lastOtherLabel: string;
  lastCrowdBefore: number;
  lastCrowdAfter: number;
  lastCrowdDelta: number;
}

export type ActionArcadeGates =
  | { type: 'move'; lane: 0 | 1 }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultArcadeGates {
  state: StateArcadeGates;
  events: string[];
}

function stepSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
}

const DEFAULT_SEED = GATES_DEFAULT_SEED;

export function createStateArcadeGates(raw?: unknown, seed: number = DEFAULT_SEED): StateArcadeGates {
  const cfg = normalizeConfigArcadeGates(raw);
  const seedOut = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : DEFAULT_SEED;
  let rngState = stepSeed(seedOut);
  const rng = createRng(rngState);
  const first = rollGatePair(rng, cfg.stage);
  rngState = stepSeed(rngState);
  const startCrowd = cfg.start === '10' ? 10 : 1;
  return {
    stage: cfg.stage,
    start: cfg.start,
    seed: seedOut,
    rngState,
    status: 'playing',
    endedReason: '',
    elapsedMs: 0,
    crowd: startCrowd,
    startCrowd,
    maxCrowd: startCrowd,
    score: startCrowd,
    lane: 0,
    laneMoves: 0,
    gates: [{ id: 1, y: GATES_SPAWN_Y, left: first.left, right: first.right }],
    gatesSpawned: 1,
    gatesPassed: 0,
    nextGateId: 2,
    nextSpawnDist: GATES_GAP,
    finishMs: 0,
    lastEvent: '',
    lastGateId: 0,
    lastPicked: '',
    lastPickedLabel: '',
    lastOtherLabel: '',
    lastCrowdBefore: 0,
    lastCrowdAfter: 0,
    lastCrowdDelta: 0,
  };
}

function moveAction(state: StateArcadeGates, lane: number): ResultArcadeGates {
  if (state.status !== 'playing') return { state, events: [] };
  if (lane !== 0 && lane !== 1) return { state, events: [] };
  if (lane === state.lane) return { state, events: [] };
  return { state: { ...state, lane, laneMoves: state.laneMoves + 1 }, events: ['move'] };
}

function tickAction(state: StateArcadeGates, rawMs: number): ResultArcadeGates {
  const ms = Math.max(0, Math.floor(Number(rawMs) || 0));
  if (!ms || state.status !== 'playing') return { state, events: [] };
  const events: string[] = [];
  const speed = GATES_SPEED[state.stage];
  const dt = ms / 1000;
  const elapsedMs = state.elapsedMs + ms;
  const gates = state.gates.map((g) => ({ ...g, y: g.y + speed * dt }));
  let { rngState, gatesSpawned, nextGateId, nextSpawnDist } = state;

  // Spawn the next gate once the previous one has travelled one gap.
  if (gatesSpawned < GATES_COUNT) {
    nextSpawnDist -= speed * dt;
    if (nextSpawnDist <= 0) {
      const rng = createRng(rngState);
      const pair = rollGatePair(rng, state.stage);
      rngState = stepSeed(rngState);
      gates.push({
        id: nextGateId,
        y: GATES_SPAWN_Y + nextSpawnDist,
        left: pair.left,
        right: pair.right,
      });
      nextGateId += 1;
      gatesSpawned += 1;
      nextSpawnDist += GATES_GAP;
    }
  }

  let crowd = state.crowd;
  let maxCrowd = state.maxCrowd;
  let gatesPassed = state.gatesPassed;
  let finishMs = state.finishMs;
  let status: StateArcadeGates['status'] = state.status;
  let endedReason: GatesEndedReason = state.endedReason;
  let lastEvent: GatesEvent = state.lastEvent;
  let lastGateId = state.lastGateId;
  let lastPicked: '' | 'left' | 'right' = state.lastPicked;
  let lastPickedLabel = state.lastPickedLabel;
  let lastOtherLabel = state.lastOtherLabel;
  let lastCrowdBefore = state.lastCrowdBefore;
  let lastCrowdAfter = state.lastCrowdAfter;
  let lastCrowdDelta = state.lastCrowdDelta;

  // Gates cross the runner in spawn order (FIFO).
  while (gates.length > 0 && (gates[0] as GatesGate).y >= GATES_PLAYER_Y) {
    const gate = gates.shift() as GatesGate;
    const side: 'left' | 'right' = state.lane === 0 ? 'left' : 'right';
    const op = side === 'left' ? gate.left : gate.right;
    const other = side === 'left' ? gate.right : gate.left;
    const before = crowd;
    crowd = applyGateOp(before, op);
    maxCrowd = Math.max(maxCrowd, crowd);
    gatesPassed += 1;
    lastGateId = gate.id;
    lastPicked = side;
    lastPickedLabel = op.label;
    lastOtherLabel = other.label;
    lastCrowdBefore = before;
    lastCrowdAfter = crowd;
    lastCrowdDelta = crowd - before;
    lastEvent = 'gate';
    events.push('gate');
    if (crowd <= 0) {
      status = 'over';
      endedReason = 'wiped';
      lastEvent = 'wipe';
      events.push('wipe');
      break;
    }
    if (gatesPassed >= GATES_COUNT) {
      finishMs = GATES_FINISH_DELAY_MS;
      break;
    }
  }

  if (status === 'playing' && finishMs > 0) {
    finishMs = Math.max(0, finishMs - ms);
    if (finishMs === 0) {
      status = 'done';
      endedReason = 'finish';
      lastEvent = 'finish';
      events.push('finish');
    }
  }

  return {
    state: {
      ...state,
      status,
      endedReason,
      elapsedMs,
      crowd,
      maxCrowd,
      score: crowd,
      gates,
      gatesSpawned,
      gatesPassed,
      nextGateId,
      nextSpawnDist,
      finishMs,
      rngState,
      lastEvent,
      lastGateId,
      lastPicked,
      lastPickedLabel,
      lastOtherLabel,
      lastCrowdBefore,
      lastCrowdAfter,
      lastCrowdDelta,
    },
    events,
  };
}

export function dispatchArcadeGates(state: StateArcadeGates, action: ActionArcadeGates): ResultArcadeGates {
  if (action.type === 'reset') {
    return {
      state: { ...createStateArcadeGates({ stage: state.stage, start: state.start }, state.seed), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (action.type === 'move') return moveAction(state, action.lane);
  if (action.type === 'tick') return tickAction(state, action.ms);
  return { state, events: [] };
}

export function arcadeGatesSignature(state: Pick<StateArcadeGates, 'stage' | 'start'>): string {
  return `${state.stage}:${state.start}`;
}