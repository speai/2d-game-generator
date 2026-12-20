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
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  FIDGET_COMBO_WINDOW_MS,
  FIDGET_MATERIALS,
  FIDGET_SIZES,
  createStateFidget,
  dispatchFidget,
  fidgetMultiplier,
  fidgetRemaining,
  normalizeConfigFidget,
  tickFidget,
  type ConfigFidget,
  type FidgetEvent,
  type FidgetMaterial,
  type FidgetSize,
  type StateFidget,
} from '@games/kernel-fidget';

export interface GameFidgetOptions {
  material?: FidgetMaterial;
  size?: FidgetSize;
}

export interface BootFidgetConfig {
  brand: BrandConfig;
  game?: GameFidgetOptions;
}

const STAGE_W = 360;
const STAGE_H = 520;
const SHEET_MAX_W = 324;
const SHEET_MAX_H = 408;
const SHEET_TOP = 44;
const RESULT_PAUSE_MS = 580;
const POP_ANIM_MS = 280;

const BUBBLE_COLORS = ['#7dd3fc', '#a5b4fc', '#f9a8d4', '#86efac', '#fcd34d', '#fda4af'];
const CLOUD_COLORS = ['#e0e7ff', '#fce7f3', '#e0f2fe', '#ede9fe', '#fef3c7'];
const FOAM_COLORS = ['#bbf7d0', '#fde68a', '#fecaca', '#bfdbfe', '#ddd6fe', '#99f6e4'];

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  big: boolean;
}

