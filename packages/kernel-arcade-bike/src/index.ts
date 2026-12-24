/**
 * @games/kernel-arcade-bike — 坡道单车内核（0.32.0）
 *
 * 三条程序化山道（青草坡 / 赤沙丘 / 冰蓝谷）× 两台单车（风铃轻骑 / 铁砧重骑）。
 * 右侧油门加速、左侧刹车；冲出坡顶会腾空，空中用同一对按键做前后翻转，
 * 落地角度过陡会摔车扣心。沿途拾取金币与油桶，油尽停车或三颗心耗尽结束。
 * 地形解析生成、纯状态推进，@games/motion 的 integrateSpeed 与 stepTilt 驱动。
 */
import { clamp, integrateSpeed, stepTilt } from '@games/motion';

export type BikeTrack = 'meadow' | 'dunes' | 'glacier';
export type BikeKind = 'light' | 'heavy';
export type BikePhase = 'playing' | 'done';

export interface ConfigArcadeBike {
  track: BikeTrack;
  bike: BikeKind;
}

export interface BikeTrackSpec {
  id: BikeTrack;
  name: string;
  subtitle: string;
  baseY: number;
  amps: readonly [number, number, number];
  freqs: readonly [number, number, number];
  seed: number;
}

export interface BikeSpec {
  id: BikeKind;
  name: string;
  subtitle: string;
  accel: number;
  brake: number;
  maxSpeed: number;
  airTorque: number;
  maxAngVel: number;
  stability: number;
}

export interface BikePickup {
  index: number;
  x: number;
  y: number;
  kind: 'coin' | 'fuel';
}

export interface StateArcadeBike {
  seed: number;
  track: BikeTrack;
  bike: BikeKind;
  phase: BikePhase;
  endedReason: string;
  timeMs: number;
  dist: number;
  speed: number;
  y: number;
  vy: number;
  angle: number;
  angVel: number;
  onGround: boolean;
  airTimeMs: number;
  airRot: number;
  flipsAwarded: number;
  flips: number;
  fuel: number;
  maxFuel: number;
  hearts: number;
  maxHearts: number;
  coins: number;
  score: number;
  combo: number;
  maxCombo: number;
  milestone: number;
  nextPickupIndex: number;
  invulnMs: number;
  stuckMs: number;
  crashes: number;
  lastEvent: string;
  lastPickup: 'coin' | 'fuel' | '';
  lastPoints: number;
}

export type BikeCommand = { type: 'tick'; ms: number; input?: number };

export type BikeEvent =
  | { type: 'coin'; index: number; coins: number; points: number }
  | { type: 'fuel'; index: number; fuel: number; points: number }
  | { type: 'flip'; flips: number; points: number; combo: number }
  | { type: 'land'; airMs: number; points: number }
  | { type: 'crash'; hearts: number; reason: 'landing' }
  | { type: 'respawn'; dist: number }
  | { type: 'milestone'; meters: number; points: number }
  | { type: 'heart'; hearts: number }
  | { type: 'done'; reason: string; range: number; score: number }
  | { type: 'invalid'; reason: string };

export interface BikeResult {
  state: StateArcadeBike;
  events: BikeEvent[];
}

export interface BikeSummary {
  distanceM: number;
  score: number;
  coins: number;
  flips: number;
  maxCombo: number;
  crashes: number;
  hearts: number;
  endedReason: string;
  finished: boolean;
}

export const BIKE_W = 360;
export const BIKE_H = 520;
export const BIKE_WHEEL_R = 13;
export const BIKE_GRAVITY = 1300;
export const BIKE_MAX_HEARTS = 3;
export const BIKE_MAX_FUEL = 100;
export const BIKE_MILESTONE_M = 250;
export const BIKE_PICKUP_SPACING = 560;
export const BIKE_PICKUP_RADIUS = 40;

export const BIKE_TRACKS: Record<BikeTrack, BikeTrackSpec> = {
  meadow: {
    id: 'meadow',
    name: '青草坡',
    subtitle: '起伏柔和 · 适合练习落地',
    baseY: 356,
    amps: [46, 26, 20],
    freqs: [0.0058, 0.014, 0.034],
    seed: 6101,
  },
  dunes: {
    id: 'dunes',
    name: '赤沙丘',
    subtitle: '大坡与大落差的黄昏沙丘',
    baseY: 340,
    amps: [56, 30, 22],
    freqs: [0.0049, 0.0125, 0.03],
    seed: 6217,
  },
  glacier: {
    id: 'glacier',
    name: '冰蓝谷',
    subtitle: '短促碎坡 · 更考验空中姿态',
    baseY: 360,
    amps: [38, 30, 22],
    freqs: [0.007, 0.017, 0.038],
    seed: 6331,
  },
};

