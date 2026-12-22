/**
 * @games/fx — 确定性、零 DOM 的屏幕特效模拟层。
 *
 * 只描述“发生了什么”：粒子（burst）、飘字（pop）、震屏（shake）和闪屏（flash）。
 * 所有随机数走 state.rngState，因此同一 seed + 同一指令序列 = 同一画面；
 * 渲染层（@games/ui 的 FxDomRenderer）只负责把状态映射成 DOM，不参与规则。
 *
 * 坐标空间统一为 0..100 的百分比（x 向右、y 向下），速度单位为“百分比/秒”。
 * 粒子总数与飘字数量都有硬上限，低帧/小屏设备不会被特效拖垮；
 * state.motion 为 0 时（reduced-motion）爆发与震屏全部跳过。
 */

export const FX_MAX_PARTICLES = 140;
export const FX_MAX_POPS = 12;

export type FxShape = 'dot' | 'rect' | 'ring' | 'star' | 'confetti';

export type FxTone = 'good' | 'bad' | 'info' | 'gold';

export type FxBurstPreset = 'spark' | 'confetti' | 'coin' | 'merge' | 'hit' | 'twinkle';

export interface FxParticle {
  id: number;
  /** 来源标签（便于调试/测试，不参与渲染）。 */
  tag: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  lifeMs: number;
  maxLifeMs: number;
  size: number;
  color: string;
  shape: FxShape;
  rot: number;
  spin: number;
}

export interface FxPop {
  id: number;
  text: string;
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
  tone: FxTone;
}

export interface FxShake {
  amplitude: number;
  remainingMs: number;
  durationMs: number;
}

export interface FxFlash {
  color: string;
  remainingMs: number;
  durationMs: number;
}

export interface FxState {
  seed: number;
  rngState: number;
  motion: number;
  elapsedMs: number;
  nextId: number;
  particles: FxParticle[];
  pops: FxPop[];
  shake: FxShake;
  flash: FxFlash;
}

export interface FxBurstOptions {
  x: number;
  y: number;
  preset?: FxBurstPreset;
  /** 覆盖该预设的基准粒子数（仍会乘以 scale 与 motion）。 */
  count?: number;
  /** 0..2，默认 1；0 = 完全跳过（不消耗随机数，返回原 state）。 */
  scale?: number;
  /** 覆盖预设配色（会循环取用）。 */
  colors?: readonly string[];
  /** 速度倍率，0.5..2，默认 1。 */
  power?: number;
}

export interface FxPopOptions {
  x: number;
  y: number;
  tone?: FxTone;
  lifeMs?: number;
}

const PRESET_COUNT: Record<FxBurstPreset, number> = {
  spark: 12,
  confetti: 26,
  coin: 10,
  merge: 14,
  hit: 16,
  twinkle: 10,
};

const DEFAULT_COLORS: Record<FxBurstPreset, readonly string[]> = {
  spark: ['#fde047', '#fb923c', '#f472b6', '#38bdf8', '#ffffff'],
  confetti: ['#f472b6', '#fbbf24', '#34d399', '#60a5fa', '#f97316', '#a78bfa'],
  coin: ['#fbbf24', '#f59e0b', '#fde68a', '#fef3c7'],
  merge: ['#34d399', '#22d3ee', '#a7f3d0', '#ffffff'],
  hit: ['#ef4444', '#f97316', '#fde047', '#ffffff'],
  twinkle: ['#c4b5fd', '#7dd3fc', '#fbcfe8', '#fef9c3'],
};

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function nextRandom(seed: number): { value: number; state: number } {
  const state = (seed + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state };
}

export function createFxState(seed = 1, motion = 1): FxState {
  const s = (Number.isFinite(seed) ? Math.floor(seed) : 1) >>> 0;
  return {
    seed: s,
    rngState: s,
    motion: clamp(motion, 0, 1),
    elapsedMs: 0,
    nextId: 1,
    particles: [],
    pops: [],
    shake: { amplitude: 0, remainingMs: 0, durationMs: 0 },
    flash: { color: '', remainingMs: 0, durationMs: 0 },
  };
}

