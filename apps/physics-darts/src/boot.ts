import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  bindAimDrag,
  clamp,
  createAimStepper,
  drawDottedPath,
  drawPowerArc,
  normalize as norm2,
  type AimStepper,
  type AimVector,
  type Vec2,
} from '@games/aim';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  DARTS_BOARD_R,
  DARTS_BOARD_X,
  DARTS_BOARD_Y,
  DARTS_DOUBLE_IN,
  DARTS_DOUBLE_OUT,
  DARTS_H,
  DARTS_INNER_BULL,
  DARTS_MIN_DRAG,
  DARTS_OUTER_BULL,
  DARTS_SECTORS,
  DARTS_THROW_X,
  DARTS_THROW_Y,
  DARTS_TRIPLE_IN,
  DARTS_TRIPLE_OUT,
  DARTS_W,
  createStateDarts,
  dartsLeft,
  dartsSwayRadius,
  dispatchDarts,
  normalizeConfigDarts,
  type ConfigDarts,
  type DartHit,
  type DartsCount,
  type DartsDifficulty,
  type DartsEvent,
  type StateDarts,
} from '@games/kernel-darts';

export interface GameDartsOptions {
  difficulty?: DartsDifficulty;
  darts?: DartsCount;
}

export interface BootDartsConfig {
  brand: BrandConfig;
  game?: GameDartsOptions;
}

const DIFF_LABEL: Record<DartsDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const MAX_DRAG = 300;
const MIN_POWER = DARTS_MIN_DRAG / MAX_DRAG;
const KEY_AIM_RADIUS = 222;
const FLIGHT_MS = 300;
const SURROUND_R = 142;

interface Palette {
  bg: string;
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

interface Flight {
  hit: DartHit;
  t: number;
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function bootDarts({ brand, game }: BootDartsConfig): void {
  const cfg: ConfigDarts = normalizeConfigDarts(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `darts:best:${cfg.difficulty}:${cfg.darts}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const lastEl = $('#last');
  const bestEl = $('#best');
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
    logicalWidth: DARTS_W,
    logicalHeight: DARTS_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateDarts = createStateDarts(newSeed(), cfg);
  let flight: Flight | null = null;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let tipVisible = true;
  let pointerAim: AimVector | null = null;
  let keyboardAim = false;
  const stepper: AimStepper = createAimStepper({ dirX: 0, dirY: -1, power: 0.78 });
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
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

  function updateHud(): void {
    const lastLabel = state.lastHit ? state.lastHit.label : '—';
    const sig = `${state.score}:${state.dartsThrown}:${state.status}:${lastLabel}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(leftEl, String(dartsLeft(state)));
      setText(lastEl, lastLabel);
    }
    setText(bestEl, String(best));
    stageEl.dataset.status = state.status;
    stageEl.dataset.difficulty = cfg.difficulty;
    stageEl.dataset.darts = String(cfg.darts);
    stageEl.dataset.thrown = String(state.dartsThrown);
    stageEl.dataset.left = String(dartsLeft(state));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.last = state.lastHit ? state.lastHit.label : '';
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 54, DARTS_W - 54), y: clamp(y, 34, DARTS_H - 40), text, life: 0, max: 950, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function landHit(hit: DartHit): void {
    const score = hit.score;
    const text = score > 0 ? `${hit.label} +${score}` : '脱靶';
    const color = score >= 50 ? '#fde047' : score >= 30 ? '#fbbf24' : score > 0 ? '#f8fafc' : '#fca5a5';
    pushPopup(hit.x, Math.max(26, hit.y - 22), text, color);
    if (score >= 50) {
      sfx.play('match');
      hapticCue('success');
    } else if (score > 0) {
      sfx.play('score');
      hapticCue('tap');
    } else {
      sfx.play('miss');
      hapticCue('fail');
    }
    chrome.toast(score > 0 ? `${hit.label}！+${score} 分` : '脱靶，下一镖稳住', 850);
  }

