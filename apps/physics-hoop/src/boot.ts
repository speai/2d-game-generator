import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import { ballisticPoint } from '@games/physics';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  HOOP_FLOOR_Y,
  HOOP_GRAVITY,
  HOOP_H,
  HOOP_START_X,
  HOOP_START_Y,
  HOOP_TIME_MS,
  HOOP_W,
  aimHoopVelocity,
  createStateHoop,
  dispatchHoop,
  normalizeConfigHoop,
  tickHoop,
  type ConfigHoop,
  type HoopDistance,
  type HoopEvent,
  type HoopMode,
  type StateHoop,
} from '@games/kernel-hoop';

export interface GameHoopOptions {
  distance?: HoopDistance;
  mode?: HoopMode;
}

export interface BootHoopConfig {
  brand: BrandConfig;
  game?: GameHoopOptions;
}

const DIST_LABEL: Record<HoopDistance, string> = { near: '近距离', mid: '标准距离', far: '三分远投' };
const MODE_LABEL: Record<HoopMode, string> = { timed: '限时 60 秒', streak: '连中挑战' };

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

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

interface AimPoint {
  x: number;
  y: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootHoop({ brand, game }: BootHoopConfig): void {
  const cfg: ConfigHoop = normalizeConfigHoop(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `physics-hoop:best:${cfg.distance}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const madeEl = $('#made');
  const streakEl = $('#streak');
  const timeEl = $('#time');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: HOOP_W,
    logicalHeight: HOOP_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateHoop = createStateHoop(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let tipVisible = true;
  let dragging = false;
  let aim: AimPoint | null = null;
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      bgGlow: get('--bg-glow', '#fff3dc'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f3eee4'),
      surface3: get('--surface-3', '#e7e0d3'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
      accentSoft: get('--accent-soft', 'rgba(245,158,11,0.14)'),
      accentInk: get('--accent-ink', '#1b1405'),
    };
  }

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => {
        palette = readPalette();
        draw();
      },
    },
  });
  palette = readPalette();

  // ---------- HUD ----------

  function updateHud(): void {
    const clock = cfg.mode === 'timed' ? fmtClock(state.timeLeftMs) : '∞';
    const sig = `${state.score}:${state.made}:${state.attempts}:${state.streak}:${clock}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(scoreEl, String(state.score));
    setText(madeEl, `${state.made}/${state.attempts}`);
    setText(streakEl, `x${state.streak}`);
    setText(timeEl, clock);
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  // ---------- simulation ----------

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 36, HOOP_W - 36), y: clamp(y, 26, HOOP_H - 40), text, life: 0, max: 900, color });
  }

  function handleEvents(events: HoopEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        sfx.play('flap');
        hapticCue('tap');
        setTipVisible(false);
        updateHud();
      } else if (ev.type === 'made') {
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
        sfx.play('match', { semitone: Math.min(ev.streak - 1, 6) * 2 });
        hapticCue(ev.streak >= 2 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        if (ev.streak >= 2) pulseClass(streakEl, 'is-bumped');
        const label = ev.perfect ? '空心' : '命中';
        pushPopup(ev.x, ev.y - 22, `+${ev.points} ${label}`, palette.accentStrong);
        chrome.toast(
          `${ev.perfect ? '空心球！' : '命中！'} +${ev.points}${ev.streak >= 2 ? ` · 连中 x${ev.streak}` : ''}`,
          900,
        );
        updateHud();
      } else if (ev.type === 'miss') {
        sfx.play('miss');
        hapticCue('fail');
        pushPopup(ev.x, HOOP_FLOOR_Y - 36, '偏了', palette.textDim);
        updateHud();
      } else if (ev.type === 'reset') {
        updateHud();
      } else if (ev.type === 'over') {
        handleOver(ev.reason);
      }
    }
  }

  function handleOver(reason: 'time' | 'miss'): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('over', { delay: 0.15 });
    if (record) sfx.play('record', { delay: 0.4 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      if (reason === 'time') {
        setText(modalEyebrow, 'TIME UP');
        setText(modalTitle, '时间到！');
      } else {
        setText(modalEyebrow, 'STREAK OVER');
        setText(modalTitle, '连中断了');
      }
      setText(
        modalText,
        `命中 ${state.made}/${state.attempts} · 最高连中 ${state.bestStreak}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 520);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    if (state.status !== 'playing') {
      updateHud();
      return;
    }
    const res = tickHoop(state, dtMs);
    state = res.state;
    if (res.events.length > 0) handleEvents(res.events);
    updateHud();
  }

  // ---------- flow ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    dragging = false;
    aim = null;
    bestAtStart = best;
    state = createStateHoop(newSeed(), cfg);
    lastHud = '';
    setTipVisible(true);
    updateHud();
    draw();
    chrome.toast(`${DIST_LABEL[cfg.distance]} · ${MODE_LABEL[cfg.mode]}`, 1600);
  }

  // ---------- canvas drawing (logical world 360 × 520) ----------

  function rr(x: number, y: number, w: number, h: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function drawBall(x: number, y: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const spin = state.attempts * 0.7 + (x + y) * 0.012;
    c.save();
    c.translate(x, y);
    c.rotate(spin);
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = palette.accent;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.text;
    c.stroke();
    c.save();
    c.beginPath();
    c.arc(0, 0, r - 1, 0, Math.PI * 2);
    c.clip();
    c.strokeStyle = 'rgba(0,0,0,0.34)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-r, 0);
    c.lineTo(r, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(0, r);
    c.stroke();
    c.beginPath();
    c.arc(-r * 1.05, 0, r * 1.05, -0.95, 0.95);
    c.stroke();
    c.beginPath();
    c.arc(r * 1.05, 0, r * 1.05, Math.PI - 0.95, Math.PI + 0.95);
    c.stroke();
    c.restore();
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    // Wall + floor.
    const bg = c.createLinearGradient(0, 0, 0, HOOP_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.7, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, HOOP_W, HOOP_H);

    c.fillStyle = palette.surface2;
    c.fillRect(0, HOOP_FLOOR_Y, HOOP_W, HOOP_H - HOOP_FLOOR_Y);
    c.fillStyle = palette.surface3;
    c.fillRect(0, HOOP_FLOOR_Y, HOOP_W, 4);
    c.save();
    c.globalAlpha = 0.5;
    c.strokeStyle = palette.textDim;
    c.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const ly = HOOP_FLOOR_Y + 12 + i * 9;
      c.beginPath();
      c.moveTo(14 + (i % 2) * 16, ly);
      c.lineTo(HOOP_W - 14 - (i % 2) * 16, ly);
      c.stroke();
    }
    c.restore();

    // Rim & net.
    const h = state.hoop;
    const rimLeft = h.x - h.rimHalf;
    const rimRight = h.x + h.rimHalf;
    c.save();
    c.strokeStyle = palette.surface3;
    c.lineWidth = 1.6;
    for (let i = 0; i <= 6; i++) {
      const nx = rimLeft + ((rimRight - rimLeft) * i) / 6;
      const sway = Math.sin(i * 1.4) * 3;
      c.beginPath();
      c.moveTo(nx, h.y + 2);
      c.quadraticCurveTo(nx + swing(nx), h.y + 16, nx + (nx - h.x) * 0.12 + sway * 0.3, h.y + 32);
      c.stroke();
    }
    for (let row = 1; row <= 2; row++) {
      const wy = h.y + 2 + row * 10;
      c.beginPath();
      for (let i = 0; i <= 6; i++) {
        const nx = rimLeft + ((rimRight - rimLeft) * i) / 6 + (i - 3) * row * 0.8;
        if (i === 0) c.moveTo(nx, wy);
        else c.lineTo(nx, wy);
      }
      c.stroke();
    }
    c.restore();

    // Backboard.
    rr(h.boardX, h.boardTop, 9, h.boardBottom - h.boardTop, 4);
    c.fillStyle = palette.surface;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = palette.surface3;
    c.stroke();
    rr(h.boardX + 2.5, h.y - 26, 4, 22, 2);
    c.fillStyle = palette.accentSoft;
    c.fill();

    // Rim.
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 5;
    c.strokeStyle = palette.accentStrong;
    c.beginPath();
    c.moveTo(rimLeft, h.y);
    c.lineTo(rimRight, h.y);
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = palette.accentInk;
    c.globalAlpha = 0.35;
    c.beginPath();
    c.moveTo(rimLeft + 2, h.y - 1.5);
    c.lineTo(rimRight - 2, h.y - 1.5);
    c.stroke();
    c.restore();

    // Shooter marker / start spot.
    c.save();
    c.globalAlpha = 0.7;
    c.strokeStyle = palette.surface3;
    c.lineWidth = 2;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.ellipse(HOOP_START_X, HOOP_FLOOR_Y - 2, 26, 7, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Aim preview.
    if (dragging && aim && !state.shotActive && state.resetMs <= 0 && state.status === 'playing') {
      const vel = aimHoopVelocity(HOOP_START_X, HOOP_START_Y, aim.x, aim.y);
      c.save();
      c.strokeStyle = palette.accentStrong;
      c.globalAlpha = 0.32;
      c.lineWidth = 1.4;
      c.setLineDash([4, 5]);
      c.beginPath();
      c.moveTo(HOOP_START_X, HOOP_START_Y);
      c.lineTo(aim.x, aim.y);
      c.stroke();
      c.setLineDash([]);
      for (let i = 1; i <= 22; i++) {
        const t = i * 0.055;
        const pt = ballisticPoint(HOOP_START_X, HOOP_START_Y, vel.vx, vel.vy, HOOP_GRAVITY, t);
        if (pt.x < 4 || pt.x > HOOP_W - 4 || pt.y > HOOP_FLOOR_Y - 4 || pt.y < -16) break;
        c.globalAlpha = 0.72 - i * 0.022;
        c.fillStyle = palette.accentStrong;
        c.beginPath();
        c.arc(pt.x, pt.y, 2.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.save();
      c.globalAlpha = 0.8;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(aim.x, aim.y, 9, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(aim.x - 13, aim.y);
      c.lineTo(aim.x + 13, aim.y);
      c.moveTo(aim.x, aim.y - 13);
      c.lineTo(aim.x, aim.y + 13);
      c.stroke();
      c.restore();
    }

    // Ball shadow.
    const b = state.ball;
    const shadowScale = clamp(1 - (HOOP_FLOOR_Y - b.y) / 420, 0.25, 1);
    c.save();
    c.globalAlpha = 0.15 * shadowScale;
    c.fillStyle = palette.text;
    c.beginPath();
    c.ellipse(b.x, HOOP_FLOOR_Y - 1, b.r * shadowScale, b.r * 0.4 * shadowScale, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    drawBall(b.x, b.y, b.r);

    // Floating popups.
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.fillStyle = p.color;
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.text, p.x, p.y - k * 26);
      c.restore();
    }
  }

  function swing(nx: number): number {
    const d = (nx - state.hoop.x) / state.hoop.rimHalf;
    return d * 2.4;
  }

  // ---------- input ----------

  function canAim(): boolean {
    return state.status === 'playing' && !state.shotActive && state.resetMs <= 0;
  }

  function aimFromEvent(e: PointerEvent): AimPoint {
    const rect = stageEl.getBoundingClientRect();
    const p = view.clientToLogical(e.clientX, e.clientY, rect);
    return { x: clamp(p.x, 8, HOOP_W - 8), y: clamp(p.y, 8, HOOP_H - 8) };
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (!canAim()) return;
    e.preventDefault();
    sfx.unlock();
    dragging = true;
    aim = aimFromEvent(e);
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    e.preventDefault();
    aim = aimFromEvent(e);
  });
  function finishAim(e: PointerEvent, shoot: boolean): void {
    if (!dragging) return;
    dragging = false;
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const point = aim;
    aim = null;
    if (!shoot || !point || !canAim()) return;
    const vel = aimHoopVelocity(HOOP_START_X, HOOP_START_Y, point.x, point.y);
    const res = dispatchHoop(state, { type: 'shoot', vx: vel.vx, vy: vel.vy });
    if (res.events.length === 0) {
      chrome.toast('拖远一点再松手，力度太小啦', 900);
      return;
    }
    state = res.state;
    handleEvents(res.events);
  }
  stageEl.addEventListener('pointerup', (e) => finishAim(e, true));
  stageEl.addEventListener('pointercancel', (e) => finishAim(e, false));
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[hoop] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  view.observe(stageEl, onViewportChange);
  updateHud();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${DIST_LABEL[cfg.distance]} · ${MODE_LABEL[cfg.mode]}`, 1800);
  void HOOP_TIME_MS;
}