export const BIKE_SPECS: Record<BikeKind, BikeSpec> = {
  light: {
    id: 'light',
    name: '风铃轻骑',
    subtitle: '起步轻快 · 空中翻转更灵活',
    accel: 490,
    brake: 640,
    maxSpeed: 315,
    airTorque: 44,
    maxAngVel: 16,
    stability: 0,
  },
  heavy: {
    id: 'heavy',
    name: '铁砧重骑',
    subtitle: '极速略低 · 落地容错更宽',
    accel: 395,
    brake: 560,
    maxSpeed: 285,
    airTorque: 40,
    maxAngVel: 14.5,
    stability: 0.14,
  },
};

const TRACK_IDS: readonly BikeTrack[] = ['meadow', 'dunes', 'glacier'];
const BIKE_IDS: readonly BikeKind[] = ['light', 'heavy'];

export function normalizeConfigArcadeBike(raw?: { track?: unknown; bike?: unknown } | null): ConfigArcadeBike {
  const track: BikeTrack =
    typeof raw?.track === 'string' && (TRACK_IDS as readonly string[]).includes(raw.track) ? (raw.track as BikeTrack) : 'meadow';
  const bike: BikeKind =
    typeof raw?.bike === 'string' && (BIKE_IDS as readonly string[]).includes(raw.bike) ? (raw.bike as BikeKind) : 'light';
  return { track, bike };
}

export function arcadeBikeSignature(state: Pick<StateArcadeBike, 'track' | 'bike'>): string {
  return `${state.track}:${state.bike}`;
}

function phaseOf(seed: number, trackSeed: number, i: number): number {
  const x = Math.sin((seed + 17) * 9301.37 + (trackSeed + 3) * 49297.13 + (i + 1) * 233.77) * 43758.5453;
  return (x - Math.floor(x)) * Math.PI * 2;
}

/** 解析式地形高度：x 为世界横坐标（px），返回地面线 y（屏幕坐标，向下为正）。前 160px 为平缓起步区。 */
export function bikeTerrainY(x: number, track: BikeTrack, seed = 1): number {
  const spec = BIKE_TRACKS[track];
  const xx = Number.isFinite(x) ? Math.max(0, x) : 0;
  if (xx <= 160) return spec.baseY;
  const ease = clamp((xx - 160) / 240, 0, 1);
  const smooth = ease * ease * (3 - 2 * ease);
  let h = 0;
  for (let i = 0; i < 3; i += 1) {
    const p = phaseOf(Number.isFinite(seed) ? Math.floor(seed) : 1, spec.seed, i);
    h += spec.amps[i]! * Math.sin(xx * spec.freqs[i]! + p);
  }
  // 周期性小跳台（高斯凸包）：越过坡顶时提供稳定、可预判的腾空。
  let lift = 0;
  if (xx > 430) {
    const spacing = 820;
    const k0 = Math.floor((xx - 430) / spacing);
    for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k += 1) {
      const cx = 560 + k * spacing;
      const dx = (xx - cx) / 46;
      if (Math.abs(dx) > 2.7) continue;
      const wobble = phaseOf(Number.isFinite(seed) ? Math.floor(seed) : 1, spec.seed, 10 + k) / (Math.PI * 2);
      const height = (k % 2 === 0 ? 34 : 42) * (0.86 + 0.28 * wobble);
      lift += height * Math.exp(-dx * dx);
    }
  }
  return spec.baseY + h * smooth - lift * smooth;
}

/** 地形斜率 dy/dx（中心差分），用于贴地角度和起跳判定。 */
export function bikeTerrainSlope(x: number, track: BikeTrack, seed = 1): number {
  const h = 2;
  return (bikeTerrainY(x + h, track, seed) - bikeTerrainY(x - h, track, seed)) / (h * 2);
}

export function bikeTerrainAngle(x: number, track: BikeTrack, seed = 1): number {
  return Math.atan(bikeTerrainSlope(x, track, seed));
}

