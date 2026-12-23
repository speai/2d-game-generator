/**
 * @games/kernel-arcade-racer — 极速车道内核
 *
 * 三车道俯视无尽高速：自动加速，左右连续变道，氮气冲刺，躲车流、
 * 擦车（near miss）加连击、吃金币补氮气，三颗心撞完结束。
 * 三条主题赛道 × 两辆手感不同的车 × 两档难度 = 12 种组合，
 * 纯函数状态机、零 DOM，随机只走 rngState，固定小步长保证确定性。
 */
import { approach, clamp, integrateSpeed } from '@games/motion';

export type RacerTrack = 'city' | 'coast' | 'night';
export type RacerCar = 'hatch' | 'muscle';
export type RacerDifficulty = 'normal' | 'hard';
export type RacerStatus = 'playing' | 'done';

export interface ConfigRacer {
  track: RacerTrack;
  car: RacerCar;
  difficulty: RacerDifficulty;
}

export interface RacerTrackSpec {
  id: RacerTrack;
  name: string;
  subtitle: string;
  gapMul: number;
  coinChance: number;
  seed: number;
}

export interface RacerCarSpec {
  id: RacerCar;
  name: string;
  subtitle: string;
  maxSpeed: number;
  accel: number;
  brake: number;
  steerSpeed: number;
  steerAccel: number;
  width: number;
  height: number;
}

export interface RacerDifficultySpec {
  id: RacerDifficulty;
  name: string;
  hint: string;
  speedMul: number;
  gapMul: number;
  hearts: number;
  scoreMul: number;
}

export interface RacerTraffic {
  id: number;
  lane: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'car' | 'truck';
  tint: number;
  nearMissed: boolean;
}

export interface RacerPickup {
  id: number;
  kind: 'coin' | 'heart';
  x: number;
  y: number;
  taken: boolean;
}

export interface StateRacer {
  seed: number;
  rngState: number;
  track: RacerTrack;
  car: RacerCar;
  difficulty: RacerDifficulty;
  status: RacerStatus;
  endedReason: string;
  odometer: number;
  distanceM: number;
  speed: number;
  maxSpeedReached: number;
  playerX: number;
  playerVx: number;
  nitro: number;
  nitroActive: boolean;
  health: number;
  maxHealth: number;
  invulnMs: number;
  score: number;
  scoreAcc: number;
  coins: number;
  nearMisses: number;
  combo: number;
  bestCombo: number;
  comboTimerMs: number;
  nextSpawnPx: number;
  traffic: RacerTraffic[];
  pickups: RacerPickup[];
  nextId: number;
  timeMs: number;
  lastEvent: string;
  lastPoints: number;
  lastChipX: number;
  lastChipY: number;
}

export type RacerCommand = { type: 'tick'; ms: number; steer?: number; nitro?: boolean };

export type RacerEvent =
  | { type: 'near-miss'; id: number; points: number; combo: number; x: number; y: number }
  | { type: 'coin'; id: number; points: number; x: number; y: number }
  | { type: 'heart'; id: number; x: number; y: number }
  | { type: 'crash'; id: number; x: number; y: number; health: number }
  | { type: 'nitro'; active: boolean }
  | { type: 'done'; score: number; distanceM: number; coins: number; nearMisses: number }
  | { type: 'invalid'; reason: string };

export interface RacerResult {
  state: StateRacer;
  events: RacerEvent[];
}

export interface RacerSummary {
  score: number;
  distanceM: number;
  coins: number;
  nearMisses: number;
  bestCombo: number;
  maxSpeed: number;
  health: number;
  timeMs: number;
}

export const RACER_STAGE_W = 360;
export const RACER_STAGE_H = 640;
export const RACER_ROAD_LEFT = 34;
export const RACER_ROAD_RIGHT = 326;
export const RACER_LANES: readonly number[] = [88, 180, 272];
export const RACER_PLAYER_Y = 492;
export const RACER_MAX_NITRO = 1;

export const RACER_TRACKS: Record<RacerTrack, RacerTrackSpec> = {
  city: { id: 'city', name: '晨光街道', subtitle: '楼影与路灯 · 均衡车流', gapMul: 1, coinChance: 0.55, seed: 2101 },
  coast: { id: 'coast', name: '海岸公路', subtitle: '海风与棕榈 · 车距更松', gapMul: 1.12, coinChance: 0.62, seed: 2207 },
  night: { id: 'night', name: '霓虹夜路', subtitle: '灯带与车灯 · 车流更密', gapMul: 0.9, coinChance: 0.52, seed: 2311 },
};

