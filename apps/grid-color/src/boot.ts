import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage, type VirtualStagePointer } from '@games/render/virtual-stage';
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
  COLOR_GRID,
  COLOR_H,
  COLOR_MAX_NUMBER,
  COLOR_PALETTES,
  COLOR_PATTERNS,
  COLOR_W,
  createStateColor,
  dispatchColor,
  normalizeConfigColor,
  tickColor,
  zoneColorHex,
  type ColorEvent,
  type ColorPaletteId,
  type ColorPatternId,
  type ConfigColor,
  type StateColor,
} from '@games/kernel-color';

export interface GameColorOptions {
  pattern?: ColorPatternId;
  palette?: ColorPaletteId;
}

export interface BootColorConfig {
  brand: BrandConfig;
  game?: GameColorOptions;
}

const RESULT_PAUSE_MS = 560;
// Logical layout on the 360×520 stage.
const BOARD_X = 10;
const BOARD_Y = 50;
const CELL = 34;
const BOARD_SIZE = CELL * COLOR_GRID;
const PAL_Y = 400;
const PAL_H = 62;
const PAL_GAP = 8;
const PAL_W = (320 - PAL_GAP * (COLOR_MAX_NUMBER - 1)) / COLOR_MAX_NUMBER;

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
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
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
  if (!m) return `rgba(148,163,184,${alpha})`;
  const n = parseInt(m[1] as string, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function cellCenter(cell: number): { x: number; y: number } {
  const c = cell % COLOR_GRID;
  const r = Math.floor(cell / COLOR_GRID);
  return { x: BOARD_X + c * CELL + CELL / 2, y: BOARD_Y + r * CELL + CELL / 2 };
}

function zoneCenter(cells: readonly number[]): { x: number; y: number } {
  let sx = 0;
  let sy = 0;
  for (const cell of cells) {
    const p = cellCenter(cell);
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, cells.length);
  return { x: sx / n, y: sy / n };
}

export function bootColor({ brand, game }: BootColorConfig): void {
  const cfg: ConfigColor = normalizeConfigColor(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `color:best:${cfg.pattern}:${cfg.palette}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const progressEl = $('#progress');
  const timeEl = $('#time');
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
    logicalWidth: COLOR_W,
    logicalHeight: COLOR_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateColor = createStateColor(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let palette: Palette;
  let lastHud = '';
  let lastTip = '';
  let flash = 0;
  let shake = 0;
  let doneFade = 0;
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

  function patternName(): string {
    return COLOR_PATTERNS[state.pattern].name;
  }

  function paletteName(): string {
    return COLOR_PALETTES[state.palette].name;
  }

  function tipTextFor(): string {
    if (state.status === 'done') return '画作完成！';
    return `选颜色 ${state.selected}，点写着 ${state.selected} 的格子`;
  }

  function updateHud(): void {
    const sig = `${state.score}:${state.filledCount}:${state.totalZones}:${state.selected}:${state.status}:${Math.floor(state.elapsedMs / 500)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(progressEl, `${state.filledCount}/${state.totalZones}`);
      setText(timeEl, fmtTime(state.elapsedMs));
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.pattern = state.pattern;
    stageEl.dataset.palette = state.palette;
    stageEl.dataset.selected = String(state.selected);
    stageEl.dataset.filled = String(state.filledCount);
    stageEl.dataset.total = String(state.totalZones);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.lastResult = state.last ? (state.last.correct ? 'ok' : 'wrong') : '';
    stageEl.dataset.lastZone = state.last ? String(state.last.zone) : '';
    stageEl.dataset.lastNumber = state.last ? String(state.last.number) : '';
    stageEl.dataset.completed = state.status === 'done' ? '1' : '0';
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 52, COLOR_W - 52), y: clamp(y, 64, BOARD_Y + BOARD_SIZE - 10), text, life: 0, max: 820, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<ColorEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('win');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'PICTURE DONE');
      setText(modalTitle, '画作完成！');
      setText(
        modalText,
        `${patternName()} · ${paletteName()}色板 · 填色 ${ev.totalZones}/${ev.totalZones} 组 · 失误 ${ev.mistakes} 次 · 用时 ${fmtTime(ev.elapsedMs)}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: ColorEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'select') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'paint') {
        const zone = state.zones[ev.zone];
        const center = zone ? zoneCenter(zone.cells) : { x: COLOR_W / 2, y: COLOR_H / 2 };
        if (ev.correct) {
          sfx.play('score');
          hapticCue('tap');
          pushPopup(center.x, center.y, `+${ev.points}`, '#fde047');
          flash = 0.55;
          pulseClass(scoreEl, 'is-bumped');
          if (ev.filledCount === ev.totalZones - 1) {
            sfx.play('combo', { delay: 0.08 });
          }
        } else {
          sfx.play('miss');
          hapticCue('warning');
          shake = 6;
          pushPopup(center.x, center.y, `这里写着 ${ev.number}`, '#fca5a5');
          pulseClass(progressEl, 'is-shake');
        }
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function selectColor(color: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    const res = dispatchColor(state, { type: 'select', color });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function fillCell(cell: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    const res = dispatchColor(state, { type: 'fill', cell });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    flash = 0;
    shake = 0;
    doneFade = 0;
    bestAtStart = best;
    state = createStateColor(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${patternName()} · ${paletteName()}色板`, 1500);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    flash = Math.max(0, flash - dtMs / 320);
    shake = Math.max(0, shake - dtMs / 45);
    if (state.status === 'playing') {
      state = tickColor(state, dtMs);
    } else if (doneFade < 1) {
      doneFade = Math.min(1, doneFade + dtMs / 480);
    }
    updateHud();
  }

  // ---------- canvas drawing ----------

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
    rr(0, 0, COLOR_W, COLOR_H, 22);
    const bg = c.createLinearGradient(0, 0, 0, COLOR_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(0.7, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();
    // Faint dot pattern for a sketchbook feel.
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.16;
    for (let i = 0; i < 18; i++) {
      const sx = 18 + ((i * 83) % 324);
      const sy = 14 + ((i * 67) % 492);
      c.beginPath();
      c.arc(sx, sy, 1.4 + (i % 2) * 0.6, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    const ratio = state.totalZones > 0 ? state.filledCount / state.totalZones : 0;
    c.save();
    c.textBaseline = 'middle';
    c.font = '800 15px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.text;
    c.textAlign = 'left';
    c.fillText(patternName(), 20, 22);
    c.font = '700 13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.textDim;
    c.textAlign = 'right';
    c.fillText(`${paletteName()}色板 · ${state.filledCount}/${state.totalZones} 组`, 340, 22);
    // Progress pill.
    rr(20, 34, 320, 6, 3);
    c.fillStyle = hexToRgba(palette.text, 0.12);
    c.fill();
    if (ratio > 0) {
      rr(20, 34, Math.max(6, 320 * ratio), 6, 3);
      c.fillStyle = palette.accentStrong;
      c.fill();
    }
    c.restore();
  }

  function drawBoard(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Board frame.
    c.save();
    rr(BOARD_X - 5, BOARD_Y - 5, BOARD_SIZE + 10, BOARD_SIZE + 10, 20);
    c.fillStyle = palette.surface3;
    c.fill();
    rr(BOARD_X - 3, BOARD_Y - 3, BOARD_SIZE + 6, BOARD_SIZE + 6, 18);
    c.fillStyle = palette.surface;
    c.fill();
    c.restore();

    for (let cell = 0; cell < state.cells.length; cell++) {
      const num = state.cells[cell] as number;
      if (num === 0) continue;
      const zoneId = state.zoneOfCell[cell] as number;
      const zone = zoneId >= 0 ? state.zones[zoneId] : undefined;
      if (!zone) continue;
      const filled = state.filled[zone.id] === true;
      const x = BOARD_X + (cell % COLOR_GRID) * CELL;
      const y = BOARD_Y + Math.floor(cell / COLOR_GRID) * CELL;
      const matches = !filled && zone.number === state.selected;
      const hex = zoneColorHex(state.palette, zone.number);

      rr(x + 1.5, y + 1.5, CELL - 3, CELL - 3, 7);
      if (filled) {
        c.fillStyle = hex;
        c.fill();
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.32)';
        c.lineWidth = 1.2;
        c.stroke();
        c.restore();
      } else {
        c.fillStyle = matches ? hexToRgba(hex, 0.24) : palette.surface;
        c.fill();
        if (matches) {
          c.save();
          c.strokeStyle = hexToRgba(hex, 0.9);
          c.lineWidth = 2;
          c.stroke();
          c.restore();
        } else {
          c.save();
          c.strokeStyle = hexToRgba(palette.text, 0.08);
          c.lineWidth = 1;
          c.stroke();
          c.restore();
        }
        c.save();
        c.font = '800 17px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = matches ? palette.text : palette.textDim;
        c.fillText(String(zone.number), x + CELL / 2, y + CELL / 2 + 0.5);
        c.restore();
      }
    }

    if (flash > 0.01) {
      const g = c.createRadialGradient(180, BOARD_Y + BOARD_SIZE / 2, 30, 180, BOARD_Y + BOARD_SIZE / 2, 230);
      g.addColorStop(0, `rgba(253,224,71,${(flash * 0.22).toFixed(3)})`);
      g.addColorStop(1, 'rgba(253,224,71,0)');
      c.fillStyle = g;
      c.fillRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE);
    }
  }

  function drawPalette(): void {
    const c = ctx as CanvasRenderingContext2D;
    const remaining: number[] = new Array<number>(COLOR_MAX_NUMBER + 1).fill(0);
    for (const z of state.zones) if (!state.filled[z.id]) remaining[z.number] = (remaining[z.number] ?? 0) + 1;

    for (let i = 0; i < COLOR_MAX_NUMBER; i++) {
      const num = i + 1;
      const selected = state.selected === num;
      const x = BOARD_X + 1 + i * (PAL_W + PAL_GAP);
      const y = PAL_Y - (selected ? 4 : 0);
      const hex = zoneColorHex(state.palette, num);
      c.save();
      if ((remaining[num] ?? 0) === 0) c.globalAlpha = 0.36;
      rr(x, y, PAL_W, PAL_H, 16);
      c.fillStyle = hex;
      c.fill();
      if (selected) {
        rr(x - 3, y - 3, PAL_W + 6, PAL_H + 6, 19);
        c.strokeStyle = palette.text;
        c.lineWidth = 3;
        c.stroke();
      } else {
        c.strokeStyle = 'rgba(15,23,42,0.12)';
        c.lineWidth = 1.5;
        c.stroke();
      }
      // Number badge.
      c.beginPath();
      c.arc(x + PAL_W / 2, y + PAL_H / 2, 15, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.94)';
      c.fill();
      c.font = '900 20px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = hex;
      c.fillText(String(num), x + PAL_W / 2, y + PAL_H / 2 + 1);
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    if (shake > 0.2) {
      c.translate(Math.sin(shake * 3.1) * shake * 0.5, Math.cos(shake * 2.3) * shake * 0.35);
    }
    drawBackdrop();
    drawHeader();
    drawBoard();
    drawPalette();

    if (state.status === 'done' && doneFade > 0) {
      c.save();
      c.globalAlpha = (1 - doneFade) * 0.5;
      rr(0, 0, COLOR_W, COLOR_H, 22);
      c.fillStyle = '#ffffff';
      c.fill();
      c.restore();
    }

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = 3.5;
      c.strokeStyle = 'rgba(15,23,42,0.7)';
      c.font = '800 14px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeText(p.text, p.x, p.y - k * 20);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 20);
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  function hitPalette(p: VirtualStagePointer): number {
    if (p.y < PAL_Y - 5 || p.y > PAL_Y + PAL_H + 2) return 0;
    for (let i = 0; i < COLOR_MAX_NUMBER; i++) {
      const x = BOARD_X + 1 + i * (PAL_W + PAL_GAP);
      if (p.x >= x - 2 && p.x <= x + PAL_W + 2) return i + 1;
    }
    return 0;
  }

  function hitCell(p: VirtualStagePointer): number {
    if (p.x < BOARD_X || p.x >= BOARD_X + BOARD_SIZE || p.y < BOARD_Y || p.y >= BOARD_Y + BOARD_SIZE) return -1;
    const col = Math.floor((p.x - BOARD_X) / CELL);
    const row = Math.floor((p.y - BOARD_Y) / CELL);
    return row * COLOR_GRID + col;
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen) return;
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideDesign) return;
    const color = hitPalette(p);
    if (color > 0) {
      selectColor(color);
      return;
    }
    const cell = hitCell(p);
    if (cell >= 0) fillCell(cell);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.repeat) return;
    if (e.key >= '1' && e.key <= String(COLOR_MAX_NUMBER)) {
      if (state.status === 'playing' && !dialog.isOpen) {
        e.preventDefault();
        selectColor(Number(e.key));
      }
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
      onError: (error) => console.error('[color] loop error', error),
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
  chrome.toast(`${patternName()} · ${paletteName()}色板`, 1600);
}