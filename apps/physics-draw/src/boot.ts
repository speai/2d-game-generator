import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  $,
  setText,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import type { PolylinePoint } from '@games/physics';
import {
  DRAW_BALL_R,
  DRAW_INK_BOUNDS,
  DRAW_INK_R,
  DRAW_LEVEL_TIME_MS,
  DRAW_PACKS,
  createStatePhysicsDraw,
  dispatchPhysicsDraw,
  physicsDrawLevel,
  physicsDrawSolution,
  physicsDrawSummary,
  type ConfigPhysicsDraw,
  type DrawEvent,
  type DrawInkMode,
  type DrawLevelDef,
  type DrawPack,
  type StatePhysicsDraw,
} from '@games/kernel-physics-draw';

export interface GamePhysicsDrawOptions {
  pack?: DrawPack;
  ink?: DrawInkMode;
}

export interface BootPhysicsDrawConfig {
  brand: BrandConfig;
  game?: GamePhysicsDrawOptions;
}

interface DrawLook {
  bgA: string;
  bgB: string;
  grid: string;
  gridStrong: string;
  ink: string;
  inkHi: string;
  inkGlow: string;
  hint: string;
  ballA: string;
  ballB: string;
  ballHi: string;
  ballGlow: string;
  cupA: string;
  cupB: string;
  cupRim: string;
  wall: string;
  wallEdge: string;
  wallHi: string;
  hazard: string;
  hazardEdge: string;
  accent: string;
  dark: boolean;
  pillBg: string;
  pillFg: string;
}

const W = 360;
const H = 520;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

const LOOKS: Record<DrawPack, DrawLook> = {
  doodle: {
    bgA: '#fdf8ea',
    bgB: '#f2e5cc',
    grid: 'rgba(120,113,108,0.13)',
    gridStrong: 'rgba(120,113,108,0.22)',
    ink: '#1f2937',
    inkHi: '#94a3b8',
    inkGlow: 'rgba(31,41,55,0.16)',
    hint: 'rgba(217,119,6,0.62)',
    ballA: '#fdba74',
    ballB: '#ea580c',
    ballHi: '#fff7ed',
    ballGlow: 'rgba(234,88,12,0.32)',
    cupA: '#fde68a',
    cupB: '#b45309',
    cupRim: '#92400e',
    wall: '#b45309',
    wallEdge: '#78350f',
    wallHi: '#fde68a',
    hazard: '#f43f5e',
    hazardEdge: '#9f1239',
    accent: '#d97706',
    dark: false,
    pillBg: 'rgba(41,24,8,0.78)',
    pillFg: '#fff7e6',
  },
  blueprint: {
    bgA: '#081f3d',
    bgB: '#0f355f',
    grid: 'rgba(125,211,252,0.12)',
    gridStrong: 'rgba(125,211,252,0.24)',
    ink: '#f0f9ff',
    inkHi: '#7dd3fc',
    inkGlow: 'rgba(56,189,248,0.55)',
    hint: 'rgba(253,224,71,0.6)',
    ballA: '#fef08a',
    ballB: '#eab308',
    ballHi: '#fefce8',
    ballGlow: 'rgba(250,204,21,0.45)',
    cupA: '#a5f3fc',
    cupB: '#0284c7',
    cupRim: '#e0f2fe',
    wall: '#7dd3fc',
    wallEdge: '#0c4a6e',
    wallHi: '#ffffff',
    hazard: '#fb7185',
    hazardEdge: '#881337',
    accent: '#38bdf8',
    dark: true,
    pillBg: 'rgba(3,18,40,0.82)',
    pillFg: '#e0f2fe',
  },
  neon: {
    bgA: '#100824',
    bgB: '#2a0e45',
    grid: 'rgba(232,121,249,0.11)',
    gridStrong: 'rgba(232,121,249,0.24)',
    ink: '#f5d0fe',
    inkHi: '#ffffff',
    inkGlow: 'rgba(232,121,249,0.72)',
    hint: 'rgba(34,211,238,0.66)',
    ballA: '#a5f3fc',
    ballB: '#06b6d4',
    ballHi: '#ecfeff',
    ballGlow: 'rgba(34,211,238,0.62)',
    cupA: '#fde68a',
    cupB: '#e879f9',
    cupRim: '#fae8ff',
    wall: '#e879f9',
    wallEdge: '#701a75',
    wallHi: '#ffffff',
    hazard: '#fb7185',
    hazardEdge: '#9f1239',
    accent: '#22d3ee',
    dark: true,
    pillBg: 'rgba(12,5,32,0.82)',
    pillFg: '#f5e8ff',
  },
};

interface BestRecord {
  score: number;
  stars: number;
}

type ModalMode = 'none' | 'clear' | 'fail' | 'done';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  star: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  r0: number;
  r1: number;
}

interface Banner {
  text: string;
  sub: string;
  color: string;
  life: number;
  max: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function drawStar(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.round(o.score),
    stars: typeof o.stars === 'number' && Number.isFinite(o.stars) ? clamp(Math.round(o.stars), 0, 9) : 0,
  };
}