export const RACER_CARS: Record<RacerCar, RacerCarSpec> = {
  hatch: {
    id: 'hatch',
    name: '小钢炮',
    subtitle: '转向灵巧 · 起步轻快',
    maxSpeed: 246,
    accel: 165,
    brake: 220,
    steerSpeed: 260,
    steerAccel: 1800,
    width: 28,
    height: 46,
  },
  muscle: {
    id: 'muscle',
    name: '肌肉车',
    subtitle: '极速更高 · 转向沉稳',
    maxSpeed: 276,
    accel: 142,
    brake: 190,
    steerSpeed: 212,
    steerAccel: 1420,
    width: 32,
    height: 50,
  },
};

export const RACER_DIFFS: Record<RacerDifficulty, RacerDifficultySpec> = {
  normal: {
    id: 'normal',
    name: '畅行',
    hint: '3 颗心 · 标准车流 · 氮气更耐用',
    speedMul: 1,
    gapMul: 1,
    hearts: 3,
    scoreMul: 1,
  },
  hard: {
    id: 'hard',
    name: '极速',
    hint: '3 颗心 · 更快更密 · 得分 ×1.3',
    speedMul: 1.12,
    gapMul: 0.85,
    hearts: 3,
    scoreMul: 1.3,
  },
};

const TRACK_IDS: readonly RacerTrack[] = ['city', 'coast', 'night'];
const CAR_IDS: readonly RacerCar[] = ['hatch', 'muscle'];
const DIFF_IDS: readonly RacerDifficulty[] = ['normal', 'hard'];

export function normalizeConfigRacer(
  raw?: { track?: unknown; car?: unknown; difficulty?: unknown } | null,
): ConfigRacer {
  const track =
    typeof raw?.track === 'string' && (TRACK_IDS as readonly string[]).includes(raw.track)
      ? (raw.track as RacerTrack)
      : 'city';
  const car =
    typeof raw?.car === 'string' && (CAR_IDS as readonly string[]).includes(raw.car) ? (raw.car as RacerCar) : 'hatch';
  const difficulty =
    typeof raw?.difficulty === 'string' && (DIFF_IDS as readonly string[]).includes(raw.difficulty)
      ? (raw.difficulty as RacerDifficulty)
      : 'normal';
  return { track, car, difficulty };
}

export function racerSignature(state: Pick<StateRacer, 'track' | 'car' | 'difficulty'>): string {
  return `${state.track}:${state.car}:${state.difficulty}`;
}

function nextRand(state: StateRacer): number {
  let a = (state.rngState >>> 0) || 1;
  a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
  state.rngState = a;
  return a / 4294967296;
}

function hashText(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function racerTopSpeed(state: Pick<StateRacer, 'car' | 'difficulty'>): number {
  return RACER_CARS[state.car].maxSpeed * RACER_DIFFS[state.difficulty].speedMul;
}

export function createStateRacer(seed: number, raw?: Partial<ConfigRacer> | null): StateRacer {
  const cfg = normalizeConfigRacer(raw);
  const track = RACER_TRACKS[cfg.track];
  const diff = RACER_DIFFS[cfg.difficulty];
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ track.seed ^ hashText(`${cfg.car}:${cfg.difficulty}`)) >>> 0;
  return {
    seed: baseSeed,
    rngState: baseSeed || 1,
    track: cfg.track,
    car: cfg.car,
    difficulty: cfg.difficulty,
    status: 'playing',
    endedReason: '',
    odometer: 0,
    distanceM: 0,
    speed: 128,
    maxSpeedReached: 128,
    playerX: RACER_LANES[1] as number,
    playerVx: 0,
    nitro: 0.5,
    nitroActive: false,
    health: diff.hearts,
    maxHealth: diff.hearts,
    invulnMs: 0,
    score: 0,
    scoreAcc: 0,
    coins: 0,
    nearMisses: 0,
    combo: 0,
    bestCombo: 0,
    comboTimerMs: 0,
    nextSpawnPx: 420,
    traffic: [],
    pickups: [],
    nextId: 1,
    timeMs: 0,
    lastEvent: '',
    lastPoints: 0,
    lastChipX: 0,
    lastChipY: 0,
  };
}

function playerHalfWidth(state: StateRacer): number {
  return RACER_CARS[state.car].width / 2;
}

function spawnTraffic(state: StateRacer): void {
  const blocked = new Set(state.traffic.filter((t) => t.y < 150).map((t) => t.lane));
  const free = [0, 1, 2].filter((lane) => !blocked.has(lane));
  if (free.length === 0) return;
  const lane = free[Math.floor(nextRand(state) * free.length)] ?? 1;
  const truck = nextRand(state) < 0.22;
  const x = (RACER_LANES[lane] as number) + Math.round((nextRand(state) - 0.5) * 10);
  const y = -58 - nextRand(state) * 46;
  state.traffic.push({
    id: state.nextId++,
    lane,
    x: clamp(x, RACER_ROAD_LEFT + 22, RACER_ROAD_RIGHT - 22),
    y,
    w: truck ? 38 : 30,
    h: truck ? 66 : 48,
    kind: truck ? 'truck' : 'car',
    tint: Math.floor(nextRand(state) * 6),
    nearMissed: false,
  });
}