function randIn(rng: { value: number; state: number }, lo: number, hi: number): { value: number; rng: { value: number; state: number } } {
  const next = nextRandom(rng.state);
  return { value: lo + next.value * (hi - lo), rng: next };
}

/**
 * 生成一组爆发粒子。shape 预设：
 * - spark：四周放射的小火星；confetti：向上喷发再下落的彩纸；
 * - coin：向上弹起的金币点；merge：圆环 + 放射光点；
 * - hit：快速冲击火花；twinkle：慢慢上浮的星点。
 */
export function burstFx(state: FxState, opts: FxBurstOptions): FxState {
  const preset = opts.preset ?? 'spark';
  const scale = clamp(opts.scale ?? 1, 0, 2) * state.motion;
  const base = Math.max(1, Math.round(Number.isFinite(opts.count) ? (opts.count as number) : PRESET_COUNT[preset]));
  const count = Math.round(base * scale);
  const room = FX_MAX_PARTICLES - state.particles.length;
  if (count <= 0 || room <= 0) return state;

  const power = clamp(opts.power ?? 1, 0.4, 2.2);
  const colors = opts.colors && opts.colors.length > 0 ? opts.colors : DEFAULT_COLORS[preset];
  const x = clamp(opts.x, 0, 100);
  const y = clamp(opts.y, 0, 100);
  const n = Math.min(count, room);
  let rng = { value: 0, state: state.rngState };
  let id = state.nextId;
  const particles: FxParticle[] = [];
  const ringFirst = preset === 'merge' || preset === 'hit';
  if (ringFirst) {
    const size = preset === 'merge' ? 34 : 26;
    particles.push({
      id: id++,
      tag: preset,
      x,
      y,
      vx: 0,
      vy: 0,
      g: 0,
      drag: 0,
      lifeMs: preset === 'merge' ? 380 : 260,
      maxLifeMs: preset === 'merge' ? 380 : 260,
      size,
      color: colors[0] ?? '#ffffff',
      shape: 'ring',
      rot: 0,
      spin: 0,
    });
  }
  const spawned = ringFirst ? Math.max(0, n - 1) : n;
  for (let i = 0; i < spawned; i += 1) {
    const rAngle = randIn(rng, 0, Math.PI * 2);
    rng = rAngle.rng;
    const rSpeed = randIn(rng, 0.55, 1);
    rng = rSpeed.rng;
    const rColor = randIn(rng, 0, colors.length);
    rng = rColor.rng;
    const color = colors[Math.min(colors.length - 1, Math.floor(rColor.value))] ?? '#ffffff';
    let angle = rAngle.value;
    let speed = 32 * power;
    let g = 20;
    let drag = 2.2;
    let lifeLo = 320;
    let lifeHi = 620;
    let sizeLo = 3;
    let sizeHi = 6;
    let shape: FxShape = 'dot';
    let spinLo = -220;
    let spinHi = 220;
    switch (preset) {
      case 'confetti':
        angle = (-Math.PI / 2) + (rAngle.value - 0.5) * (Math.PI * 0.95);
        speed = (36 + rSpeed.value * 46) * power;
        g = 85;
        drag = 0.9;
        lifeLo = 900;
        lifeHi = 1500;
        sizeLo = 4;
        sizeHi = 8;
        shape = 'confetti';
        spinLo = -420;
        spinHi = 420;
        break;
      case 'coin':
        angle = (-Math.PI / 2) + (rAngle.value - 0.5) * 2.2;
        speed = (26 + rSpeed.value * 34) * power;
        g = 78;
        drag = 0.6;
        lifeLo = 520;
        lifeHi = 900;
        sizeLo = 4;
        sizeHi = 7;
        shape = 'dot';
        spinLo = -90;
        spinHi = 90;
        break;
      case 'merge':
        speed = (26 + rSpeed.value * 34) * power;
        g = 8;
        drag = 2.4;
        lifeLo = 340;
        lifeHi = 700;
        sizeLo = 3;
        sizeHi = 6;
        shape = 'star';
        break;
      case 'hit':
        speed = (38 + rSpeed.value * 52) * power;
        g = 26;
        drag = 2.6;
        lifeLo = 220;
        lifeHi = 440;
        sizeLo = 2;
        sizeHi = 5;
        shape = rSpeed.value > 0.55 ? 'star' : 'dot';
        break;
      case 'twinkle':
        angle = (-Math.PI / 2) + (rAngle.value - 0.5) * 1.8;
        speed = (12 + rSpeed.value * 24) * power;
        g = -14;
        drag = 1.1;
        lifeLo = 650;
        lifeHi = 1150;
        sizeLo = 3;
        sizeHi = 6;
        shape = 'star';
        spinLo = -160;
        spinHi = 160;
        break;
      default:
        speed = (24 + rSpeed.value * 42) * power;
        break;
    }
    const rSize = randIn(rng, sizeLo, sizeHi);
    rng = rSize.rng;
    const rRot = randIn(rng, 0, 360);
    rng = rRot.rng;
    const rLife = randIn(rng, lifeLo, lifeHi);
    rng = rLife.rng;
    const rSpin = randIn(rng, spinLo, spinHi);
    rng = rSpin.rng;
    const v = speed * rSpeed.value;
    particles.push({
      id: id++,
      tag: preset,
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      g,
      drag,
      lifeMs: rLife.value,
      maxLifeMs: rLife.value,
      size: rSize.value,
      color,
      shape,
      rot: rRot.value,
      spin: rSpin.value,
    });
  }
  return {
    ...state,
    rngState: rng.state,
    nextId: id,
    particles: [...state.particles, ...particles],
  };
}

