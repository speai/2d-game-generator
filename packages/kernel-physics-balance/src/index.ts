/**
 * @games/kernel-physics-balance — 平衡滚球内核
 *
 * 用倾斜方向驱动小球滚过机关：方向向量直接映射为平面重力（@games/physics 的
 * gravity / gravityX），静态圆桩为 fixed 刚体。三张关卡、三颗心，掉洞扣心并
 * 回到起点；碰齐星星后抵达终点即过关。纯函数状态机，不依赖 DOM。
 */
import {
  addBody,
  createWorld,
  stepWorld,
  type Bounds,
} from '@games/physics';

export type BalanceLevelId = 'garden' | 'workshop' | 'sky';
export type BalanceControlId = 'steady' | 'swift';

export interface ConfigPhysicsBalance {
  level: BalanceLevelId;
  control: BalanceControlId;
}

export interface BalanceControlSpec {
  name: string;
  /** 最大平面加速度（px/s²） */
  accel: number;
  /** 速度阻尼（1/s） */
  damping: number;
  hint: string;
}

export interface BalanceCircle {
  x: number;
  y: number;
  r: number;
}

export interface BalanceLevelSpec {
  id: BalanceLevelId;
  name: string;
  subtitle: string;
  start: { x: number; y: number };
  goal: BalanceCircle;
  pegs: BalanceCircle[];
  holes: BalanceCircle[];
  gems: BalanceCircle[];
}

export const BALANCE_BOUNDS: Bounds = { left: 18, top: 72, right: 342, bottom: 484 };
export const BALANCE_BALL_R = 10;
export const BALANCE_MAX_HEARTS = 3;
export const BALANCE_SUBSTEP_SEC = 0.004;
/** 球心进入洞口半径减该余量即判定掉洞。 */
export const BALANCE_HOLE_MARGIN = 4;
/** 星星拾取半径 = 星星半径 + 球半径 × 该系数（1 = 两圆相碰即拾取）。 */
export const BALANCE_GEM_REACH = 1;

export const BALANCE_CONTROLS: Record<BalanceControlId, BalanceControlSpec> = {
  steady: { name: '稳步', accel: 560, damping: 2.4, hint: '稳一点，慢半拍也从容' },
  swift: { name: '灵动', accel: 880, damping: 1.7, hint: '快一点，手要跟得上' },
};

export const BALANCE_LEVELS: Record<BalanceLevelId, BalanceLevelSpec> = {
  garden: {
    id: 'garden',
    name: '花园漫步',
    subtitle: '沿对角线穿过花圃，把三颗星都带上',
    start: { x: 64, y: 420 },
    goal: { x: 296, y: 128, r: 20 },
    pegs: [
      { x: 170, y: 380, r: 22 },
      { x: 150, y: 160, r: 18 },
      { x: 292, y: 330, r: 22 },
      { x: 60, y: 240, r: 16 },
    ],
    holes: [
      { x: 270, y: 430, r: 21 },
      { x: 62, y: 120, r: 21 },
      { x: 190, y: 106, r: 19 },
    ],
    gems: [
      { x: 115, y: 356, r: 10 },
      { x: 180, y: 274, r: 10 },
      { x: 250, y: 186, r: 10 },
    ],
  },
  workshop: {
    id: 'workshop',
    name: '齿轮工坊',
    subtitle: '绕过齿轮阵，别被边角的油坑吸进去',
    start: { x: 60, y: 420 },
    goal: { x: 300, y: 116, r: 20 },
    pegs: [
      { x: 150, y: 340, r: 44 },
      { x: 232, y: 252, r: 38 },
      { x: 150, y: 120, r: 26 },
      { x: 286, y: 254, r: 30 },
    ],
    holes: [
      { x: 300, y: 420, r: 22 },
      { x: 50, y: 110, r: 20 },
      { x: 250, y: 330, r: 18 },
    ],
    gems: [
      { x: 90, y: 300, r: 10 },
      { x: 145, y: 190, r: 10 },
      { x: 265, y: 133, r: 10 },
    ],
  },
  sky: {
    id: 'sky',
    name: '云端栈道',
    subtitle: '先横穿栈道再折返，注意三处云隙',
    start: { x: 62, y: 112 },
    goal: { x: 70, y: 420, r: 20 },
    pegs: [
      { x: 110, y: 210, r: 24 },
      { x: 160, y: 262, r: 42 },
      { x: 220, y: 240, r: 28 },
      { x: 100, y: 330, r: 26 },
    ],
    holes: [
      { x: 190, y: 210, r: 21 },
      { x: 322, y: 240, r: 16 },
      { x: 200, y: 430, r: 20 },
    ],
    gems: [
      { x: 165, y: 130, r: 10 },
      { x: 280, y: 228, r: 10 },
      { x: 180, y: 357, r: 10 },
    ],
  },
};