function spawnPickup(state: StateRacer): void {
  const track = RACER_TRACKS[state.track];
  const lane = Math.floor(nextRand(state) * 3) % 3;
  const wantHeart = state.health < state.maxHealth && nextRand(state) < 0.1;
  const kind: RacerPickup['kind'] = wantHeart ? 'heart' : 'coin';
  if (kind === 'coin' && nextRand(state) > track.coinChance + 0.2) return;
  state.pickups.push({
    id: state.nextId++,
    kind,
    x: RACER_LANES[lane] as number,
    y: -30 - nextRand(state) * 40,
    taken: false,
  });
}

function effectiveGap(state: StateRacer): number {
  const track = RACER_TRACKS[state.track];
  const diff = RACER_DIFFS[state.difficulty];
  return (330 + nextRand(state) * 130) * track.gapMul * diff.gapMul;
}

function addComboPoint(state: StateRacer, base: number): number {
  const mult = 1 + Math.min(2, Math.max(0, state.combo - 1) * 0.15);
  const pts = Math.round(base * Math.round(mult * 100) / 100 * RACER_DIFFS[state.difficulty].scoreMul);
  state.score += pts;
  state.lastPoints = pts;
  return pts;
}

function stepTick(state: StateRacer, ms: number, steerRaw: number, nitroRaw: boolean, events: RacerEvent[]): StateRacer {
  let next: StateRacer = { ...state, traffic: state.traffic.slice(), pickups: state.pickups.slice() };
  let remaining = ms;
  while (remaining > 1e-6 && next.status === 'playing') {
    const dtMs = Math.min(remaining, 1000 / 60);
    remaining -= dtMs;
    const dt = dtMs / 1000;
    const car = RACER_CARS[next.car];
    next.timeMs += dtMs;

    if (next.invulnMs > 0) next.invulnMs = Math.max(0, next.invulnMs - dtMs);

    // --- speed & nitro ---
    const canNitro = nitroRaw && next.nitro > 0.02;
    if (canNitro !== next.nitroActive) {
      next.nitroActive = canNitro;
      events.push({ type: 'nitro', active: canNitro });
    }
    const top = racerTopSpeed(next);
    const cruise = top * Math.min(1, 0.62 + next.distanceM / 2600);
    const targetSpeed = next.nitroActive ? top * 1.32 : cruise;
    if (next.nitroActive) {
      next.nitro = Math.max(0, next.nitro - 0.34 * dt);
      if (next.nitro <= 0) {
        next.nitroActive = false;
        events.push({ type: 'nitro', active: false });
      }
    }
    const delta = targetSpeed >= next.speed ? car.accel * (next.nitroActive ? 1.9 : 1) : -car.brake;
    next.speed = integrateSpeed(next.speed, delta, dtMs, 0, top * 1.32);
    next.maxSpeedReached = Math.max(next.maxSpeedReached, next.speed);

    const adv = next.speed * dt;
    next.odometer += adv;
    next.scoreAcc += adv / 12;
    if (next.scoreAcc >= 1) {
      const whole = Math.floor(next.scoreAcc);
      next.score += whole;
      next.scoreAcc -= whole;
    }
    next.distanceM = next.odometer / 10;

    // --- steering ---
    const steer = clamp(steerRaw, -1, 1);
    next.playerVx = approach(next.playerVx, steer * car.steerSpeed, car.steerAccel * dt);
    next.playerX = clamp(
      next.playerX + next.playerVx * dt,
      RACER_ROAD_LEFT + playerHalfWidth(next) + 4,
      RACER_ROAD_RIGHT - playerHalfWidth(next) - 4,
    );
    if (steer === 0 && Math.abs(next.playerVx) < 2) next.playerVx = 0;

    if (next.comboTimerMs > 0) {
      next.comboTimerMs = Math.max(0, next.comboTimerMs - dtMs);
      if (next.comboTimerMs === 0) next.combo = 0;
    }

    // --- traffic movement & interactions ---
    const playerTop = RACER_PLAYER_Y - car.height / 2;
    const playerBottom = RACER_PLAYER_Y + car.height / 2;
    const playerLeft = next.playerX - car.width / 2;
    const playerRight = next.playerX + car.width / 2;
    const survivors: RacerTraffic[] = [];

    for (const t of next.traffic) {
      const mov = { ...t, y: t.y + adv };
      const tLeft = mov.x - mov.w / 2;
      const tRight = mov.x + mov.w / 2;
      const tTop = mov.y - mov.h / 2;
      const tBottom = mov.y + mov.h / 2;
      const overlapX = playerLeft < tRight && playerRight > tLeft;
      const overlapY = playerTop < tBottom && playerBottom > tTop;

      if (overlapX && overlapY) {
        if (next.invulnMs <= 0) {
          next.health -= 1;
          next.invulnMs = 1300;
          next.combo = 0;
          next.comboTimerMs = 0;
          next.speed *= 0.62;
          events.push({ type: 'crash', id: mov.id, x: mov.x, y: (tTop + playerTop) / 2, health: next.health });
          next.lastEvent = 'crash';
          if (next.health <= 0) {
            next.status = 'done';
            next.endedReason = 'crash';
            next.lastEvent = 'done';
            events.push({
              type: 'done',
              score: next.score,
              distanceM: Math.round(next.distanceM),
              coins: next.coins,
              nearMisses: next.nearMisses,
            });
          }
        }
        // Knock the car past the player so a single car never eats multiple hearts.
        mov.y = Math.max(mov.y, RACER_PLAYER_Y + car.height / 2 + mov.h / 2);
        mov.nearMissed = true;
      } else if (!mov.nearMissed && !overlapX && mov.y >= RACER_PLAYER_Y) {
        // The traffic car just passed our row without touching: evaluate a close shave once.
        mov.nearMissed = true;
        const gapX = Math.max(tLeft - playerRight, playerLeft - tRight);
        if (gapX >= 0 && gapX < 38 && next.invulnMs <= 0) {
          next.nearMisses += 1;
          next.combo += 1;
          next.bestCombo = Math.max(next.bestCombo, next.combo);
          next.comboTimerMs = 2600;
          const pts = addComboPoint(next, 40);
          next.nitro = Math.min(RACER_MAX_NITRO, next.nitro + 0.12);
          next.lastEvent = 'near-miss';
          next.lastChipX = mov.x;
          next.lastChipY = RACER_PLAYER_Y - 46;
          events.push({ type: 'near-miss', id: mov.id, points: pts, combo: next.combo, x: mov.x, y: RACER_PLAYER_Y - 40 });
        }
      }

      if (mov.y - mov.h / 2 > RACER_STAGE_H + 40) continue;
      survivors.push(mov);
    }
    next.traffic = survivors;

    // --- pickups ---
    const pickSurvivors: RacerPickup[] = [];
    for (const p of next.pickups) {
      const mov = { ...p, y: p.y + adv };
      const nearX = Math.abs(mov.x - next.playerX) < 20;
      const nearY = Math.abs(mov.y - RACER_PLAYER_Y) < 28;
      if (nearX && nearY) {
        if (mov.kind === 'coin') {
          next.coins += 1;
          const pts = addComboPoint(next, 50);
          next.nitro = Math.min(RACER_MAX_NITRO, next.nitro + 0.05);
          next.lastEvent = 'coin';
          events.push({ type: 'coin', id: mov.id, points: pts, x: mov.x, y: mov.y });
        } else {
          next.health = Math.min(next.maxHealth, next.health + 1);
          next.lastEvent = 'heart';
          events.push({ type: 'heart', id: mov.id, x: mov.x, y: mov.y });
        }
        continue;
      }
      if (mov.y > RACER_STAGE_H + 30) continue;
      pickSurvivors.push(mov);
    }
    next.pickups = pickSurvivors;

    // --- spawning ---
    if (next.odometer >= next.nextSpawnPx) {
      spawnTraffic(next);
      const r = nextRand(next);
      if (r < 0.45) spawnPickup(next);
      next.nextSpawnPx = next.odometer + effectiveGap(next);
    }
  }
  return next;
}

export function dispatchRacer(state: StateRacer, cmd: RacerCommand): RacerResult {
  if (!cmd || typeof cmd !== 'object' || cmd.type !== 'tick') {
    return { state, events: [{ type: 'invalid', reason: 'command' }] };
  }
  if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) {
    return { state, events: [{ type: 'invalid', reason: 'tick' }] };
  }
  if (state.status === 'done') return { state, events: [] };
  const events: RacerEvent[] = [];
  const next = stepTick(state, cmd.ms, typeof cmd.steer === 'number' ? cmd.steer : 0, cmd.nitro === true, events);
  return { state: next, events };
}

export function racerSummary(state: StateRacer): RacerSummary {
  return {
    score: state.score,
    distanceM: Math.round(state.distanceM),
    coins: state.coins,
    nearMisses: state.nearMisses,
    bestCombo: state.bestCombo,
    maxSpeed: Math.round(state.maxSpeedReached),
    health: state.health,
    timeMs: Math.round(state.timeMs),
  };
}

/** 氮气是否可用（UI 进度条用）。 */
export function racerNitroReady(state: Pick<StateRacer, 'nitro'>): boolean {
  return state.nitro > 0.02;
}