/** 添加一条向上飘的飘字；超过上限时丢弃最旧的一条。 */
export function popFx(state: FxState, text: string, opts: FxPopOptions): FxState {
  const clean = String(text ?? '').slice(0, 16);
  if (!clean) return state;
  const life = clamp(opts.lifeMs ?? 780, 200, 2400);
  const pop: FxPop = {
    id: state.nextId,
    text: clean,
    x: clamp(opts.x, 0, 100),
    y: clamp(opts.y, 0, 100),
    lifeMs: life,
    maxLifeMs: life,
    tone: opts.tone ?? 'info',
  };
  const kept = [...state.pops, pop];
  while (kept.length > FX_MAX_POPS) kept.shift();
  return { ...state, nextId: state.nextId + 1, pops: kept };
}

/** 叠加震屏：取更大的幅度与更长的剩余时间，state.motion 为 0 时忽略。 */
export function shakeFx(state: FxState, amplitude: number, durationMs: number): FxState {
  if (state.motion <= 0) return state;
  const amp = clamp(amplitude, 0, 10);
  const dur = clamp(durationMs, 0, 2000);
  if (amp <= 0 || dur <= 0) return state;
  const prev = state.shake;
  return {
    ...state,
    shake: {
      amplitude: Math.max(prev.amplitude * (prev.remainingMs > 0 ? 1 : 0), amp),
      remainingMs: Math.max(prev.remainingMs, dur),
      durationMs: Math.max(prev.durationMs, dur),
    },
  };
}