export const BALANCE_LEVEL_IDS: readonly BalanceLevelId[] = ['garden', 'workshop', 'sky'];

export function normalizeConfigPhysicsBalance(raw?: { level?: unknown; control?: unknown } | null): ConfigPhysicsBalance {
  const level: BalanceLevelId =
    raw?.level === 'workshop' || raw?.level === 'sky' || raw?.level === 'garden' ? raw.level : 'garden';
  const control: BalanceControlId = raw?.control === 'swift' ? 'swift' : 'steady';
  return { level, control };
}

export function getBalanceLevel(id: BalanceLevelId): BalanceLevelSpec {
  return BALANCE_LEVELS[id] ?? BALANCE_LEVELS.garden;
}

export interface BalanceGem {
  x: number;
  y: number;
  r: number;
  taken: boolean;
}

export interface StatePhysicsBalance {
  seed: number;
  config: ConfigPhysicsBalance;
  ball: { x: number; y: number; vx: number; vy: number };
  tilt: { x: number; y: number };
  hearts: number;
  maxHearts: number;
  falls: number;
  gems: BalanceGem[];
  gemsTaken: number;
  timeMs: number;
  status: 'playing' | 'won' | 'lost';
}

export type PhysicsBalanceEvent =
  | { type: 'tilt'; x: number; y: number }
  | { type: 'gem'; index: number; gemsTaken: number; total: number }
  | { type: 'fall'; hole: number; hearts: number }
  | { type: 'win'; timeMs: number; gems: number; totalGems: number; falls: number }
  | { type: 'lost'; hole: number; falls: number };

export interface PhysicsBalanceResult {
  state: StatePhysicsBalance;
  events: PhysicsBalanceEvent[];
}

export type PhysicsBalanceCommand = { type: 'setTilt'; x: number; y: number };

/** 把输入向量约束到单位圆盘内（斜向不会比直向更快）。 */
export function clampTilt(x: number, y: number): { x: number; y: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  if (len <= 1e-9) return { x: 0, y: 0 };
  if (len <= 1) return { x, y };
  return { x: x / len, y: y / len };
}

export function createStatePhysicsBalance(seed: number, rawConfig?: Partial<ConfigPhysicsBalance> | null): StatePhysicsBalance {
  const config = normalizeConfigPhysicsBalance(rawConfig);
  const spec = getBalanceLevel(config.level);
  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 1;
  return {
    seed: safeSeed,
    config,
    ball: { x: spec.start.x, y: spec.start.y, vx: 0, vy: 0 },
    tilt: { x: 0, y: 0 },
    hearts: BALANCE_MAX_HEARTS,
    maxHearts: BALANCE_MAX_HEARTS,
    falls: 0,
    gems: spec.gems.map((gem) => ({ x: gem.x, y: gem.y, r: gem.r, taken: false })),
    gemsTaken: 0,
    timeMs: 0,
    status: 'playing',
  };
}

export function dispatchPhysicsBalance(state: StatePhysicsBalance, command: PhysicsBalanceCommand): PhysicsBalanceResult {
  if (state.status !== 'playing' || !command || typeof command !== 'object') return { state, events: [] };
  if (command.type !== 'setTilt') return { state, events: [] };
  if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) return { state, events: [] };
  const tilt = clampTilt(command.x, command.y);
  if (Math.abs(tilt.x - state.tilt.x) < 1e-9 && Math.abs(tilt.y - state.tilt.y) < 1e-9) {
    return { state, events: [] };
  }
  return { state: { ...state, tilt }, events: [{ type: 'tilt', x: tilt.x, y: tilt.y }] };
}