export function bootPhysicsDraw({ brand, game }: BootPhysicsDrawConfig): void {
  const initial = createStatePhysicsDraw(newSeed(), game);
  const cfg: ConfigPhysicsDraw = { pack: initial.pack, ink: initial.ink };
  const packSpec = DRAW_PACKS[cfg.pack];
  const look = LOOKS[cfg.pack];
  const inkLabel = cfg.ink === 'tight' ? '省墨' : '常规';
  const modeTag = `${packSpec.name} · ${inkLabel}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: cfg.pack === 'neon' ? 'pulse' : 'calm' });
  const bestSlot = `physics-draw:best:${cfg.pack}:${cfg.ink}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));
  let isNewBest = false;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const levelEl = $('#level');
  const inkEl = $('#ink');
  const heartsEl = $('#hearts');
  const scoreEl = $('#score');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');
  const btnErase = $<HTMLButtonElement>('#btn-erase');
  const btnHint = $<HTMLButtonElement>('#btn-hint');
  const btnLaunch = $<HTMLButtonElement>('#btn-launch');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: W,
    logicalHeight: H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';
  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.pack = cfg.pack;
  stageEl.dataset.ink = cfg.ink;

  let state: StatePhysicsDraw = initial;
  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let hintOn = false;
  let lastHud = '';
  let visualMs = 0;

  // pointer drawing state
  let drawing = false;
  let drawPointerId: number | null = null;
  let livePoints: PolylinePoint[] = [];

  // visual effects
  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];
  let trail: Array<{ x: number; y: number; life: number }> = [];
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;
  let flashMs = 0;
  let flashMax = 1;
  let flashColor = 'rgba(244,63,94,0.3)';
  let banner: Banner | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => draw(),
      onBack: () => {
        if (dialog.isOpen) return false;
        if (drawing) {
          drawing = false;
          drawPointerId = null;
          livePoints = [];
          return true;
        }
        return false;
      },
    },
  });

  function def(): DrawLevelDef {
    return physicsDrawLevel(state.pack, state.levelIndex);
  }

  function setTip(text: string, show = true): void {
    setText(tipEl, text);
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function clearPending(): void {
    pendingToken += 1;
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      pendingTimer = undefined;
    }
  }

  function schedule(fn: () => void, ms: number): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      fn();
    }, ms);
  }

  // ---------- HUD & dataset ----------

  function updateHud(): void {
    const sig = `${state.phase}:${state.levelIndex}:${state.score}:${state.hearts}:${state.totalStars}:${Math.round(state.inkUsed)}:${Math.round(state.inkBudget)}:${best ? `${best.score}:${best.stars}` : ''}:${hintOn}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(levelEl, `${state.levelIndex + 1}/${state.levelCount}`);
    setText(inkEl, `${Math.round(state.inkUsed)}/${Math.round(state.inkBudget)}`);
    inkEl.setAttribute('aria-label', `已用墨量 ${Math.round(state.inkUsed)}，上限 ${Math.round(state.inkBudget)}`);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    setText(scoreEl, `${state.score}`);
    btnHint.setAttribute('aria-pressed', hintOn ? 'true' : 'false');
    btnHint.textContent = hintOn ? '隐藏提示' : '提示';
    btnErase.disabled = state.phase !== 'drawing' || state.stroke.length === 0;
    btnLaunch.disabled = state.phase !== 'drawing' || state.stroke.length < 2;
  }

  function syncDataset(): void {
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.level = String(state.levelIndex + 1);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.stars = String(state.totalStars);
    stageEl.dataset.strokeLength = String(livePoints.length >= 2 ? Math.round(liveLength() * 10) / 10 : state.inkUsed);
    stageEl.dataset.inkBudget = String(state.inkBudget);
    stageEl.dataset.par = String(state.par);
    stageEl.dataset.hint = hintOn ? '1' : '0';
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    if (state.phase === 'drawing') stageEl.dataset.palette = `${state.pack}:${state.ink}:draw`;
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function liveLength(): number {
    let total = 0;
    for (let i = 1; i < livePoints.length; i += 1) {
      total += Math.hypot(livePoints[i]!.x - livePoints[i - 1]!.x, livePoints[i]!.y - livePoints[i - 1]!.y);
    }
    return total;
  }

  // ---------- effects ----------

  function clampPoint(p: { x: number; y: number }): PolylinePoint {
    return {
      x: clamp(p.x, DRAW_INK_BOUNDS.left, DRAW_INK_BOUNDS.right),
      y: clamp(p.y, DRAW_INK_BOUNDS.top, DRAW_INK_BOUNDS.bottom),
    };
  }

  function addRing(x: number, y: number, color: string, r0: number, r1: number, ms: number): void {
    rings.push({ x, y, life: 0, max: ms, color, r0, r1 });
  }

  function addPopup(x: number, y: number, text: string, color: string, ms = 900, size = 16): void {
    popups.push({ x, y, text, life: 0, max: ms, color, size });
  }

  function burst(x: number, y: number, colors: string[], count: number, speed = 190, stars = false): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + Math.random() * 0.7;
      const v = speed * (0.45 + Math.random() * 0.75);
      const life = 520 + Math.random() * 420;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 70,
        life,
        max: life,
        size: 3 + Math.random() * 4.5,
        color: colors[i % colors.length]!,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 10,
        star: stars && i % 3 === 0,
      });
    }
  }

  function flash(color: string, ms: number): void {
    flashColor = color;
    flashMs = ms;
    flashMax = ms;
  }

  function shake(amp: number, ms: number): void {
    shakeAmp = amp;
    shakeMs = ms;
    shakeMax = ms;
  }

  function stepEffects(dtMs: number): void {
    visualMs += dtMs;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i]!;
      p.life += dtMs;
      p.y -= dtMs * 0.025;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i]!;
      r.life += dtMs;
      if (r.life >= r.max) rings.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]!;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      const dt = dtMs / 1000;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.vx *= Math.exp(-1.2 * dt);
      p.rot += p.vr * dt;
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);
    if (flashMs > 0) flashMs = Math.max(0, flashMs - dtMs);
    if (banner) {
      banner.life += dtMs;
      if (banner.life >= banner.max) banner = null;
    }
    if (trail.length > 0) {
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        trail[i]!.life -= dtMs;
        if (trail[i]!.life <= 0) trail.splice(i, 1);
      }
    }
  }

  function resetFx(): void {
    particles.length = 0;
    popups.length = 0;
    rings.length = 0;
    trail = [];
    shakeMs = 0;
    flashMs = 0;
    banner = null;
  }

  // ---------- state transitions ----------

  function commitBest(): void {
    const summary = physicsDrawSummary(state);
    if (!best || state.score > best.score || (state.score === best.score && summary.stars > best.stars)) {
      best = { score: state.score, stars: summary.stars };
      store.save(bestSlot, best);
      isNewBest = true;
    }
  }

  function openModal(kind: ModalMode): void {
    modalMode = kind;
    setTip('', false);
    stageEl.dataset.modalOpen = '1';
    dialog.open();
  }

  function showClearModal(): void {
    if (state.phase !== 'level-clear' || dialog.isOpen) return;
    const d = def();
    const stars = state.levelStars;
    setText(modalEyebrow, stars === 3 ? 'PERFECT DRAW' : 'LEVEL CLEAR');
    setText(modalTitle, stars === 3 ? '三星过关！' : '过关成功！');
    setText(
      modalText,
      `${d.name} · 用墨 ${Math.round(state.inkUsed)} / 目标 ${state.par}（${stars} 星）· 本关 +${100 + stars * 60} 分`,
    );
    setText(modalScore, `${state.score}${isNewBest ? ' · 新纪录' : ''}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, state.levelIndex + 1 >= state.levelCount ? '看总结' : '下一关');
    setText(modalSecondary, '从头开始');
    openModal('clear');
  }

  function showFailModal(): void {
    if (state.phase !== 'failed' || dialog.isOpen) return;
    setText(modalEyebrow, 'LEVEL FAILED');
    setText(modalTitle, '差一点点！');
    setText(
      modalText,
      `${state.lastReason === 'hazard' ? '小球碰到了尖刺。' : '小球滚了太久，超时了。'}还剩 ${state.hearts} 颗心，调整墨线再试一次。`,
    );
    setText(modalScore, `${state.score}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, '再试一次');
    setText(modalSecondary, '从头开始');
    openModal('fail');
  }

  function showDoneModal(cleared: boolean): void {
    const summary = physicsDrawSummary(state);
    setText(modalEyebrow, cleared ? 'ALL CLEAR' : 'GAME OVER');
    setText(modalTitle, cleared ? '九关全通！' : '挑战结束');
    setText(
      modalText,
      cleared
        ? `${packSpec.name} · ${inkLabel}：共拿下 ${summary.stars} / 9 颗星${isNewBest ? '，刷新最佳纪录！' : '。'}`
        : `${packSpec.name} · ${inkLabel}：三颗心用完了，这次拿到 ${summary.stars} 颗星、${state.score} 分。`,
    );
    setText(modalScore, `${state.score}${isNewBest ? ' · 新纪录' : ''}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '从头开始');
    openModal('done');
  }

  function handleEvents(events: readonly DrawEvent[]): void {
    const d = def();
    for (const ev of events) {
      if (ev.type === 'draw') {
        sfx.play('slide');
        hapticCue('tap');
      } else if (ev.type === 'erase') {
        sfx.play('erase');
        hapticCue('tap');
        addRing(W / 2, H / 2, 'rgba(255,255,255,0.7)', 10, 70, 260);
      } else if (ev.type === 'launch') {
        sfx.play('spawn');
        hapticCue('tap');
        trail = [];
        addRing(d.start.x, d.start.y, look.ballGlow, 6, 28, 360);
        setTip('小球滚动中…', true);
      } else if (ev.type === 'clear') {
        const cx = (d.goal.x1 + d.goal.x2) / 2;
        const cy = d.goal.y + 4;
        burst(cx, cy, [look.accent, look.ballB, '#fde047', '#fb7185', '#ffffff'], 34, 230, true);
        addRing(cx, cy, look.accent, 8, 64, 480);
        addPopup(cx, cy - 34, `+${ev.score}  ★×${ev.stars}`, look.accent, 1200, 20);
        banner = {
          text: ev.stars === 3 ? '三星过关！' : '过关！',
          sub: `用墨 ${Math.round(ev.used)} / 目标 ${ev.par}`,
          color: ev.stars === 3 ? '#f59e0b' : look.accent,
          life: 0,
          max: 900,
        };
        shockwave();
        sfx.play(ev.stars === 3 ? 'record' : 'win');
        hapticCue(ev.stars === 3 ? 'record' : 'success');
        setTip('', false);
        schedule(showClearModal, 680);
      } else if (ev.type === 'fail') {
        sfx.play('fail');
        hapticCue('fail');
        flash('rgba(244,63,94,0.3)', 300);
        shake(7, 320);
        addPopup(state.ball.x, state.ball.y - 22, state.lastReason === 'hazard' ? '碰到尖刺！' : '超时啦！', '#f87171', 1000, 15);
        banner = { text: '哎呀！', sub: state.lastReason === 'hazard' ? '避开尖刺' : '动作要快', color: '#f87171', life: 0, max: 700 };
        setTip('', false);
        if (state.phase === 'failed') schedule(showFailModal, 560);
      } else if (ev.type === 'next') {
        sfx.play('select');
      } else if (ev.type === 'done') {
        commitBest();
        if (!ev.cleared) schedule(() => showDoneModal(false), 620);
        else schedule(() => showDoneModal(true), ev.score > 0 ? 160 : 0);
      } else if (ev.type === 'invalid') {
        sfx.play('bump');
      }
    }
    updateHud();
    syncDataset();
  }

  function shockwave(): void {
    // small extra sparkles around the cup
    const d = def();
    addRing((d.goal.x1 + d.goal.x2) / 2, d.goal.y + 6, 'rgba(255,255,255,0.8)', 4, 40, 320);
  }

  function launch(): void {
    if (dialog.isOpen || state.phase !== 'drawing') return;
    sfx.unlock();
    if (state.stroke.length < 2) {
      sfx.play('bump');
      setTip('先按住画面拖动画一条墨线，再发射', true);
      return;
    }
    const res = dispatchPhysicsDraw(state, { type: 'launch' });
    state = res.state;
    handleEvents(res.events);
  }

  function erase(): void {
    if (dialog.isOpen || state.phase !== 'drawing') return;
    sfx.unlock();
    if (state.stroke.length === 0) {
      sfx.play('bump');
      return;
    }
    const res = dispatchPhysicsDraw(state, { type: 'erase' });
    state = res.state;
    livePoints = [];
    handleEvents(res.events);
  }

  function toggleHint(): void {
    if (dialog.isOpen) return;
    hintOn = !hintOn;
    sfx.unlock();
    sfx.play('click');
    lastHud = '';
    updateHud();
    syncDataset();
    if (hintOn && state.phase === 'drawing') setTip('虚线是参考解法，照着画或自己另找路线', true);
  }

  function retryLevel(): void {
    if (state.phase !== 'failed') return;
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    const res = dispatchPhysicsDraw(state, { type: 'retry' });
    state = res.state;
    resetFx();
    livePoints = [];
    drawing = false;
    setTip('调整墨线，再发射一次', true);
    handleEvents(res.events);
    setTip(def().hint, true);
  }

  function advanceNext(): void {
    if (state.phase !== 'level-clear') return;
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    const res = dispatchPhysicsDraw(state, { type: 'next' });
    state = res.state;
    resetFx();
    livePoints = [];
    drawing = false;
    handleEvents(res.events);
    if (state.phase === 'drawing') {
      setTip(def().hint, true);
      chrome.toast(`${def().name}：${def().subtitle}`, 2100);
    }
  }

  function newGame(): void {
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    resetFx();
    isNewBest = false;
    drawing = false;
    drawPointerId = null;
    livePoints = [];
    state = createStatePhysicsDraw(newSeed(), cfg);
    lastHud = '';
    hintOn = false;
    updateHud();
    syncDataset();
    setTip(def().hint, true);
    draw();
    chrome.toast(`${packSpec.name} · ${inkLabel} — ${def().name}：${def().subtitle}`, 2200);
  }

  // ---------- pointer input ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    return view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.phase !== 'drawing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      // older browsers may not support capture
    }
    drawing = true;
    drawPointerId = e.pointerId;
    const p = clampPoint(logicalFromEvent(e));
    livePoints = [p];
    setTip('继续拖动… 松手完成这一笔', true);
    addRing(p.x, p.y, 'rgba(255,255,255,0.7)', 2, 14, 220);
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!drawing || e.pointerId !== drawPointerId) return;
    e.preventDefault();
    const p = clampPoint(logicalFromEvent(e));
    const last = livePoints[livePoints.length - 1];
    if (last) {
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      if (d < 3.2) return;
    }
    if (livePoints.length >= 260) return;
    livePoints.push(p);
    syncDataset();
  });

  function finishStroke(e: PointerEvent): void {
    if (!drawing || e.pointerId !== drawPointerId) return;
    drawing = false;
    drawPointerId = null;
    try {
      stageEl.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (state.phase !== 'drawing' || dialog.isOpen) {
      livePoints = [];
      return;
    }
    const pts = livePoints;
    livePoints = [];
    if (pts.length < 2 || liveLengthOf(pts) < 12) {
      sfx.play('bump');
      addPopup(pts[0]?.x ?? W / 2, (pts[0]?.y ?? H / 2) - 14, '墨线太短啦', '#f87171', 800, 14);
      setTip(state.stroke.length >= 2 ? '墨线太短，再拖长一点；也可直接发射已画的线' : '按住拖动，画一条更长的墨线', true);
      syncDataset();
      return;
    }
    const res = dispatchPhysicsDraw(state, { type: 'draw', points: pts });
    state = res.state;
    if (res.events.some((ev) => ev.type === 'draw')) {
      const ev = res.events[0] as Extract<DrawEvent, { type: 'draw' }>;
      addRing(pts[pts.length - 1]!.x, pts[pts.length - 1]!.y, look.inkGlow, 3, 20, 260);
      if (ev.length >= state.inkBudget - 0.5) {
        addPopup(W / 2, 98, '墨量用满，已自动截断', '#f59e0b', 1000, 13);
      }
      setTip('墨线画好了 · 点「发射」或按空格试试', true);
    }
    handleEvents(res.events);
  }

  function liveLengthOf(pts: readonly PolylinePoint[]): number {
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    return total;
  }

  stageEl.addEventListener('pointerup', finishStroke);
  stageEl.addEventListener('pointercancel', finishStroke);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    if (k === ' ' || k === 'Enter') {
      e.preventDefault();
      launch();
      return;
    }
    if (k === 'e' || k === 'E') {
      if (!e.repeat) erase();
      return;
    }
    if (k === 'h' || k === 'H') {
      if (!e.repeat) toggleHint();
    }
  });

  btnErase.addEventListener('click', () => {
    sfx.unlock();
    erase();
  });
  btnHint.addEventListener('click', () => toggleHint());
  btnLaunch.addEventListener('click', () => {
    sfx.unlock();
    launch();
  });
  stageEl.addEventListener('dblclick', () => {
    // double-tap fallback for touch users who finished a stroke
    if (!dialog.isOpen && state.phase === 'drawing' && state.stroke.length >= 2) launch();
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'clear') advanceNext();
    else if (modalMode === 'fail') retryLevel();
    else if (modalMode === 'done') newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation loop ----------

  function stepSim(dtMs: number): void {
    if (dialog.isOpen) return;
    if (state.phase === 'running') {
      const res = dispatchPhysicsDraw(state, { type: 'tick', ms: dtMs });
      if (res.state !== state) {
        state = res.state;
        const b = state.ball;
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 2.5) {
          trail.push({ x: b.x, y: b.y, life: 360 });
          if (trail.length > 22) trail.shift();
        }
      }
      handleEvents(res.events);
    }
    stepEffects(dtMs);
  }

  // ---------- drawing helpers ----------

  function drawBackground(c: CanvasRenderingContext2D, t: number): void {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, look.bgA);
    g.addColorStop(1, look.bgB);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    if (state.pack === 'doodle') {
      // notebook grid + margin line + a few playful doodles
      c.save();
      c.lineWidth = 1;
      for (let x = 0; x <= W; x += 24) {
        c.strokeStyle = look.grid;
        c.beginPath();
        c.moveTo(x + 0.5, 0);
        c.lineTo(x + 0.5, H);
        c.stroke();
      }
      for (let y = 0; y <= H; y += 24) {
        c.strokeStyle = look.grid;
        c.beginPath();
        c.moveTo(0, y + 0.5);
        c.lineTo(W, y + 0.5);
        c.stroke();
      }
      c.strokeStyle = 'rgba(244,63,94,0.28)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(34, 0);
      c.lineTo(34, H);
      c.stroke();
      // hand-drawn stars & swirls
      c.globalAlpha = 0.26;
      drawStar(c, 300, 92, 13, '#f59e0b');
      drawStar(c, 54, 420, 10, '#f59e0b');
      drawStar(c, 314, 322, 8, '#f59e0b');
      c.strokeStyle = '#b45309';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(300, 188, 16, 0.2, Math.PI * 1.5);
      c.stroke();
      c.beginPath();
      c.arc(64, 140, 10, 0.4 + Math.sin(t * 0.001) * 0.1, Math.PI * 1.7);
      c.stroke();
      c.restore();
    } else if (state.pack === 'blueprint') {
      c.save();
      for (let x = 0; x <= W; x += 20) {
        c.strokeStyle = x % 100 === 0 ? look.gridStrong : look.grid;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x + 0.5, 0);
        c.lineTo(x + 0.5, H);
        c.stroke();
      }
      for (let y = 0; y <= H; y += 20) {
        c.strokeStyle = y % 100 === 0 ? look.gridStrong : look.grid;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(0, y + 0.5);
        c.lineTo(W, y + 0.5);
        c.stroke();
      }
      // corner registration marks
      c.strokeStyle = 'rgba(186,230,253,0.55)';
      c.lineWidth = 1.4;
      const corners = [
        [18, 18],
        [W - 18, 18],
        [18, H - 18],
        [W - 18, H - 18],
      ];
      for (const [cx, cy] of corners) {
        c.beginPath();
        c.moveTo(cx - 7, cy);
        c.lineTo(cx + 7, cy);
        c.moveTo(cx, cy - 7);
        c.lineTo(cx, cy + 7);
        c.stroke();
      }
      // blueprint title block
      c.globalAlpha = 0.24;
      c.fillStyle = '#7dd3fc';
      c.font = `700 9px ${FONT}`;
      c.textAlign = 'left';
      c.fillText('DRAWING NO. 032 · SCALE 1:1 · 2D GAME GENERATOR', 22, H - 12);
      c.restore();
    } else {
      // neon harbor skyline + bokeh
      c.save();
      const sky = c.createLinearGradient(0, 320, 0, H);
      sky.addColorStop(0, 'rgba(232,121,249,0)');
      sky.addColorStop(0.6, 'rgba(232,121,249,0.18)');
      sky.addColorStop(1, 'rgba(34,211,238,0.16)');
      c.fillStyle = sky;
      c.fillRect(0, 300, W, H - 300);
      const buildings: Array<[number, number, number, string]> = [
        [0, 392, 54, '#120a2c'],
        [48, 358, 46, '#180c36'],
        [90, 414, 38, '#110927'],
        [246, 380, 46, '#170b33'],
        [286, 346, 42, '#120a2c'],
        [322, 398, 38, '#1a0c3a'],
      ];
      for (const [bx, by, bw, color] of buildings) {
        c.fillStyle = color;
        rr(c, bx, by, bw, H - by, 4);
        c.fill();
        c.fillStyle = 'rgba(34,211,238,0.55)';
        for (let wy = by + 12; wy < H - 16; wy += 16) {
          for (let wx = bx + 8; wx < bx + bw - 8; wx += 13) {
            if ((wx * 7 + wy * 3 + bx) % 5 < 2) {
              c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.002 + wx);
              c.fillRect(wx, wy, 4, 6);
            }
          }
        }
        c.globalAlpha = 1;
      }
      // bokeh rings
      for (let i = 0; i < 6; i += 1) {
        const bx = 34 + ((i * 71) % 300);
        const by = 120 + ((i * 53) % 230);
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.0016 + i * 1.7);
        c.strokeStyle = i % 2 === 0 ? 'rgba(34,211,238,0.28)' : 'rgba(232,121,249,0.28)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(bx, by, 6 + pulse * 4, 0, TAU);
        c.stroke();
      }
      // neon grid down low
      c.strokeStyle = look.grid;
      c.lineWidth = 1;
      for (let y = 380; y <= H; y += 28) {
        c.beginPath();
        c.moveTo(0, y + 0.5);
        c.lineTo(W, y + 0.5);
        c.stroke();
      }
      c.restore();
    }
  }

  function drawCup(c: CanvasRenderingContext2D, d: DrawLevelDef, t: number): void {
    const { x1, x2, y } = d.goal;
    const cx = (x1 + x2) / 2;
    const half = (x2 - x1) / 2;
    const bob = Math.sin(t * 0.003) * 1.5;
    c.save();
    // glow behind cup
    const glow = c.createRadialGradient(cx, y + 18, 4, cx, y + 18, half + 34);
    glow.addColorStop(0, look.dark ? 'rgba(250,204,21,0.35)' : 'rgba(251,191,36,0.32)');
    glow.addColorStop(1, 'rgba(250,204,21,0)');
    c.fillStyle = glow;
    c.fillRect(cx - half - 40, y - 20, half * 2 + 80, 90);

    // bowl body hanging below the mouth
    const bodyTop = y - 1;
    c.beginPath();
    c.moveTo(x1 - 6, bodyTop);
    c.lineTo(x1 + 5, y + 30);
    c.quadraticCurveTo(x1 + 8, y + 42, cx, y + 42);
    c.quadraticCurveTo(x2 - 8, y + 42, x2 - 5, y + 30);
    c.lineTo(x2 + 6, bodyTop);
    c.closePath();
    const bg = c.createLinearGradient(0, bodyTop, 0, y + 42);
    bg.addColorStop(0, look.cupA);
    bg.addColorStop(1, look.cupB);
    c.fillStyle = bg;
    c.shadowColor = 'rgba(0,0,0,0.28)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 4;
    c.fill();
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.strokeStyle = look.cupRim;
    c.lineWidth = 2.5;
    c.stroke();

    // rim
    c.fillStyle = look.cupRim;
    rr(c, x1 - 8, y - 5, x2 - x1 + 16, 8, 4);
    c.fill();
    c.fillStyle = look.dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)';
    rr(c, x1 - 4, y - 3.5, x2 - x1 + 8, 2.4, 1.2);
    c.fill();

    // star emblem
    drawStar(c, cx, y + 20 + bob * 0.4, Math.min(11, half * 0.36), look.dark ? '#fffbeb' : '#fffbeb');
    c.strokeStyle = 'rgba(120,53,15,0.4)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(cx, y + 20, 14, 0, TAU);
    c.stroke();
    c.restore();
  }

  function drawWalls(c: CanvasRenderingContext2D, d: DrawLevelDef): void {
    c.save();
    c.lineCap = 'round';
    for (const w of d.walls) {
      const r = w.r ?? 5;
      c.strokeStyle = look.wallEdge;
      c.lineWidth = r * 2 + 4;
      c.beginPath();
      c.moveTo(w.x1, w.y1);
      c.lineTo(w.x2, w.y2);
      c.stroke();
      c.strokeStyle = look.wall;
      c.lineWidth = r * 2;
      c.beginPath();
      c.moveTo(w.x1, w.y1);
      c.lineTo(w.x2, w.y2);
      c.stroke();
      if (w.kind === 'peg') {
        for (const [px, py] of [
          [w.x1, w.y1],
          [w.x2, w.y2],
        ] as const) {
          c.fillStyle = look.wallEdge;
          c.beginPath();
          c.arc(px, py, r + 3, 0, TAU);
          c.fill();
          c.fillStyle = look.wall;
          c.beginPath();
          c.arc(px, py, r, 0, TAU);
          c.fill();
          c.fillStyle = look.wallHi;
          c.beginPath();
          c.arc(px - r * 0.3, py - r * 0.3, r * 0.38, 0, TAU);
          c.fill();
        }
      } else {
        c.strokeStyle = look.wallHi;
        c.globalAlpha = 0.6;
        c.lineWidth = Math.max(1.2, r * 0.55);
        c.beginPath();
        c.moveTo(w.x1, w.y1 - r * 0.35);
        c.lineTo(w.x2, w.y2 - r * 0.35);
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    c.restore();
  }

  function drawHazards(c: CanvasRenderingContext2D, d: DrawLevelDef, t: number): void {
    c.save();
    for (let i = 0; i < d.hazards.length; i += 1) {
      const hz = d.hazards[i]!;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.3);
      c.save();
      c.translate(hz.x, hz.y);
      c.shadowColor = look.hazard;
      c.shadowBlur = 8 + pulse * 8;
      c.beginPath();
      const spikes = 10;
      for (let k = 0; k < spikes * 2; k += 1) {
        const rad = k % 2 === 0 ? hz.r + 2.5 : hz.r * 0.72;
        const a = (k / (spikes * 2)) * TAU + t * 0.0008;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = look.hazard;
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = look.hazardEdge;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#fff1f2';
      c.beginPath();
      c.arc(-hz.r * 0.26, -hz.r * 0.12, hz.r * 0.16, 0, TAU);
      c.arc(hz.r * 0.26, -hz.r * 0.12, hz.r * 0.16, 0, TAU);
      c.fill();
      c.fillStyle = look.hazardEdge;
      c.beginPath();
      c.arc(-hz.r * 0.26, -hz.r * 0.12, hz.r * 0.07, 0, TAU);
      c.arc(hz.r * 0.26, -hz.r * 0.12, hz.r * 0.07, 0, TAU);
      c.fill();
      c.strokeStyle = look.hazardEdge;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, hz.r * 0.24, hz.r * 0.28, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  function tracePath(c: CanvasRenderingContext2D, pts: readonly PolylinePoint[]): boolean {
    if (pts.length < 2) return false;
    c.beginPath();
    c.moveTo(pts[0]!.x, pts[0]!.y);
    for (let i = 1; i < pts.length; i += 1) c.lineTo(pts[i]!.x, pts[i]!.y);
    return true;
  }

  function drawStroke(c: CanvasRenderingContext2D, pts: readonly PolylinePoint[], alpha: number, glow: boolean): void {
    if (!tracePath(c, pts)) return;
    c.save();
    c.globalAlpha = alpha;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (glow && look.dark) {
      c.strokeStyle = look.inkGlow;
      c.lineWidth = DRAW_INK_R * 2 + 9;
      c.stroke();
      c.strokeStyle = look.inkGlow;
      c.lineWidth = DRAW_INK_R * 2 + 3;
      c.stroke();
    }
    c.strokeStyle = look.ink;
    c.lineWidth = DRAW_INK_R * 2;
    c.stroke();
    c.strokeStyle = look.inkHi;
    c.globalAlpha = alpha * 0.72;
    c.lineWidth = Math.max(1.3, DRAW_INK_R * 0.52);
    c.stroke();
    c.restore();
  }

  function drawHint(c: CanvasRenderingContext2D, t: number): void {
    if (!hintOn || state.phase !== 'drawing') return;
    const sol = physicsDrawSolution(state.pack, state.levelIndex);
    if (!tracePath(c, sol)) return;
    c.save();
    c.strokeStyle = look.hint;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash([7, 8]);
    c.lineDashOffset = -t * 0.02;
    c.stroke();
    c.setLineDash([]);
    const first = sol[0]!;
    const last = sol[sol.length - 1]!;
    c.fillStyle = look.hint;
    c.beginPath();
    c.arc(first.x, first.y, 5, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(last.x, last.y, 5, 0, TAU);
    c.fill();
    // fading arrow along the hint
    const glow = 0.55 + 0.35 * Math.sin(t * 0.005);
    c.globalAlpha = glow;
    drawStar(c, last.x, last.y, 12, look.hint);
    c.restore();
  }

  function drawBallAndTrail(c: CanvasRenderingContext2D, t: number): void {
    const b = state.ball;
    // trail during run
    for (const p of trail) {
      const k = clamp(p.life / 360, 0, 1);
      c.fillStyle = look.ballGlow;
      c.globalAlpha = k * 0.75;
      c.beginPath();
      c.arc(p.x, p.y, DRAW_BALL_R * (0.35 + 0.45 * k), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;

    const x = b.x;
    const y = b.y;
    // aura
    if (look.dark) {
      const aura = c.createRadialGradient(x, y, 2, x, y, 26 + Math.sin(t * 0.01) * 2);
      aura.addColorStop(0, look.ballGlow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(x, y, 28, 0, TAU);
      c.fill();
    }
    // ground shadow
    c.fillStyle = 'rgba(15,23,42,0.18)';
    c.beginPath();
    c.ellipse(x + 2, y + DRAW_BALL_R + 2, DRAW_BALL_R * 0.9, 3.2, 0, 0, TAU);
    c.fill();

    // sphere
    const g = c.createRadialGradient(x - 3.5, y - 4, 1.5, x, y, DRAW_BALL_R + 1);
    g.addColorStop(0, look.ballHi);
    g.addColorStop(0.42, look.ballA);
    g.addColorStop(1, look.ballB);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, DRAW_BALL_R, 0, TAU);
    c.fill();
    c.strokeStyle = look.dark ? 'rgba(255,255,255,0.45)' : 'rgba(120,53,15,0.35)';
    c.lineWidth = 1.4;
    c.stroke();
    // glossy highlight
    c.fillStyle = 'rgba(255,255,255,0.72)';
    c.beginPath();
    c.ellipse(x - 3.2, y - 3.6, 3, 1.8, -0.6, 0, TAU);
    c.fill();
    // tiny stripe so rolling reads visually
    c.strokeStyle = look.dark ? 'rgba(255,255,255,0.35)' : 'rgba(120,53,15,0.32)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y, DRAW_BALL_R * 0.62, t * 0.004, t * 0.004 + 1.4);
    c.stroke();
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const r of rings) {
      const k = clamp(r.life / r.max, 0, 1);
      c.save();
      c.globalAlpha = 1 - k;
      c.strokeStyle = r.color;
      c.lineWidth = 3 * (1 - k) + 0.6;
      c.beginPath();
      c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2)), 0, TAU);
      c.stroke();
      c.restore();
    }
    for (const p of particles) {
      const k = clamp(p.life / p.max, 0, 1);
      c.save();
      c.globalAlpha = 1 - k * k;
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.star) {
        drawStar(c, 0, 0, p.size * 1.3, p.color);
      } else {
        rr(c, -p.size / 2, -p.size / 2, p.size, p.size * 0.7, 1.2);
        c.fill();
      }
      c.restore();
    }
    for (const p of popups) {
      const k = clamp(p.life / p.max, 0, 1);
      c.save();
      c.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.pow(Math.max(0, (k - 0.6) / 0.4), 2);
      c.font = `800 ${p.size}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(15,23,42,0.62)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }
  }

  function drawBanner(c: CanvasRenderingContext2D): void {
    if (!banner) return;
    const k = clamp(banner.life / banner.max, 0, 1);
    const pop = k < 0.18 ? 0.72 + (k / 0.18) * 0.28 : 1;
    c.save();
    c.globalAlpha = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
    c.translate(W / 2, 230);
    c.scale(pop, pop);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 34px ${FONT}`;
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(15,23,42,0.66)';
    c.strokeText(banner.text, 0, 0);
    c.fillStyle = banner.color;
    c.fillText(banner.text, 0, 0);
    if (banner.sub) {
      c.font = `700 13px ${FONT}`;
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(15,23,42,0.6)';
      c.strokeText(banner.sub, 0, 30);
      c.fillStyle = '#f8fafc';
      c.fillText(banner.sub, 0, 30);
    }
    c.restore();
  }

  function drawPill(c: CanvasRenderingContext2D, x: number, y: number, text: string, align: 'left' | 'right' | 'center', h = 24): number {
    c.save();
    c.font = `700 11.5px ${FONT}`;
    const tw = c.measureText(text).width;
    const w = tw + 20;
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    c.fillStyle = look.pillBg;
    rr(c, left, y, w, h, h / 2);
    c.fill();
    c.fillStyle = look.pillFg;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(text, left + 10, y + h / 2 + 0.5);
    c.restore();
    return w;
  }

  function drawHud(c: CanvasRenderingContext2D, d: DrawLevelDef): void {
    drawPill(c, 14, 12, `${packSpec.name} · ${d.name}`, 'left', 24);
    drawPill(c, W - 14, 12, `墨 ${Math.round(state.inkUsed)}/${Math.round(state.inkBudget)}`, 'right', 24);

    // timer bar during run (or full while drawing)
    const ratio = state.phase === 'running' ? clamp(1 - state.levelTimeMs / DRAW_LEVEL_TIME_MS, 0, 1) : 1;
    const barX = 16;
    const barY = 42;
    const barW = W - 32;
    c.save();
    c.fillStyle = look.dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
    rr(c, barX, barY, barW, 4, 2);
    c.fill();
    c.fillStyle = ratio < 0.28 ? '#f87171' : state.phase === 'running' ? look.accent : look.dark ? 'rgba(255,255,255,0.35)' : 'rgba(15,23,42,0.28)';
    rr(c, barX, barY, Math.max(2, barW * ratio), 4, 2);
    c.fill();
    c.restore();

    // bottom helper pills
    if (best) drawPill(c, 14, H - 30, `最佳 ${best.stars}★ · ${best.score}`, 'left', 22);
    drawPill(c, W - 14, H - 30, `三星线 ${state.par}`, 'right', 22);

    // drawing progress ring around live points? show remaining ink as small pill near bottom-center during drag
    if (drawing && livePoints.length >= 2) {
      const used = Math.min(state.inkBudget, liveLength());
      const pct = clamp(used / state.inkBudget, 0, 1);
      const label = pct >= 0.999 ? '墨量已满' : `墨 ${Math.round(used)}/${Math.round(state.inkBudget)}`;
      drawPill(c, W / 2, H - 32, label, 'center', 22);
    }
    if (isNewBest && state.phase !== 'done') {
      drawPill(c, W / 2, 60, '新纪录！', 'center', 22);
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = look.bgA;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = visualMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.23 + 1.1) * shakeAmp * k;
      sy = Math.cos(t * 0.31) * shakeAmp * k * 0.8;
    }

    const d = def();
    c.save();
    c.translate(sx, sy);
    drawBackground(c, t);
    drawCup(c, d, t);
    drawWalls(c, d);
    drawHazards(c, d, t);
    drawHint(c, t);
    if (state.stroke.length >= 2) drawStroke(c, state.stroke, drawing ? 0.3 : 1, true);
    if (drawing && livePoints.length >= 2) drawStroke(c, livePoints, 0.92, true);
    drawBallAndTrail(c, t);
    drawEffects(c);
    drawBanner(c);
    drawHud(c, d);

    if (flashMs > 0 && flashMax > 0) {
      c.save();
      c.globalAlpha = flashMs / flashMax;
      c.fillStyle = flashColor;
      rr(c, 2, 2, W - 4, H - 4, 24);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // ---------- boot ----------

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[physics-draw] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}