/** 全屏轻闪（受击/抓到/过关），state.motion 为 0 时忽略。 */
export function flashFx(state: FxState, color: string, durationMs: number): FxState {
  if (state.motion <= 0) return state;
  const dur = clamp(durationMs, 0, 1200);
  if (dur <= 0) return state;
  const prev = state.flash;
  return {
    ...state,
    flash: {
      color: color || prev.color || '#ffffff',
      remainingMs: Math.max(prev.remainingMs, dur),
      durationMs: Math.max(prev.durationMs, dur),
    },
  };
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/** 推进特效时钟；单步最多推进 250ms，避免后台切回时粒子瞬间飞散。 */
export function stepFx(state: FxState, dtMs: number): FxState {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return state;
  const dt = Math.min(250, dtMs);
  const ds = dt / 1000;
  let particles: FxParticle[] = state.particles;
  if (particles.length > 0) {
    particles = [];
    for (const p of state.particles) {
      const life = p.lifeMs - dt;
      if (life <= 0) continue;
      const decay = Math.exp(-p.drag * ds);
      const vx = p.vx * decay;
      const vy = (p.vy + p.g * ds) * decay;
      particles.push({
        ...p,
        x: p.x + ((p.vx + vx) / 2) * ds,
        y: p.y + ((p.vy + vy) / 2) * ds,
        vx,
        vy,
        lifeMs: life,
        rot: p.rot + p.spin * ds,
      });
    }
  }
  let pops = state.pops;
  if (pops.length > 0) {
    pops = [];
    for (const p of state.pops) {
      const life = p.lifeMs - dt;
      if (life > 0) pops.push({ ...p, lifeMs: life });
    }
  }
  const shake = state.shake.remainingMs > 0
    ? { ...state.shake, remainingMs: Math.max(0, state.shake.remainingMs - dt) }
    : state.shake;
  const flash = state.flash.remainingMs > 0
    ? { ...state.flash, remainingMs: Math.max(0, state.flash.remainingMs - dt) }
    : state.flash;
  return {
    ...state,
    elapsedMs: state.elapsedMs + dt,
    particles,
    pops,
    shake,
    flash,
  };
}

/** 当前帧的震屏偏移（百分比坐标下的 CSS px 微调由调用方决定）。 */
export function shakeOffset(state: FxState): { x: number; y: number; rot: number } {
  const { amplitude, remainingMs, durationMs } = state.shake;
  if (remainingMs <= 0 || amplitude <= 0 || durationMs <= 0) return { x: 0, y: 0, rot: 0 };
  const k = clamp01(remainingMs / durationMs) * amplitude;
  const t = state.elapsedMs / 1000;
  return {
    x: Number((Math.sin(t * 93) * k).toFixed(2)),
    y: Number((Math.cos(t * 127) * k * 0.8).toFixed(2)),
    rot: Number((Math.sin(t * 71) * k * 0.14).toFixed(2)),
  };
}

/** 粒子透明度在生命周期最后 35% 淡出。 */
export function particleOpacity(p: Pick<FxParticle, 'lifeMs' | 'maxLifeMs'>): number {
  const ratio = clamp01(p.lifeMs / Math.max(1, p.maxLifeMs));
  return ratio < 0.35 ? ratio / 0.35 : 1;
}

/** 粒子缩放：普通粒子 1→0.7，圆环随生命扩散到 1.9 倍。 */
export function particleScale(p: Pick<FxParticle, 'shape' | 'lifeMs' | 'maxLifeMs'>): number {
  const ratio = clamp01(p.lifeMs / Math.max(1, p.maxLifeMs));
  if (p.shape === 'ring') return 0.5 + (1 - ratio) * 1.4;
  return 0.7 + ratio * 0.3;
}

/** 飘字剩余生命比例（1 → 0），用于透明度与上浮距离。 */
export function popProgress(p: Pick<FxPop, 'lifeMs' | 'maxLifeMs'>): number {
  return clamp01(p.lifeMs / Math.max(1, p.maxLifeMs));
}

/** 当前闪屏强度 0..1。 */
export function flashAlpha(state: FxState): number {
  if (state.flash.remainingMs <= 0 || state.flash.durationMs <= 0) return 0;
  return clamp01(state.flash.remainingMs / state.flash.durationMs) * 0.35;
}

/** 空状态检测（全部粒子/飘字/震屏/闪屏归零）。 */
export function isFxIdle(state: FxState): boolean {
  return (
    state.particles.length === 0 &&
    state.pops.length === 0 &&
    state.shake.remainingMs <= 0 &&
    state.flash.remainingMs <= 0
  );
}