function resetBall(state: StatePhysicsBalance, spec: BalanceLevelSpec): StatePhysicsBalance {
  return {
    ...state,
    ball: { x: spec.start.x, y: spec.start.y, vx: 0, vy: 0 },
  };
}

export function tickPhysicsBalance(state: StatePhysicsBalance, dtMs: number): PhysicsBalanceResult {
  if (state.status !== 'playing' || !(dtMs > 0) || !Number.isFinite(dtMs)) return { state, events: [] };
  const events: PhysicsBalanceEvent[] = [];
  const spec = getBalanceLevel(state.config.level);
  const control = BALANCE_CONTROLS[state.config.control];
  const totalSec = Math.min(dtMs, 250) / 1000;
  let remaining = totalSec;
  let ball = { ...state.ball };
  const ax = state.tilt.x * control.accel;
  const ay = state.tilt.y * control.accel;

  for (let guard = 0; remaining > 1e-9 && guard < 40; guard++) {
    const sec = Math.min(BALANCE_SUBSTEP_SEC, remaining);
    remaining -= sec;
    const world = createWorld(BALANCE_BOUNDS, {
      gravity: ay,
      gravityX: ax,
      restitution: 0.25,
      wallRestitution: 0.32,
      damping: control.damping,
      iterations: 3,
    });
    addBody(world, { x: ball.x, y: ball.y, r: BALANCE_BALL_R, vx: ball.vx, vy: ball.vy, restitution: 0.5, tag: 'ball' });
    for (const peg of spec.pegs) {
      addBody(world, { x: peg.x, y: peg.y, r: peg.r, fixed: true, restitution: 0.6, tag: 'peg' });
    }
    stepWorld(world, sec);
    const body = world.bodies[0];
    if (body) ball = { x: body.x, y: body.y, vx: body.vx, vy: body.vy };
  }

  let next: StatePhysicsBalance = {
    ...state,
    ball,
    timeMs: state.timeMs + totalSec * 1000,
  };

  // 1) Holes: fall, lose a heart and respawn unless hearts run out.
  for (let i = 0; i < spec.holes.length; i++) {
    const hole = spec.holes[i] as BalanceCircle;
    const dist = Math.hypot(ball.x - hole.x, ball.y - hole.y);
    if (dist < hole.r - BALANCE_HOLE_MARGIN) {
      const falls = next.falls + 1;
      const hearts = next.hearts - 1;
      events.push({ type: 'fall', hole: i, hearts });
      next = { ...next, hearts, falls };
      if (hearts <= 0) {
        events.push({ type: 'lost', hole: i, falls });
        return { state: { ...next, status: 'lost', tilt: { x: 0, y: 0 } }, events };
      }
      next = resetBall(next, spec);
      ball = { ...next.ball };
      break;
    }
  }

  // 2) Gems: optional collectibles collected on contact.
  for (let i = 0; i < next.gems.length; i++) {
    const gem = next.gems[i] as BalanceGem;
    if (gem.taken) continue;
    const reach = gem.r + BALANCE_BALL_R * BALANCE_GEM_REACH;
    if (Math.hypot(ball.x - gem.x, ball.y - gem.y) <= reach) {
      const gems = next.gems.slice();
      gems[i] = { ...gem, taken: true };
      const gemsTaken = next.gemsTaken + 1;
      next = { ...next, gems, gemsTaken };
      events.push({ type: 'gem', index: i, gemsTaken, total: gems.length });
    }
  }

  // 3) Goal: reaching the goal circle wins.
  if (Math.hypot(ball.x - spec.goal.x, ball.y - spec.goal.y) <= spec.goal.r) {
    if (next.hearts > 0) {
      events.push({
        type: 'win',
        timeMs: next.timeMs,
        gems: next.gemsTaken,
        totalGems: next.gems.length,
        falls: next.falls,
      });
      return { state: { ...next, status: 'won', tilt: { x: 0, y: 0 } }, events };
    }
  }

  return { state: next, events };
}