/** 第 index 个沿途道具（确定性）：每 560px 一个，每三个中第三个是油桶。 */
export function bikePickupAt(track: BikeTrack, seed: number, index: number): BikePickup {
  const i = Math.max(0, Math.floor(index));
  const x = 340 + i * BIKE_PICKUP_SPACING;
  return {
    index: i,
    x,
    y: bikeTerrainY(x, track, seed) - 48,
    kind: i % 3 === 2 ? 'fuel' : 'coin',
  };
}

/** 当前单车位置附近要绘制的道具列表。 */
export function bikePickupsAround(state: StateArcadeBike): BikePickup[] {
  const out: BikePickup[] = [];
  const start = Math.max(0, state.nextPickupIndex - 1);
  for (let i = start; i < start + 4; i += 1) out.push(bikePickupAt(state.track, state.seed, i));
  return out;
}

function normalizeAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export function distanceMeters(state: Pick<StateArcadeBike, 'dist'>): number {
  return Math.max(0, Math.floor(state.dist / 10));
}

export function createStateArcadeBike(seed: number, raw?: Partial<ConfigArcadeBike> | null): StateArcadeBike {
  const cfg = normalizeConfigArcadeBike(raw);
  const spec = BIKE_TRACKS[cfg.track];
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ spec.seed) >>> 0;
  return {
    seed: baseSeed,
    track: cfg.track,
    bike: cfg.bike,
    phase: 'playing',
    endedReason: '',
    timeMs: 0,
    dist: 0,
    speed: 0,
    y: bikeTerrainY(0, cfg.track, baseSeed),
    vy: 0,
    angle: bikeTerrainAngle(0, cfg.track, baseSeed),
    angVel: 0,
    onGround: true,
    airTimeMs: 0,
    airRot: 0,
    flipsAwarded: 0,
    flips: 0,
    fuel: BIKE_MAX_FUEL,
    maxFuel: BIKE_MAX_FUEL,
    hearts: BIKE_MAX_HEARTS,
    maxHearts: BIKE_MAX_HEARTS,
    coins: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    milestone: 0,
    nextPickupIndex: 0,
    invulnMs: 0,
    stuckMs: 0,
    crashes: 0,
    lastEvent: '',
    lastPickup: '',
    lastPoints: 0,
  };
}

interface StepCtx {
  events: BikeEvent[];
}

function finishDone(state: StateArcadeBike, reason: string, events: BikeEvent[]): StateArcadeBike {
  const next: StateArcadeBike = {
    ...state,
    phase: 'done',
    endedReason: reason,
    lastEvent: 'done',
    speed: 0,
  };
  events.push({ type: 'done', range: distanceMeters(next), reason, score: Math.floor(next.score) });
  return next;
}

