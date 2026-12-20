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
import {
  COLUMN_COLS,
  COLUMN_DIFFICULTIES,
  COLUMN_PIECE_H,
  COLUMN_ROWS,
  columnsDropInterval,
  columnsHardDropRow,
  createStateColumns,
  dispatchColumns,
  normalizeConfigColumns,
  tickColumns,
  type ColumnsColors,
  type ColumnsCommand,
  type ColumnsDifficulty,
  type ColumnsEvent,
  type ConfigColumns,
  type StateColumns,
} from '@games/kernel-columns';

export interface GameColumnsOptions {
  difficulty?: ColumnsDifficulty;
  colors?: ColumnsColors;
}

export interface BootColumnsConfig {
  brand: BrandConfig;
  game?: GameColumnsOptions;
}

const STAGE_W = 360;
const STAGE_H = 520;
const BOARD_X = 18;
const BOARD_Y = 20;
const CELL_W = 54;
const CELL_H = 40;
const RESULT_PAUSE_MS = 460;

const GEM_COLORS = ['#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#c084fc'];
const GEM_DARK = ['#be123c', '#b45309', '#047857', '#1d4ed8', '#7e22ce'];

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

interface FlashCell {
  r: number;
  c: number;
  life: number;
  max: number;
}

interface Popup {
  text: string;
  life: number;
  max: number;
  big: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  let full = clean;
  if (clean.length === 3) {
    full = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (full.length !== 6) return `rgba(128,128,128,${alpha.toFixed(3)})`;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return `rgba(128,128,128,${alpha.toFixed(3)})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

export function bootColumns({ brand, game }: BootColumnsConfig): void {
  const cfg: ConfigColumns = normalizeConfigColumns(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `columns:best:${cfg.difficulty}:${cfg.colors}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const linesEl = $('#lines');
  const levelEl = $('#level');
  const bestEl = $('#best');
  const btnLeft = $<HTMLButtonElement>('#btn-left');
  const btnCycle = $<HTMLButtonElement>('#btn-cycle');
  const btnRight = $<HTMLButtonElement>('#btn-right');
  const btnDrop = $<HTMLButtonElement>('#btn-drop');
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
    safeInset: { top: 4, right: 4, bottom: 4, left: 4 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateColumns = createStateColumns(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastEvent = '';
  let lastPoints = 0;
  let statusText = '左右移动 · 转色 · 落下';
  let palette: Palette = readPalette();
  const flashes: FlashCell[] = [];
  const popups: Popup[] = [];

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

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#070b18'),
      surface: get('--surface', '#111827'),
      surface2: get('--surface-2', '#0f172a'),
      surface3: get('--surface-3', '#1e293b'),
      text: get('--text', '#f1f5f9'),
      textDim: get('--text-dim', '#94a3b8'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#fbbf24'),
    };
  }

  function diffName(): string {
    return COLUMN_DIFFICULTIES[state.difficulty].name;
  }

  function cellX(c: number): number {
    return BOARD_X + c * CELL_W;
  }

  function cellY(r: number): number {
    return BOARD_Y + r * CELL_H;
  }

  function drawGem(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, idx: number, alpha = 1): void {
    const color = GEM_COLORS[((idx % GEM_COLORS.length) + GEM_COLORS.length) % GEM_COLORS.length];
    const dark = GEM_DARK[((idx % GEM_DARK.length) + GEM_DARK.length) % GEM_DARK.length];
    const pad = 3;
    const gx = x + pad;
    const gy = y + pad;
    const gw = w - pad * 2;
    const gh = h - pad * 2;
    c.save();
    c.globalAlpha = alpha;
    const grad = c.createLinearGradient(gx, gy, gx + gw, gy + gh);
    grad.addColorStop(0, color);
    grad.addColorStop(1, dark);
    roundRect(c, gx, gy + 1.5, gw, gh, 10);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fill();
    roundRect(c, gx, gy, gw, gh, 10);
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(255,255,255,0.34)';
    c.stroke();
    // 宝石切面：中心菱形 + 左上高光
    const cx = gx + gw / 2;
    const cy = gy + gh / 2;
    c.beginPath();
    c.moveTo(cx, cy - gh * 0.24);
    c.lineTo(cx + gw * 0.28, cy);
    c.lineTo(cx, cy + gh * 0.24);
    c.lineTo(cx - gw * 0.28, cy);
    c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.24)';
    c.fill();
    c.beginPath();
    c.ellipse(gx + gw * 0.3, gy + gh * 0.26, gw * 0.16, gh * 0.07, -0.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.42)';
    c.fill();
    c.restore();
  }

  function drawBackdrop(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.fillStyle = palette.surface2;
    c.fillRect(0, 0, STAGE_W, STAGE_H);
    // 棋盘外框
    roundRect(c, BOARD_X - 6, BOARD_Y - 6, CELL_W * COLUMN_COLS + 12, CELL_H * COLUMN_ROWS + 12, 16);
    c.fillStyle = hexToRgba(palette.surface3, 0.92);
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = hexToRgba(palette.text, 0.08);
    c.stroke();
    // 井格
    for (let r = 0; r < COLUMN_ROWS; r++) {
      for (let col = 0; col < COLUMN_COLS; col++) {
        roundRect(c, cellX(col) + 2, cellY(r) + 2, CELL_W - 4, CELL_H - 4, 8);
        c.fillStyle = hexToRgba(palette.bg, (r + col) % 2 === 0 ? 0.34 : 0.22);
        c.fill();
      }
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();
    c.save();
    drawBackdrop();

    // 当前列高亮
    roundRect(c, cellX(state.piece.col) + 1, BOARD_Y - 2, CELL_W - 2, CELL_H * COLUMN_ROWS + 4, 10);
    c.fillStyle = hexToRgba(palette.accent, 0.09);
    c.fill();
    c.strokeStyle = hexToRgba(palette.accent, 0.38);
    c.lineWidth = 1.2;
    c.stroke();

    // 落点虚影
    if (state.status === 'playing') {
      const ghostRow = columnsHardDropRow(state);
      if (ghostRow > state.piece.row) {
        for (let i = 0; i < COLUMN_PIECE_H; i++) {
          const gr = ghostRow + i;
          const gr2 = state.piece.row + i;
          if (gr === gr2) continue;
          if (gr < 0 || gr >= COLUMN_ROWS) continue;
          roundRect(c, cellX(state.piece.col) + 5, cellY(gr) + 5, CELL_W - 10, CELL_H - 10, 8);
          c.fillStyle = hexToRgba(GEM_COLORS[state.piece.cells[i] % GEM_COLORS.length], 0.16);
          c.fill();
          c.lineWidth = 1.4;
          c.setLineDash([4, 4]);
          c.strokeStyle = hexToRgba(GEM_COLORS[state.piece.cells[i] % GEM_COLORS.length], 0.55);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }

    // 已固定宝石
    for (let r = 0; r < COLUMN_ROWS; r++) {
      for (let col = 0; col < COLUMN_COLS; col++) {
        const v = state.board[r][col];
        if (v < 0) continue;
        drawGem(c, cellX(col), cellY(r), CELL_W, CELL_H, v, 1);
      }
    }

    // 下落中的竖条
    if (state.status === 'playing') {
      for (let i = 0; i < COLUMN_PIECE_H; i++) {
        const rr = state.piece.row + i;
        if (rr < 0 || rr >= COLUMN_ROWS) continue;
        drawGem(c, cellX(state.piece.col), cellY(rr), CELL_W, CELL_H, state.piece.cells[i], 1);
      }
    }

    // 消除闪光
    for (const f of flashes) {
      const k = Math.max(0, f.life / f.max);
      roundRect(c, cellX(f.c) + 2, cellY(f.r) + 2, CELL_W - 4, CELL_H - 4, 9);
      c.fillStyle = `rgba(255,255,255,${(0.55 * k).toFixed(3)})`;
      c.fill();
      c.lineWidth = 2 + 2 * k;
      c.strokeStyle = hexToRgba(palette.accentStrong, 0.8 * k);
      c.stroke();
    }

    // 飘字
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.font = `900 ${p.big ? 24 : 18}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const px = STAGE_W / 2;
      const py = BOARD_Y + 84 - k * 34;
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(2,6,23,0.72)';
      c.strokeText(p.text, px, py);
      c.fillStyle = p.big ? '#fde68a' : '#ffffff';
      c.fillText(p.text, px, py);
      c.restore();
    }
    c.restore();
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function publishDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.colors = String(state.colors);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.lines = String(state.lines);
    stageEl.dataset.level = String(state.level);
    stageEl.dataset.cleared = String(state.cleared);
    stageEl.dataset.bestChain = String(state.bestChain);
    stageEl.dataset.col = String(state.piece.col);
    stageEl.dataset.cells = state.piece.cells.join(',');
    stageEl.dataset.board = state.board.map((row) => row.map((v) => (v < 0 ? '.' : v)).join('')).join('/');
    stageEl.dataset.pieceRow = String(state.piece.row);
    stageEl.dataset.dropMs = String(columnsDropInterval(state));
    stageEl.dataset.over = state.status === 'over' ? '1' : '0';
    stageEl.dataset.best = String(best);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(lastPoints);
  }

  function updateHud(): void {
    setText(scoreEl, String(state.score));
    setText(linesEl, String(state.lines));
    setText(levelEl, String(state.level));
    setText(bestEl, String(best));
    setText(statusEl, statusText);
  }

  function pushPopup(text: string, big: boolean): void {
    popups.push({ text, life: 0, max: 760, big });
    if (popups.length > 4) popups.shift();
  }

  function handleDone(): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
      updateHud();
      publishDataset();
    }
    sfx.play('over');
    hapticCue('warning');
    statusText = `方阵满了 · 得分 ${state.score}`;
    setText(statusEl, statusText);
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'BOARD FULL');
      setText(modalTitle, '方阵满了！');
      setText(
        modalText,
        `${diffName()} · 宝石 ${state.colors} 色 · 消除 ${state.lines} 线 · 等级 ${state.level} · 最高连锁 x${state.bestChain}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: ColumnsEvent[]): void {
    let over = false;
    for (const ev of events) {
      if (ev.type === 'move') {
        lastEvent = 'move';
        sfx.play('slide');
      } else if (ev.type === 'cycle') {
        lastEvent = 'cycle';
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'drop') {
        lastEvent = 'drop';
        sfx.play('slide');
        hapticCue('tap');
      } else if (ev.type === 'land') {
        sfx.play('spawn');
      } else if (ev.type === 'clear') {
        lastEvent = 'clear';
        lastPoints = ev.points;
        sfx.play(ev.chain > 1 ? 'combo' : 'match');
        hapticCue(ev.chain > 1 ? 'combo' : 'tap');
        for (const p of ev.cells) flashes.push({ r: p.r, c: p.c, life: 380, max: 380 });
        pushPopup(`+${ev.points}${ev.chain > 1 ? ` ×${ev.chain}` : ''}`, ev.chain > 1);
        statusText =
          ev.chain > 1
            ? `连锁 x${ev.chain}！消除 ${ev.lines} 线 +${ev.points} 分`
            : `消除 ${ev.lines} 线 +${ev.points} 分`;
        setText(statusEl, statusText);
        if (ev.chain > 1) chrome.toast(`连锁 x${ev.chain} · +${ev.points} 分`, 1300);
      } else if (ev.type === 'levelUp') {
        lastEvent = 'levelUp';
        sfx.play('success');
        chrome.toast(`升到 ${ev.level} 级 · 下落更快了`, 1300);
      } else if (ev.type === 'gameOver') {
        lastEvent = 'gameOver';
        over = true;
      }
    }
    updateHud();
    publishDataset();
    if (over) handleDone();
  }

  function command(cmd: ColumnsCommand): void {
    sfx.unlock();
    if (dialog.isOpen || state.status !== 'playing') return;
    const res = dispatchColumns(state, cmd);
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    draw();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    flashes.length = 0;
    popups.length = 0;
    state = createStateColumns(newSeed(), cfg);
    lastEvent = '';
    lastPoints = 0;
    statusText = '左右移动 · 转色 · 落下';
    updateHud();
    publishDataset();
    draw();
    chrome.toast(`${diffName()} · 宝石 ${cfg.colors} 色`, 1500);
  }

  function stepSim(dtMs: number): void {
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.life -= dtMs;
      if (f.life <= 0) flashes.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    if (dialog.isOpen || state.status !== 'playing') return;
    if (document.hidden) return;
    const res = tickColumns(state, dtMs);
    if (res.events.length > 0 || res.state !== state) {
      state = res.state;
      handleEvents(res.events);
    }
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  // ---------- input ----------

  btnLeft.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).blur();
    command({ type: 'left' });
  });
  btnCycle.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).blur();
    command({ type: 'cycle' });
  });
  btnRight.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).blur();
    command({ type: 'right' });
  });
  btnDrop.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).blur();
    command({ type: 'drop' });
  });

  let ptr: { x: number; y: number } | null = null;
  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    ptr = { x: e.clientX, y: e.clientY };
    try {
      (stageEl as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events may not support capture */
    }
  });
  stageEl.addEventListener('pointerup', (e) => {
    if (!ptr) return;
    const start = ptr;
    ptr = null;
    if (!dialog.isOpen && state.status === 'playing') {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dy > 28 && Math.abs(dy) > Math.abs(dx)) {
        command({ type: 'drop' });
        return;
      }
      if (dx > 22) {
        command({ type: 'right' });
        return;
      }
      if (dx < -22) {
        command({ type: 'left' });
        return;
      }
      const rect = stageEl.getBoundingClientRect();
      const rel = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      if (rel < 0.34) command({ type: 'left' });
      else if (rel > 0.66) command({ type: 'right' });
      else command({ type: 'cycle' });
    }
  });
  stageEl.addEventListener('pointercancel', () => {
    ptr = null;
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    let cmd: ColumnsCommand | null = null;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') cmd = { type: 'left' };
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') cmd = { type: 'right' };
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space' || e.key === ' ') {
      cmd = { type: 'cycle' };
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === 'Enter') cmd = { type: 'drop' };
    if (!cmd) return;
    e.preventDefault();
    if (e.repeat) return;
    command(cmd);
  });

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[columns] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  onViewportChange();
  newGame();
  palette = readPalette();
  loop.start();
  bindVisibilityPause(loop);
}