  function handleEvents(events: DartsEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'hit') {
        recordBest();
        sfx.play('hit');
        hapticCue('tap');
        setTipVisible(false);
        flight = { hit: ev.hit, t: 0 };
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function handleOver(ev: Extract<DartsEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('over', { delay: 0.2 });
    if (record) sfx.play('record', { delay: 0.48 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'GAME OVER');
      setText(modalTitle, ev.darts === 3 ? '三镖投完！' : '五镖投完！');
      setText(
        modalText,
        `共 ${ev.darts} 镖 · 总分 ${ev.score} · 最高单镖 ${ev.bestHit}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 820);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    if (flight) {
      flight.t += dtMs / FLIGHT_MS;
      if (flight.t >= 1) {
        const hit = flight.hit;
        flight = null;
        landHit(hit);
      }
    }
    updateHud();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    flight = null;
    pointerAim = null;
    keyboardAim = false;
    bestAtStart = best;
    state = createStateDarts(newSeed(), cfg);
    stepper.aim = { dirX: 0, dirY: -1, power: 0.78, distance: 0.78 * 120, angle: -Math.PI / 2 };
    lastHud = '';
    setTipVisible(true);
    updateHud();
    draw();
    chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · 每局 ${cfg.darts} 镖`, 1600);
  }

  function shootDart(aimX: number, aimY: number, power: number): void {
    if (state.status !== 'playing' || flight) return;
    const res = dispatchDarts(state, { type: 'throw', aimX, aimY, power });
    if (res.events.length === 0) {
      chrome.toast('往靶面方向拖远一点再松手', 900);
      return;
    }
    state = res.state;
    keyboardAim = false;
    pointerAim = null;
    handleEvents(res.events);
  }

  function pointFromAim(a: AimVector, keyboard: boolean): Vec2 {
    const len = keyboard ? KEY_AIM_RADIUS : a.distance;
    return { x: DARTS_THROW_X + a.dirX * len, y: DARTS_THROW_Y + a.dirY * len };
  }

  // ---------- canvas drawing ----------

  function rr(x: number, y: number, w: number, h: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const rad2 = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad2, y);
    c.arcTo(x + w, y, x + w, y + h, rad2);
    c.arcTo(x + w, y + h, x, y + h, rad2);
    c.arcTo(x, y + h, x, y, rad2);
    c.arcTo(x, y, x + w, y, rad2);
    c.closePath();
  }

  function drawBand(k: number, r0: number, r1: number, color: string): void {
    const c = ctx as CanvasRenderingContext2D;
    const start = rad(-99 + k * 18);
    const end = start + rad(18);
    c.beginPath();
    c.arc(DARTS_BOARD_X, DARTS_BOARD_Y, r1, start, end);
    c.arc(DARTS_BOARD_X, DARTS_BOARD_Y, r0, end, start, true);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }

  function drawBoard(): void {
    const c = ctx as CanvasRenderingContext2D;
    const bx = DARTS_BOARD_X;
    const by = DARTS_BOARD_Y;

    // Surround.
    c.save();
    c.beginPath();
    c.arc(bx, by + 4, SURROUND_R + 3, 0, Math.PI * 2);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fill();
    c.beginPath();
    c.arc(bx, by, SURROUND_R, 0, Math.PI * 2);
    c.fillStyle = '#0d1526';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.stroke();
    c.restore();

    // Sector base + rings.
    for (let k = 0; k < 20; k++) {
      const base = k % 2 === 0 ? '#1e293b' : '#f1e3c2';
      const ring = k % 2 === 0 ? '#dc2626' : '#15803d';
      drawBand(k, DARTS_OUTER_BULL, DARTS_DOUBLE_OUT, base);
      drawBand(k, DARTS_TRIPLE_IN, DARTS_TRIPLE_OUT, ring);
      drawBand(k, DARTS_DOUBLE_IN, DARTS_DOUBLE_OUT, ring);
    }

    // Outer bull + inner bull.
    c.save();
    c.beginPath();
    c.arc(bx, by, DARTS_OUTER_BULL, 0, Math.PI * 2);
    c.fillStyle = '#15803d';
    c.fill();
    c.beginPath();
    c.arc(bx, by, DARTS_INNER_BULL, 0, Math.PI * 2);
    c.fillStyle = '#dc2626';
    c.fill();
    c.restore();

    // Spider wires.
    c.save();
    c.strokeStyle = 'rgba(226,232,240,0.42)';
    c.lineWidth = 0.9;
    for (let k = 0; k < 20; k++) {
      const a = rad(-99 + k * 18);
      c.beginPath();
      c.moveTo(bx + Math.cos(a) * DARTS_OUTER_BULL, by + Math.sin(a) * DARTS_OUTER_BULL);
      c.lineTo(bx + Math.cos(a) * DARTS_DOUBLE_OUT, by + Math.sin(a) * DARTS_DOUBLE_OUT);
      c.stroke();
    }
    for (const rr2 of [DARTS_DOUBLE_OUT, DARTS_DOUBLE_IN, DARTS_TRIPLE_OUT, DARTS_TRIPLE_IN, DARTS_OUTER_BULL, DARTS_INNER_BULL]) {
      c.beginPath();
      c.arc(bx, by, rr2, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();

    // Rim highlight.
    c.save();
    c.strokeStyle = 'rgba(248,250,252,0.16)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(bx, by, DARTS_BOARD_R - 1.5, Math.PI * 1.05, Math.PI * 1.55);
    c.stroke();
    c.restore();

    // Sector numbers.
    c.save();
    c.font = '800 11px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let k = 0; k < 20; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 20;
      const nx = bx + Math.cos(a) * 133.5;
      const ny = by + Math.sin(a) * 133.5;
      c.fillStyle = '#f8fafc';
      c.fillText(String(DARTS_SECTORS[k]), nx, ny + 0.5);
    }
    c.restore();
  }

  function drawStuckDart(hit: DartHit): void {
    const c = ctx as CanvasRenderingContext2D;
    const d = norm2(hit.x - DARTS_THROW_X, hit.y - DARTS_THROW_Y);
    const bx = -d.x;
    const by = -d.y;
    const tailX = hit.x + bx * 16;
    const tailY = hit.y + by * 16;
    const px = -by;
    const py = bx;
    c.save();
    // Shadow.
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(hit.x + 1, hit.y + 1.4);
    c.lineTo(tailX + 1, tailY + 1.4);
    c.stroke();
    // Shaft.
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(hit.x, hit.y);
    c.lineTo(tailX, tailY);
    c.stroke();
    // Flight fins.
    c.fillStyle = hit.multiplier >= 2 ? '#fbbf24' : '#f43f5e';
    c.beginPath();
    c.moveTo(tailX, tailY);
    c.lineTo(tailX + bx * 5 + px * 4.2, tailY + by * 5 + py * 4.2);
    c.lineTo(tailX + bx * 1.5 - px * 3.2, tailY + by * 1.5 - py * 3.2);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(tailX, tailY);
    c.lineTo(tailX + bx * 5 - px * 4.2, tailY + by * 5 - py * 4.2);
    c.lineTo(tailX + bx * 1.5 + px * 3.2, tailY + by * 1.5 + py * 3.2);
    c.closePath();
    c.fill();
    // Tip.
    c.beginPath();
    c.arc(hit.x, hit.y, 2.4, 0, Math.PI * 2);
    c.fillStyle = hit.score >= 50 ? '#fde047' : '#f8fafc';
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = '#0f172a';
    c.stroke();
    c.restore();
  }

  function drawFlyingDart(): void {
    if (!flight) return;
    const c = ctx as CanvasRenderingContext2D;
    const h = flight.hit;
    const t = clamp(flight.t, 0, 1);
    const tx = DARTS_THROW_X;
    const ty = DARTS_THROW_Y;
    const cx = (tx + h.x) / 2;
    const cy = Math.min(ty, h.y) - 44;
    const omt = 1 - t;
    const x = omt * omt * tx + 2 * omt * t * cx + t * t * h.x;
    const y = omt * omt * ty + 2 * omt * t * cy + t * t * h.y;
    const dx = 2 * omt * (cx - tx) + 2 * t * (h.x - cx);
    const dy = 2 * omt * (cy - ty) + 2 * t * (h.y - cy);
    const ang = Math.atan2(dy, dx);
    const scale = 0.7 + Math.sin(Math.PI * t) * 0.45;

    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(scale, scale);
    // Shaft along +x (tip forward).
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-15, 0);
    c.lineTo(4, 0);
    c.stroke();
    c.fillStyle = '#fbbf24';
    c.beginPath();
    c.moveTo(9, 0);
    c.lineTo(1, -3.2);
    c.lineTo(1, 3.2);
    c.closePath();
    c.fill();
    c.fillStyle = '#f43f5e';
    c.beginPath();
    c.moveTo(-15, 0);
    c.lineTo(-20, -4.4);
    c.lineTo(-10, 0);
    c.lineTo(-20, 4.4);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawAim(): void {
    if (state.status !== 'playing' || flight) return;
    const active = pointerAim ?? (keyboardAim ? stepper.aim : null);
    if (!active) return;
    if (Math.hypot(active.dirX, active.dirY) < 1e-6) return;
    const c = ctx as CanvasRenderingContext2D;
    const pt = pointFromAim(active, pointerAim === null);
    const sway = dartsSwayRadius(cfg.difficulty, active.power);

    // Dotted throw line.
    drawDottedPath(c, [{ x: DARTS_THROW_X, y: DARTS_THROW_Y }, pt], {
      color: '#fde047',
      alpha: 0.78,
      step: 10,
      dotRadius: 1.9,
    });

    // Sway circle.
    c.save();
    c.setLineDash([4, 4]);
    c.lineWidth = 3.4;
    c.strokeStyle = 'rgba(15,23,42,0.5)';
    c.beginPath();
    c.arc(pt.x, pt.y, sway, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 1.6;
    c.strokeStyle = '#fde047';
    c.beginPath();
    c.arc(pt.x, pt.y, sway, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    // Reticle.
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(15,23,42,0.55)';
    c.beginPath();
    c.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
    c.moveTo(pt.x - 14, pt.y);
    c.lineTo(pt.x + 14, pt.y);
    c.moveTo(pt.x, pt.y - 14);
    c.lineTo(pt.x, pt.y + 14);
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = '#fde047';
    c.beginPath();
    c.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
    c.moveTo(pt.x - 14, pt.y);
    c.lineTo(pt.x + 14, pt.y);
    c.moveTo(pt.x, pt.y - 14);
    c.lineTo(pt.x, pt.y + 14);
    c.stroke();
    c.restore();

    drawPowerArc(c, DARTS_THROW_X, DARTS_THROW_Y, 14, active.power, {
      color: '#f59e0b',
      baseColor: 'rgba(120,113,108,0.38)',
      lineWidth: 3.2,
      alpha: 0.95,
    });
  }

  function drawThrowZone(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Throw line.
    c.save();
    c.strokeStyle = palette.textDim;
    c.globalAlpha = 0.5;
    c.lineWidth = 1.4;
    c.setLineDash([6, 6]);
    c.beginPath();
    c.moveTo(46, DARTS_THROW_Y);
    c.lineTo(DARTS_W - 46, DARTS_THROW_Y);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;

    // Throw marker.
    c.beginPath();
    c.arc(DARTS_THROW_X, DARTS_THROW_Y, 8, 0, Math.PI * 2);
    c.fillStyle = palette.surface;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.accentStrong;
    c.stroke();
    c.beginPath();
    c.arc(DARTS_THROW_X, DARTS_THROW_Y, 2.8, 0, Math.PI * 2);
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.restore();

    // Remaining dart slots.
    const total = cfg.darts;
    const left = dartsLeft(state);
    c.save();
    for (let i = 0; i < total; i++) {
      const x = 180 + (i - (total - 1) / 2) * 20;
      const y = 350;
      const active = i < left;
      c.save();
      c.translate(x, y);
      c.rotate(-Math.PI / 4);
      c.globalAlpha = active ? 0.95 : 0.24;
      c.strokeStyle = active ? palette.accentStrong : palette.textDim;
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-7, 0);
      c.lineTo(5, 0);
      c.stroke();
      c.fillStyle = active ? palette.accentStrong : palette.textDim;
      c.beginPath();
      c.moveTo(8.5, 0);
      c.lineTo(3, -3);
      c.lineTo(3, 3);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(-7, 0);
      c.lineTo(-11, -3.6);
      c.lineTo(-4, 0);
      c.lineTo(-11, 3.6);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    // Backdrop.
    rr(0, 0, DARTS_W, DARTS_H, 22);
    const bg = c.createLinearGradient(0, 0, 0, DARTS_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(1, palette.surface2);
    c.fillStyle = bg;
    c.fill();
    c.save();
    const glow = c.createRadialGradient(DARTS_BOARD_X, DARTS_BOARD_Y, 30, DARTS_BOARD_X, DARTS_BOARD_Y, 210);
    glow.addColorStop(0, 'rgba(255,255,255,0.10)');
    glow.addColorStop(0.7, 'rgba(255,255,255,0.02)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, DARTS_W, DARTS_H);
    c.restore();

    drawBoard();
    drawThrowZone();

    for (const h of state.hits) {
      if (flight && flight.hit.index === h.index) continue;
      drawStuckDart(h);
    }
    drawAim();
    drawFlyingDart();

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(15,23,42,0.65)';
      c.font = '800 14px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeText(p.text, p.x, p.y - k * 20);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 20);
      c.restore();
    }
  }

  // ---------- input ----------

  const gesture = bindAimDrag({
    surface: stageEl,
    toLogical: (clientX, clientY) => view.clientToLogical(clientX, clientY, stageEl.getBoundingClientRect()),
    anchor: () => ({ x: DARTS_THROW_X, y: DARTS_THROW_Y }),
    maxDrag: MAX_DRAG,
    mode: 'toward',
    minPower: MIN_POWER,
    enabled: () => state.status === 'playing' && !flight,
    onStart: (aim) => {
      sfx.unlock();
      keyboardAim = false;
      pointerAim = aim;
    },
    onAim: (aim) => {
      pointerAim = aim;
    },
    onRelease: (aim) => {
      const pt = pointFromAim(aim, false);
      pointerAim = null;
      shootDart(pt.x, pt.y, aim.power);
    },
    onCancel: () => {
      pointerAim = null;
    },
    onInvalid: () => {
      pointerAim = null;
      chrome.toast('往靶面方向拖远一点再松手', 900);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (state.status !== 'playing' || flight) return;
    if (stepper.nudge(e.key)) {
      e.preventDefault();
      keyboardAim = true;
      pointerAim = null;
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const pt = pointFromAim(stepper.aim, true);
      shootDart(pt.x, pt.y, stepper.aim.power);
    }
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
      onError: (error) => console.error('[darts] loop error', error),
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
  chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · 每局 ${cfg.darts} 镖`, 1800);
  void gesture;
}