function stepOne(state: StateArcadeBike, dtMs: number, input: number, ctx: StepCtx): StateArcadeBike {
  if (state.phase !== 'playing') return state;
  const dt = dtMs / 1000;
  const bikeSpec = BIKE_SPECS[state.bike];
  const track = state.track;
  const seed = state.seed;
  let next: StateArcadeBike = { ...state };
  const startDist = next.dist;

  // 燃油与无敌计时。
  const burn = 1.55 + (input > 0 && next.fuel > 0 ? 1.25 : 0) + (next.onGround && Math.abs(next.speed) > 40 ? 0.45 : 0);
  next.fuel = Math.max(0, next.fuel - burn * dt);
  next.invulnMs = Math.max(0, next.invulnMs - dtMs);

  if (next.onGround) {
    const slope = bikeTerrainSlope(next.dist, track, seed);
    let accel = 0;
    if (input > 0 && next.fuel > 0) accel += bikeSpec.accel;
    else if (input < 0) accel -= bikeSpec.brake;
    // 沿坡重力分量：下坡（slope>0）加速，上坡减速。
    accel += 560 * Math.sin(Math.atan(slope));
    let speed = integrateSpeed(next.speed, accel, dtMs, -95, bikeSpec.maxSpeed);
    speed *= Math.exp(-(input === 0 ? 0.42 : 0.06) * dt);
    if (speed > bikeSpec.maxSpeed) speed = bikeSpec.maxSpeed;
    if (speed < -95) speed = -95;

    const newDist = Math.max(0, next.dist + speed * dt);
    const groundNext = bikeTerrainY(newDist, track, seed);
    const slopeNow = slope;
    const vyNow = speed * slopeNow;
    const yBall = next.y + vyNow * dt + 0.5 * BIKE_GRAVITY * dt * dt;
    const slopeNext = bikeTerrainSlope(newDist, track, seed);
    // 用短前瞻比较「抛物线落点」与「前方地面」：地面掉得更快就会冲出坡顶腾空。
    const lookTau = 0.06;
    const lookDist = newDist + Math.max(-95, speed) * lookTau;
    const yBallAhead = yBall + (vyNow + BIKE_GRAVITY * dt) * lookTau + 0.5 * BIKE_GRAVITY * lookTau * lookTau;
    const groundAhead = bikeTerrainY(lookDist, track, seed);
    const slopeAhead = bikeTerrainSlope(lookDist, track, seed);
    if (newDist > 165 && Math.abs(speed) > 90 && groundAhead > yBallAhead + 1.2 && slopeAhead > slopeNow + 0.004) {
      next.dist = newDist;
      next.y = yBall;
      next.vy = vyNow + BIKE_GRAVITY * dt;
      next.speed = speed;
      next.angle = Math.atan(slopeNow);
      next.angVel = 0;
      // 坡顶弹射：给一个街机化的向上初速，让每次腾空都足够做动作。
      next.vy = Math.min(next.vy - 60, -300) - Math.min(60, Math.max(0, speed) * 0.12);
      next.y = Math.min(next.y, groundNext - 1);
      next.onGround = false;
      next.airTimeMs = 0;
      next.airRot = 0;
      next.flipsAwarded = 0;
    } else {
      next.dist = newDist;
      next.speed = speed;
      next.y = groundNext;
      next.vy = 0;
      next.angle = Math.atan(slopeNext);
      next.angVel = 0;
      next.onGround = true;
    }
  } else {
    // 空中：输入 +1 前翻（顺时针），-1 后仰（逆时针）；松开时自动向地面角度回正。
    let torque = input * bikeSpec.airTorque;
    if (input === 0) {
      // 自动回正瞄准前方落点坡度（约 0.16s 前瞻），避免落在陡坡时角度突变。
      const lookDist = next.dist + Math.max(0, next.speed) * 0.16;
      const target = bikeTerrainAngle(lookDist, track, seed);
      const err = normalizeAngle(target - next.angle);
      torque = clamp(err * 64 - next.angVel * 9, -220, 220);
    }
    const tilt = stepTilt(next.angle, next.angVel, torque, dtMs, {
      damping: 1.2,
      maxAbsSpeed: bikeSpec.maxAngVel,
    });
    next.angle = tilt.angle;
    next.angVel = tilt.angularVelocity;
    next.speed *= Math.exp(-0.03 * dt);
    next.dist = Math.max(0, next.dist + next.speed * dt);
    next.vy += BIKE_GRAVITY * dt;
    next.y += next.vy * dt;
    next.airTimeMs += dtMs;
    next.airRot += next.angVel * dt;
    const wholeFlips = Math.floor(Math.abs(next.airRot) / (Math.PI * 2));
    while (next.flipsAwarded < wholeFlips) {
      next.flipsAwarded += 1;
      next.flips += 1;
      next.combo += 1;
      next.maxCombo = Math.max(next.maxCombo, next.combo);
      const points = 120 + Math.min(80, (next.combo - 1) * 15);
      next.score += points;
      next.lastPoints = points;
      next.lastEvent = 'flip';
      ctx.events.push({ type: 'flip', flips: next.flips, points, combo: next.combo });
    }
    const ground = bikeTerrainY(next.dist, track, seed);
    if (next.y >= ground) {
      const slopeA = bikeTerrainAngle(next.dist, track, seed);
      const diff = normalizeAngle(next.angle - slopeA);
      const safeLimit = 0.95 + bikeSpec.stability;
      if (Math.abs(diff) <= safeLimit) {
        const airMs = next.airTimeMs;
        const bonus = airMs > 450 ? Math.min(140, Math.floor(airMs / 8)) : 0;
        next.score += bonus;
        next.lastPoints = bonus;
        next.lastEvent = 'land';
        next.y = ground;
        next.vy = 0;
        next.angle = slopeA;
        next.angVel = 0;
        next.onGround = true;
        next.airTimeMs = 0;
        next.airRot = 0;
        next.flipsAwarded = 0;
        if (airMs > 450) ctx.events.push({ type: 'land', airMs: Math.round(airMs), points: bonus });
      } else {
        next.hearts = Math.max(0, next.hearts - 1);
        next.crashes += 1;
        next.combo = 0;
        next.lastEvent = 'crash';
        next.lastPoints = 0;
        ctx.events.push({ type: 'crash', hearts: next.hearts, reason: 'landing' });
        ctx.events.push({ type: 'heart', hearts: next.hearts });
        if (next.hearts <= 0) {
          next = finishDone(next, 'no-hearts', ctx.events);
          return next;
        }
        const respawnDist = Math.max(0, next.dist - 32);
        const slopeR = bikeTerrainAngle(respawnDist, track, seed);
        next.dist = respawnDist;
        next.y = bikeTerrainY(respawnDist, track, seed);
        next.vy = 0;
        next.speed = Math.min(Math.abs(next.speed) * 0.35, 80);
        next.angle = slopeR;
        next.angVel = 0;
        next.onGround = true;
        next.airTimeMs = 0;
        next.airRot = 0;
        next.flipsAwarded = 0;
        next.invulnMs = 1000;
        ctx.events.push({ type: 'respawn', dist: respawnDist });
      }
    }
  }

  // 沿途道具：跨过道具横坐标时判定是否吃到。
  if (next.phase === 'playing') {
    for (let guard = 0; guard < 4; guard += 1) {
      const p = bikePickupAt(track, seed, next.nextPickupIndex);
      if (next.dist < p.x) break;
      next.nextPickupIndex += 1;
      const collected = startDist < p.x && Math.abs(next.y - 24 - p.y) <= BIKE_PICKUP_RADIUS;
      if (!collected) continue;
      if (p.kind === 'coin') {
        next.coins += 1;
        next.combo += 1;
        next.maxCombo = Math.max(next.maxCombo, next.combo);
        const pts = 25;
        next.score += pts;
        next.lastPickup = 'coin';
        next.lastPoints = pts;
        next.lastEvent = 'coin';
        ctx.events.push({ type: 'coin', index: p.index, coins: next.coins, points: pts });
      } else {
        next.fuel = Math.min(next.maxFuel, next.fuel + 28);
        const pts = 15;
        next.score += pts;
        next.lastPickup = 'fuel';
        next.lastPoints = pts;
        next.lastEvent = 'fuel';
        ctx.events.push({ type: 'fuel', index: p.index, fuel: Math.round(next.fuel), points: pts });
      }
    }
  }

  // 距离得分与里程碑。
  next.score += Math.max(0, next.speed) * dt * 0.035;
  const meters = distanceMeters(next);
  if (meters >= next.milestone + BIKE_MILESTONE_M) {
    next.milestone = Math.floor(meters / BIKE_MILESTONE_M) * BIKE_MILESTONE_M;
    const pts = 80;
    next.score += pts;
    next.lastPoints = pts;
    next.lastEvent = 'milestone';
    ctx.events.push({ type: 'milestone', meters: next.milestone, points: pts });
  }

  next.timeMs += dtMs;

  // 油尽且停稳一会儿 → 结束。
  if (next.phase === 'playing') {
    if (next.fuel <= 0 && Math.abs(next.speed) < 12) next.stuckMs += dtMs;
    else next.stuckMs = 0;
    if (next.stuckMs >= 1100) {
      next = finishDone(next, 'out-of-fuel', ctx.events);
    }
  }
  return next;
}

export function dispatchArcadeBike(state: StateArcadeBike, cmd: BikeCommand): BikeResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  if (cmd.type !== 'tick') return { state, events: [{ type: 'invalid', reason: 'type' }] };
  if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
  if (state.phase !== 'playing') return { state, events: [] };
  const ms = Math.min(cmd.ms, 5000);
  const input = cmd.input === -1 || cmd.input === 1 ? cmd.input : 0;
  const events: BikeEvent[] = [];
  const steps = Math.max(1, Math.ceil(ms / (1000 / 120)));
  const dt = ms / steps;
  let next = state;
  for (let i = 0; i < steps && next.phase === 'playing'; i += 1) {
    const ctx: StepCtx = { events };
    next = stepOne(next, dt, input, ctx);
  }
  return { state: next, events };
}

export function arcadeBikeSummary(state: StateArcadeBike): BikeSummary {
  return {
    distanceM: distanceMeters(state),
    score: Math.floor(state.score),
    coins: state.coins,
    flips: state.flips,
    maxCombo: state.maxCombo,
    crashes: state.crashes,
    hearts: state.hearts,
    endedReason: state.endedReason,
    finished: state.phase === 'done',
  };
}