interface SheetGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  cell: number;
  radius: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(100,116,139,${alpha})`;
  const n = parseInt(m[1] as string, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Lighten (amt > 0, toward white) or darken (amt < 0, toward black) a #rrggbb color. */
function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1] as string, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    const t = 1 + amt;
    r = Math.round(r * t);
    g = Math.round(g * t);
    b = Math.round(b * t);
  }
  return `rgb(${r},${g},${b})`;
}

function fmtMult(m: number): string {
  return m.toFixed(1).replace(/\.0$/, '');
}

export function bootFidget({ brand, game }: BootFidgetConfig): void {
  const cfg: ConfigFidget = normalizeConfigFidget(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `fidget:best:${cfg.material}:${cfg.size}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const comboEl = $('#combo');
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
    logicalWidth: STAGE_W,
    logicalHeight: STAGE_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateFidget = createStateFidget(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let palette: Palette;
  const popAnims = new Map<number, number>();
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

  function materialName(): string {
    return FIDGET_MATERIALS[state.material].name;
  }

  function sizeName(): string {
    return FIDGET_SIZES[state.size].name;
  }

  function geometry(): SheetGeometry {
    const cols = state.cols;
    const rows = state.rows;
    const cell = Math.min(SHEET_MAX_W / cols, SHEET_MAX_H / rows);
    const w = cell * cols;
    const h = cell * rows;
    return {
      x: (STAGE_W - w) / 2,
      y: SHEET_TOP + (SHEET_MAX_H - h) / 2,
      w,
      h,
      cell,
      radius: cell * 0.4,
    };
  }

  function cellCenter(index: number, g: SheetGeometry): { x: number; y: number } {
    const col = index % state.cols;
    const row = Math.floor(index / state.cols);
    return { x: g.x + (col + 0.5) * g.cell, y: g.y + (row + 0.5) * g.cell };
  }

  function comboLeftMs(): number {
    if (state.combo <= 0 || state.lastPopMs === null) return 0;
    return Math.max(0, Math.round(FIDGET_COMBO_WINDOW_MS - (state.elapsedMs - state.lastPopMs)));
  }

  function tipTextFor(): string {
    if (state.status === 'done') return '整张都捏完啦！';
    if (state.lastPopMs === null) return '快速连点泡泡，连续点按不中断可叠倍率';
    if (state.combo <= 0) return '连击断了，再快一点连起来';
    const mult = fidgetMultiplier(state.combo);
    return mult > 1 ? `连击 x${state.combo} · 当前 ${fmtMult(mult)} 倍` : `连击 x${state.combo} · 每 5 连击倍率 +0.5`;
  }

  function updateHud(): void {
    const mult = fidgetMultiplier(state.combo);
    const sig = `${state.score}:${state.poppedCount}:${state.total}:${state.combo}:${state.status}:${Math.floor(state.elapsedMs / 500)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(leftEl, String(fidgetRemaining(state)));
      setText(comboEl, `x${state.combo}`);
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.material = state.material;
    stageEl.dataset.size = state.size;
    stageEl.dataset.cols = String(state.cols);
    stageEl.dataset.rows = String(state.rows);
    stageEl.dataset.popped = String(state.poppedCount);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.remaining = String(fidgetRemaining(state));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.multiplier = String(mult);
    stageEl.dataset.lastIndex = String(state.lastIndex);
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.comboLeftMs = String(comboLeftMs());
    stageEl.dataset.cleared = state.status === 'done' ? '1' : '0';
  }

  function pushPopup(x: number, y: number, text: string, color: string, big: boolean): void {
    popups.push({ x: clamp(x, 40, STAGE_W - 40), y: clamp(y, 64, STAGE_H - 60), text, life: 0, max: 760, color, big });
  }

  function handleDone(ev: Extract<FidgetEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    sfx.play('win');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'ALL POPPED');
      setText(modalTitle, '整张捏完啦！');
      setText(
        modalText,
        `${materialName()} · ${sizeName()}（${state.cols}×${state.rows}） · 用时 ${fmtTime(ev.elapsedMs)} · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: FidgetEvent[], g: SheetGeometry): void {
    for (const ev of events) {
      if (ev.type === 'pop') {
        popAnims.set(ev.index, animMs);
        const cpos = cellCenter(ev.index, g);
        const mult = fidgetMultiplier(ev.combo);
        if (ev.combo > 1 && (ev.combo - 1) % 5 === 0) {
          sfx.play('combo');
        } else {
          sfx.play('hit');
        }
        hapticCue(ev.combo >= 6 ? 'success' : 'tap');
        pushPopup(cpos.x, cpos.y - g.radius * 0.5, `+${ev.points}`, mult > 1 ? '#fde047' : '#ffffff', mult > 1);
        pulseClass(scoreEl, 'is-bumped');
        if (ev.combo >= 1 && ev.combo % 5 === 0) pulseClass(comboEl, 'is-bumped');
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function popAt(index: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    const res = dispatchFidget(state, { type: 'pop', index });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events, geometry());
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popAnims.clear();
    popups.length = 0;
    state = createStateFidget(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${materialName()} · ${sizeName()}（${state.cols}×${state.rows}）`, 1500);
  }

  function stepSim(dtMs: number): void {
    animMs += dtMs;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (const [idx, start] of popAnims) {
      if (animMs - start >= POP_ANIM_MS) popAnims.delete(idx);
    }
    if (state.status === 'playing') {
      state = tickFidget(state, dtMs);
    }
    updateHud();
  }

  // ---------- drawing ----------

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

  function drawBackdrop(): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(0, 0, STAGE_W, STAGE_H, 22);
    const bg = c.createLinearGradient(0, 0, 0, STAGE_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(0.65, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.14;
    for (let i = 0; i < 20; i++) {
      const sx = 16 + ((i * 83) % 330);
      const sy = 12 + ((i * 67) % 496);
      c.beginPath();
      c.arc(sx, sy, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.textBaseline = 'middle';
    c.font = '800 14px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.text;
    c.textAlign = 'left';
    c.fillText(`${materialName()} · ${state.cols}×${state.rows}`, 20, 23);
    const mult = fidgetMultiplier(state.combo);
    c.font = '700 12px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign = 'right';
    if (state.combo > 0) {
      c.fillStyle = mult > 1 ? palette.accentStrong : palette.textDim;
      c.fillText(`连击 x${state.combo} · 倍率 ${fmtMult(mult)}`, 340, 23);
    } else {
      c.fillStyle = palette.textDim;
      c.fillText(`连击窗口 ${(FIDGET_COMBO_WINDOW_MS / 1000).toFixed(1)} 秒`, 340, 23);
    }
    c.restore();
  }

  function bubbleColor(index: number): string {
    const col = index % state.cols;
    const row = Math.floor(index / state.cols);
    const list = state.material === 'cloud' ? CLOUD_COLORS : state.material === 'foam' ? FOAM_COLORS : BUBBLE_COLORS;
    return list[(col * 2 + row * 3 + Math.floor(row / 2)) % list.length] as string;
  }

  function drawBubble(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
    const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.34, shade(color, 0.5));
    g.addColorStop(0.8, color);
    g.addColorStop(1, shade(color, -0.2));
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = shade(color, -0.32);
    c.lineWidth = Math.max(1.2, r * 0.07);
    c.stroke();
    // Glossy highlight arc.
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.88)';
    c.lineWidth = Math.max(1.6, r * 0.12);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(cx, cy, r * 0.68, Math.PI * 1.08, Math.PI * 1.42);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx + r * 0.08, cy + r * 0.08, r * 0.56, Math.PI * 0.12, Math.PI * 0.42);
    c.stroke();
    c.restore();
  }

  function drawCloud(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
    const parts: readonly [number, number, number][] = [
      [0, 0.04, 0.74],
      [-0.52, 0.18, 0.52],
      [0.52, 0.18, 0.52],
      [-0.22, -0.4, 0.5],
      [0.28, -0.36, 0.46],
    ];
    // Drop shadow.
    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = '#475569';
    for (const [dx, dy, k] of parts) {
      c.beginPath();
      c.arc(cx + dx * r, cy + dy * r + r * 0.12, k * r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    for (const [dx, dy, k] of parts) {
      c.beginPath();
      c.arc(cx + dx * r, cy + dy * r, k * r, 0, Math.PI * 2);
      c.fillStyle = shade(color, -0.14);
      c.fill();
    }
    for (const [dx, dy, k] of parts) {
      c.beginPath();
      c.arc(cx + dx * r - r * 0.05, cy + dy * r - r * 0.07, k * r * 0.86, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    c.beginPath();
    c.arc(cx - r * 0.28, cy - r * 0.34, r * 0.26, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fill();
    c.beginPath();
    c.arc(cx + r * 0.3, cy - r * 0.18, r * 0.14, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fill();
  }

  function drawFoam(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
    const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 0.95);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, shade(color, 0.35));
    g.addColorStop(0.85, color);
    g.addColorStop(1, shade(color, -0.22));
    c.beginPath();
    c.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = shade(color, -0.34);
    c.lineWidth = Math.max(1.2, r * 0.08);
    c.stroke();
    // Porous speckles.
    const dots: readonly [number, number, number][] = [
      [-0.34, -0.08, 0.12],
      [0.22, -0.3, 0.1],
      [0.3, 0.22, 0.14],
      [-0.12, 0.34, 0.1],
      [-0.08, 0.05, 0.08],
    ];
    c.save();
    c.fillStyle = shade(color, -0.36);
    c.globalAlpha = 0.4;
    for (const [dx, dy, k] of dots) {
      c.beginPath();
      c.arc(cx + dx * r, cy + dy * r, k * r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = Math.max(1.4, r * 0.1);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(cx, cy, r * 0.62, Math.PI * 1.1, Math.PI * 1.38);
    c.stroke();
    c.restore();
  }

  function drawDimple(c: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    c.save();
    c.beginPath();
    c.ellipse(cx, cy, r * 0.8, r * 0.76, 0, 0, Math.PI * 2);
    c.fillStyle = hexToRgba(palette.text, 0.09);
    c.fill();
    c.strokeStyle = hexToRgba(palette.text, 0.2);
    c.lineWidth = 1.5;
    c.stroke();
    c.beginPath();
    c.ellipse(cx + r * 0.05, cy + r * 0.06, r * 0.5, r * 0.44, 0, Math.PI * 0.12, Math.PI * 0.88);
    c.strokeStyle = hexToRgba(palette.text, 0.16);
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.ellipse(cx - r * 0.2, cy - r * 0.2, r * 0.24, r * 0.15, -0.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.fill();
    c.restore();
  }

  function drawSheet(g: SheetGeometry): void {
    const c = ctx as CanvasRenderingContext2D;
    // Paper sheet with soft shadow.
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.18)';
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    rr(g.x - 9, g.y - 9, g.w + 18, g.h + 18, 20);
    c.fillStyle = palette.surface;
    c.fill();
    c.restore();
    rr(g.x - 9, g.y - 9, g.w + 18, g.h + 18, 20);
    c.strokeStyle = hexToRgba(palette.text, 0.12);
    c.lineWidth = 1.5;
    c.stroke();
    // Perforation dots along the top and bottom edge.
    c.save();
    c.fillStyle = hexToRgba(palette.text, 0.16);
    const dots = Math.max(6, Math.round(g.w / 22));
    for (let i = 0; i < dots; i++) {
      const dx = g.x + ((i + 0.5) / dots) * g.w;
      c.beginPath();
      c.arc(dx, g.y - 4.5, 1.4, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(dx, g.y + g.h + 4.5, 1.4, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawBubbles(g: SheetGeometry): void {
    const c = ctx as CanvasRenderingContext2D;
    const r = g.radius;
    for (let i = 0; i < state.total; i++) {
      const col = i % state.cols;
      const row = Math.floor(i / state.cols);
      const cx = g.x + (col + 0.5) * g.cell;
      const cy = g.y + (row + 0.5) * g.cell;
      if (state.popped[i]) {
        drawDimple(c, cx, cy, r);
        continue;
      }
      const color = bubbleColor(i);
      if (state.material === 'cloud') drawCloud(c, cx, cy, r, color);
      else if (state.material === 'foam') drawFoam(c, cx, cy, r, color);
      else drawBubble(c, cx, cy, r, color);
    }
  }

  function drawPopAnims(g: SheetGeometry): void {
    const c = ctx as CanvasRenderingContext2D;
    for (const [idx, start] of popAnims) {
      const k = (animMs - start) / POP_ANIM_MS;
      if (k < 0 || k >= 1) continue;
      const { x: cx, y: cy } = cellCenter(idx, g);
      const r = g.radius;
      c.save();
      c.strokeStyle = `rgba(255,255,255,${(0.75 * (1 - k)).toFixed(3)})`;
      c.lineWidth = 2.5 * (1 - k) + 0.5;
      c.beginPath();
      c.arc(cx, cy, r * (0.9 + k * 0.9), 0, Math.PI * 2);
      c.stroke();
      for (let d = 0; d < 6; d++) {
        const a = (d / 6) * Math.PI * 2 + idx * 0.7;
        const dist = r * (0.5 + k * 1.25);
        c.fillStyle = `rgba(253,230,138,${(0.85 * (1 - k)).toFixed(3)})`;
        c.beginPath();
        c.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 2.4 * (1 - k) + 0.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  }

  function drawComboBar(g: SheetGeometry): void {
    const c = ctx as CanvasRenderingContext2D;
    const barX = g.x - 9;
    const barW = g.w + 18;
    const barY = g.y + g.h + 22;
    const barH = 6;
    rr(barX, barY, barW, barH, 3);
    c.fillStyle = hexToRgba(palette.text, 0.1);
    c.fill();
    if (state.combo > 0) {
      const frac = clamp(comboLeftMs() / FIDGET_COMBO_WINDOW_MS, 0, 1);
      if (frac > 0) {
        rr(barX, barY, Math.max(barH, barW * frac), barH, 3);
        c.fillStyle = fidgetMultiplier(state.combo) > 1 ? palette.accentStrong : palette.accent;
        c.fill();
      }
    }
    c.save();
    c.font = '700 11px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.textDim;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(state.combo > 0 ? `连击保持中 · ${fmtMult(fidgetMultiplier(state.combo))} 倍` : '连击窗口 0.9 秒', barX, barY + 16);
    c.textAlign = 'right';
    c.fillText(`${fidgetRemaining(state)} / ${state.total} 颗`, barX + barW, barY + 16);
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    drawBackdrop();
    drawHeader();
    const g = geometry();
    drawSheet(g);
    drawBubbles(g);
    drawPopAnims(g);
    drawComboBar(g);

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = p.big ? 4 : 3;
      c.strokeStyle = 'rgba(15,23,42,0.72)';
      c.font = `${p.big ? 900 : 800} ${p.big ? 17 : 14}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const py = p.y - k * 22;
      c.strokeText(p.text, p.x, py);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, py);
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen) return;
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideDesign) return;
    const g = geometry();
    const col = Math.floor((p.x - g.x) / g.cell);
    const row = Math.floor((p.y - g.y) / g.cell);
    if (col < 0 || col >= state.cols || row < 0 || row >= state.rows) return;
    const index = row * state.cols + col;
    const cpos = cellCenter(index, g);
    if (Math.hypot(p.x - cpos.x, p.y - cpos.y) > g.cell * 0.5) return;
    popAt(index);
  });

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
      onError: (error) => console.error('[fidget] loop error', error),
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
  chrome.toast(`${materialName()} · ${sizeName()}（${state.cols}×${state.rows}）`, 1600);
}