import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  WORLD_H,
  WORLD_W,
  createInitialState,
  dispatch,
  normalizeConfigSlice,
  type ConfigSlice,
  type EventSlice,
  type SliceFruitKind,
  type SliceSpeed,
  type StateSlice,
} from '@games/kernel-slice';

export type GameSliceOptions = ConfigSlice;

export interface BootSliceConfig {
  brand: BrandConfig;
  game?: GameSliceOptions;
}

const SPEED_LABEL: Record<SliceSpeed, string> = { slow: '悠闲', normal: '标准', fast: '疾速' };

const FRUIT_COLOR: Record<SliceFruitKind, string> = {
  watermelon: '#2f9e44',
  orange: '#f97316',
  apple: '#e11d48',
  lemon: '#eab308',
  kiwi: '#84cc16',
  bomb: '#1f2937',
};

interface Palette {
  bg: string;
  bgGlow: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentInk: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

function todayKey(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dailySeedForDate(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function bootSlice({ brand, game }: BootSliceConfig): void {
  const cfg = normalizeConfigSlice(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `slice:best:${cfg.speed}:${cfg.bombs}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#start-tip');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const livesEl = $('#lives');
  const timeEl = $('#time');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateSlice = createInitialState(newSeed(), cfg);
  let daily = false;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastCombo = -1;
  let lastLives = -1;
  let lastTime = -1;
  let lastBest = -1;
  let tipVisible = true;
  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const trail: TrailPoint[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#fff5f7'),
      bgGlow: get('--bg-glow', '#ffe4ec'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f7e9ee'),
      surface3: get('--surface-3', '#eed9e1'),
      text: get('--text', '#3f2a33'),
      textDim: get('--text-dim', '#9a7f8a'),
      accent: get('--accent', '#ec4899'),
      accentStrong: get('--accent-strong', '#db2777'),
      accentSoft: get('--accent-soft', 'rgba(236,72,153,0.16)'),
      accentInk: get('--accent-ink', '#2a0b18'),
    };
  }

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(daily),
      onTheme: () => {
        palette = readPalette();
        draw();
      },
    },
  });
  palette = readPalette();
  watchReducedMotion((reduced) => {
    reducedMotion = reduced;
    if (reduced) stageEl.classList.remove('is-shake');
    draw();
  });

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        const dpr = window.devicePixelRatio || 1;
        if (dpr !== lastDpr) {
          lastDpr = dpr;
          const rect = stageEl.getBoundingClientRect();
          view.resize(rect.width, rect.height, dpr);
          view.syncCanvas(canvas);
          publishProbe();
        }
        draw();
      },
      onError: (error) => console.error('[slice] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function spawnSplash(x: number, y: number, kind: SliceFruitKind): void {
    const color = FRUIT_COLOR[kind];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const sp = 90 + Math.random() * 130;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: 2.5 + Math.random() * 3,
        life: 0,
        max: 420 + Math.random() * 180,
        color,
      });
    }
  }

  function handleEvents(events: EventSlice[]): void {
    for (const ev of events) {
      if (ev.type === 'slice') {
        sfx.play('match', { semitone: Math.min(ev.combo, 6) * 2 });
        hapticCue(ev.combo >= 3 ? 'combo' : 'hit');
        spawnSplash(ev.x, ev.y, ev.kind);
        popups.push({
          x: ev.x,
          y: ev.y - 14,
          text: `+${ev.score}`,
          life: 0,
          max: 620,
          color: ev.combo >= 3 ? palette.accentStrong : palette.text,
        });
      } else if (ev.type === 'multi') {
        sfx.play('combo');
        chrome.toast(`连斩 ×${ev.count} · +${ev.score}`, 900);
      } else if (ev.type === 'miss') {
        sfx.play('fail');
        hapticCue('fail');
        if (!reducedMotion) pulseClass(stageEl, 'is-shake');
      } else if (ev.type === 'bomb') {
        sfx.play('boom');
        hapticCue('fail');
        if (!reducedMotion) pulseClass(stageEl, 'is-shake');
        spawnSplash(ev.x, ev.y, 'bomb');
        handleEnd('bomb');
      } else if (ev.type === 'over') {
        handleEnd(ev.reason);
      }
    }
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
    updateStats();
    syncTip();
  }

  function stepSim(dtMs: number): void {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i] as Particle;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 900 * (dtMs / 1000);
      p.x += p.vx * (dtMs / 1000);
      p.y += p.vy * (dtMs / 1000);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      p.y -= 28 * (dtMs / 1000);
      if (p.life >= p.max) popups.splice(i, 1);
    }
    const now = performance.now();
    while (trail.length > 0 && now - (trail[0] as TrailPoint).t > 230) trail.shift();

    if (state.status !== 'playing') return;
    const res = dispatch(state, { type: 'tick', dtMs });
    state = res.state;
    if (res.events.length === 0) {
      updateStats();
      syncTip();
      return;
    }
    handleEvents(res.events);
  }

  function handleEnd(reason: 'time' | 'lives' | 'bomb'): void {
    if (roundEnded) return;
    roundEnded = true;
    if (state.score > bestAtStart && state.score >= best) sfx.play('record', { delay: 0.25 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      if (reason === 'time') {
        setText(modalEyebrow, 'TIME UP');
        setText(modalTitle, '时间到！');
        setText(modalText, `切了 ${state.sliced} 个水果 · 最高连击 x${state.maxCombo}${state.score >= bestAtStart && state.score > 0 ? ' · 新纪录！' : ''}`);
      } else if (reason === 'lives') {
        setText(modalEyebrow, 'TOO MANY MISSES');
        setText(modalTitle, '水果漏太多啦');
        setText(modalText, `切了 ${state.sliced} 个水果 · 最高连击 x${state.maxCombo}`);
      } else {
        setText(modalEyebrow, 'BOOM');
        setText(modalTitle, '切到炸弹了');
        setText(modalText, `切了 ${state.sliced} 个水果 · 最高连击 x${state.maxCombo}`);
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 480);
  }

  // ---------- HUD ----------

  function hearts(lives: number): string {
    const n = Math.max(0, Math.min(3, lives));
    return '♥'.repeat(n) + '♡'.repeat(3 - n);
  }

  function fmtClock(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function updateStats(): void {
    if (state.score !== lastScore) {
      if (lastScore >= 0 && state.score > lastScore) pulseClass(scoreEl, 'is-bumped');
      lastScore = state.score;
      setText(scoreEl, String(state.score));
    }
    if (state.combo !== lastCombo) {
      if (lastCombo >= 0 && state.combo > lastCombo && state.combo >= 2) pulseClass(comboEl, 'is-bumped');
      lastCombo = state.combo;
      setText(comboEl, `x${state.combo}`);
    }
    if (state.lives !== lastLives) {
      lastLives = state.lives;
      setText(livesEl, hearts(state.lives));
    }
    const sec = Math.ceil(state.timeLeftMs / 1000);
    if (sec !== lastTime) {
      lastTime = sec;
      setText(timeEl, fmtClock(state.timeLeftMs));
    }
    if (best !== lastBest) {
      lastBest = best;
      setText(bestElOrNull(), String(best));
    }
    setText(dailyBtn, daily ? '每日挑战 · 开' : '每日挑战');
    dailyBtn.setAttribute('aria-pressed', String(daily));
    dailyBtn.classList.toggle('is-active', daily);
  }

  function bestElOrNull(): HTMLElement {
    return modalBest;
  }

  function syncTip(): void {
    const show = state.status === 'playing' && (state.sliced === 0 && state.elapsedMs < 3600);
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  // ---------- flow ----------

  function newGame(useDaily: boolean): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    particles.length = 0;
    popups.length = 0;
    trail.length = 0;
    bestAtStart = best;
    const seed = useDaily ? dailySeedForDate(todayKey()) : newSeed();
    state = createInitialState(seed, cfg);
    lastScore = -1;
    lastCombo = -1;
    lastLives = -1;
    lastTime = -1;
    tipVisible = !(state.sliced === 0 && state.elapsedMs < 3600);
    updateStats();
    syncTip();
    draw();
  }

  // ---------- drawing ----------

  function drawFruit(x: number, y: number, r: number, kind: SliceFruitKind): void {
    const c = ctx as CanvasRenderingContext2D;
    const color = FRUIT_COLOR[kind];
    if (kind === 'bomb') {
      // danger halo
      c.save();
      c.globalAlpha = 0.18;
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.arc(x, y, r + 5, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      c.save();
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x + r * 0.35, y - r * 0.85);
      c.quadraticCurveTo(x + r * 0.75, y - r * 1.35, x + r * 0.55, y - r * 1.6);
      c.stroke();
      c.beginPath();
      c.arc(x + r * 0.55, y - r * 1.62, 3.2, 0, Math.PI * 2);
      c.fillStyle = '#fbbf24';
      c.fill();
      c.restore();
      c.save();
      c.globalAlpha = 0.7;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(x - r * 0.32, y - r * 0.3, r * 0.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
      return;
    }
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    // inner face
    c.save();
    if (kind === 'watermelon') {
      c.strokeStyle = 'rgba(16, 70, 30, 0.45)';
      c.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        c.beginPath();
        c.arc(x + i * 8, y, r * 0.82, -1.05, 1.05);
        c.stroke();
      }
    } else if (kind === 'kiwi') {
      c.fillStyle = '#d9f99d';
      c.beginPath();
      c.arc(x, y, r * 0.62, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#365314';
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        c.beginPath();
        c.arc(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32, 1.4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (kind === 'orange' || kind === 'lemon') {
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
        c.stroke();
      }
    } else {
      // apple leaf + stem
      c.strokeStyle = '#713f12';
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y - r * 0.85);
      c.lineTo(x + 3, y - r * 1.2);
      c.stroke();
      c.fillStyle = '#22c55e';
      c.beginPath();
      c.ellipse(x + 8, y - r * 1.05, 5.5, 3, -0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.save();
    c.globalAlpha = 0.4;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x - r * 0.32, y - r * 0.38, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.55, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // soft decorative blobs
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = palette.accentSoft;
    c.beginPath();
    c.arc(48, 96, 76, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(318, 540, 96, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // bottom board strip
    c.save();
    c.globalAlpha = 0.14;
    c.fillStyle = palette.text;
    c.fillRect(0, WORLD_H - 70, WORLD_W, 70);
    c.restore();

    for (const f of state.fruits) {
      if (f.alive) drawFruit(f.projectile.x, f.projectile.y, f.projectile.r, f.kind);
    }

    for (const p of particles) {
      const k = 1 - p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, k);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.r * (0.6 + k * 0.5), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // blade trail
    if (trail.length >= 2) {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        c.beginPath();
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1] as TrailPoint;
          const b = trail[i] as TrailPoint;
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
        }
        c.lineWidth = pass === 0 ? 7 : 3;
        c.strokeStyle = pass === 0 ? palette.accentSoft : palette.accent;
        c.globalAlpha = pass === 0 ? 0.85 : 0.95;
        c.stroke();
      }
      c.restore();
      // fade tail dot
      const head = trail[trail.length - 1] as TrailPoint;
      c.save();
      c.globalAlpha = 0.75;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(head.x, head.y, 3.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    for (const p of popups) {
      const k = 1 - p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, k * 1.4));
      c.font = '800 18px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }

    // combo ring hint around fruit when combo >= 3
    if (state.combo >= 3 && state.status === 'playing') {
      c.save();
      c.globalAlpha = 0.7 + Math.sin(now / 160) * 0.2;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 2;
      c.strokeRect(10, 10, WORLD_W - 20, WORLD_H - 20);
      c.restore();
    }
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    publishProbe();
    draw();
  }

  // ---------- input ----------

  let slicing = false;
  let lastPt: { x: number; y: number } | null = null;

  function pointFromEvent(e: PointerEvent): { x: number; y: number; inside: boolean } {
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    return { x: p.x, y: p.y, inside: p.insideViewport };
  }

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    if (state.status !== 'playing') return;
    const pt = pointFromEvent(e);
    if (!pt.inside) return;
    slicing = true;
    lastPt = { x: pt.x, y: pt.y };
    trail.length = 0;
    trail.push({ x: pt.x, y: pt.y, t: performance.now() });
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers have no active pointer to capture */
    }
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!slicing || state.status !== 'playing') return;
    const pt = pointFromEvent(e);
    if (!pt.inside) return;
    const now = performance.now();
    trail.push({ x: pt.x, y: pt.y, t: now });
    if (trail.length > 22) trail.shift();
    const from = lastPt ?? { x: pt.x, y: pt.y };
    const dist = Math.hypot(pt.x - from.x, pt.y - from.y);
    if (dist >= 5) {
      const res = dispatch(state, { type: 'slice', x1: from.x, y1: from.y, x2: pt.x, y2: pt.y });
      if (res.events.some((ev) => ev.type === 'invalid')) {
        lastPt = { x: pt.x, y: pt.y };
        return;
      }
      state = res.state;
      handleEvents(res.events);
    }
    lastPt = { x: pt.x, y: pt.y };
  });

  const endSwipe = (): void => {
    slicing = false;
    lastPt = null;
  };
  stageEl.addEventListener('pointerup', endSwipe);
  stageEl.addEventListener('pointercancel', endSwipe);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame(daily);
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  dailyBtn.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('click');
    daily = !daily;
    newGame(daily);
    chrome.toast(daily ? `每日挑战 ${todayKey()} · 同一日期同一出果序列` : '已切回随机模式', 1600);
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame(daily);
  });

  // ---------- boot ----------

  view.observe(stageEl, onViewportChange);
  updateStats();
  syncTip();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`节奏：${SPEED_LABEL[cfg.speed]} · 炸弹密度：${cfg.bombs === 'few' ? '低' : cfg.bombs === 'normal' ? '中' : '高'}`, 1800);
}