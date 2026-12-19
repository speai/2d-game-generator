import { SaveStore } from '@games/core';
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
  canPlace,
  kernelBlock,
  normalizeConfigBlock,
  pieceCells,
  type BlockPiece,
  type ConfigBlock,
  type StateBlock,
} from '@games/kernel-block';

export type GameBlockOptions = ConfigBlock;

export interface BootBlockConfig {
  brand: BrandConfig;
  game?: GameBlockOptions;
}

const SHAPE_COLORS = [
  '#f87171',
  '#fb923c',
  '#fbbf24',
  '#a3e635',
  '#34d399',
  '#2dd4bf',
  '#38bdf8',
  '#60a5fa',
  '#818cf8',
  '#a78bfa',
  '#e879f9',
  '#f472b6',
  '#94a3b8',
  '#4ade80',
  '#facc15',
  '#fb7185',
];

function colorOf(shape: number): string {
  return SHAPE_COLORS[shape % SHAPE_COLORS.length] as string;
}

function pieceDims(piece: BlockPiece): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const [r, c] of piece.cells) {
    if (c + 1 > w) w = c + 1;
    if (r + 1 > h) h = r + 1;
  }
  return { w, h };
}

function miniHtml(piece: BlockPiece): string {
  const { w, h } = pieceDims(piece);
  const filled = new Set(piece.cells.map(([r, c]) => r * w + c));
  let cells = '';
  for (let i = 0; i < w * h; i++) cells += filled.has(i) ? '<i class="on"></i>' : '<i></i>';
  return `<span class="mini" style="--w:${w};--h:${h};--c:${colorOf(piece.shape)}">${cells}</span>`;
}

export function bootBlock({ brand, game }: BootBlockConfig): void {
  const cfg = normalizeConfigBlock(game);
  const { size } = cfg;
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `block:best:${cfg.size}:${cfg.shapes}:${cfg.mode}`;
  let bestScore = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestScore) || bestScore < 0) bestScore = 0;

  const boardEl = $('#board');
  const trayEl = $('#tray');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const comboEl = $('#combo');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  let state: StateBlock = kernelBlock.createInitialState(newSeed(), cfg);
  let cells: HTMLButtonElement[] = [];
  let selectedSlot: number | null = null;
  let preview: { cells: number[]; ok: boolean } | null = null;
  let target: { row: number; col: number } | null = null;
  let drag: { slot: number; startX: number; startY: number; moved: boolean; ghost: HTMLElement | null; pointerId: number } | null = null;
  let suppressClickUntil = 0;

  // ---------- rendering ----------

  function buildBoard(s: StateBlock): void {
    boardEl.style.setProperty('--cols', String(s.size));
    boardEl.dataset.size = String(s.size);
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.size * s.size; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bcell';
      btn.dataset.i = String(i);
      btn.tabIndex = -1;
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function renderBoard(): void {
    const previewSet = preview ? new Set(preview.cells) : null;
    const previewOk = preview?.ok === true;
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const v = state.grid[i] as number;
      let cls = 'bcell';
      if (v > 0) cls += ' is-filled';
      if (previewSet?.has(i)) cls += previewOk ? ' is-preview' : ' is-preview-bad';
      if (el.className !== cls) el.className = cls;
      const color = v > 0 ? colorOf(v - 1) : '';
      if (el.style.getPropertyValue('--c') !== color) el.style.setProperty('--c', color);
    }
  }

  function renderTray(): void {
    trayEl.innerHTML = state.tray
      .map((piece, slot) => {
        if (!piece) return `<div class="tray__slot is-empty" data-slot="${slot}" aria-hidden="true"></div>`;
        const active = selectedSlot === slot;
        return `<button type="button" class="tray__slot${active ? ' is-active' : ''}" data-slot="${slot}" aria-pressed="${active}" aria-label="第 ${slot + 1} 块">${miniHtml(piece)}</button>`;
      })
      .join('');
  }

  function updateStats(bump = false): void {
    setText(scoreEl, String(state.score));
    setText(bestEl, String(Math.max(bestScore, state.score)));
    setText(comboEl, String(state.combo));
    if (bump) pulseClass(scoreEl, 'is-bumped');
  }

  function render(): void {
    renderBoard();
    renderTray();
    updateStats();
  }

  function refreshPreview(next: { cells: number[]; ok: boolean } | null): void {
    preview = next;
    renderBoard();
  }

  // ---------- modal ----------

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- game flow ----------

  function selectSlot(slot: number): void {
    if (state.status !== 'playing' || !state.tray[slot]) return;
    selectedSlot = slot;
    preview = null;
    target = null;
    renderTray();
    renderBoard();
  }

  function newGame(): void {
    closeModal();
    state = kernelBlock.createInitialState(newSeed(), cfg);
    selectedSlot = null;
    preview = null;
    target = null;
    cleanupDrag();
    buildBoard(state);
    render();
    const shapeLabel = cfg.shapes === 'big' ? '大块' : '经典';
    const modeLabel = cfg.mode === 'combo' ? '连消加倍' : '经典';
    chrome.toast(`${size}×${size} · ${shapeLabel}形状 · ${modeLabel}`, 1500);
  }

  function handleOver(): void {
    const newRecord = state.score > bestScore;
    if (newRecord) {
      bestScore = state.score;
      store.save(bestSlot, bestScore);
    }
    selectedSlot = null;
    preview = null;
    renderTray();
    renderBoard();
    updateStats(true);
    sfx.play('fail');
    if (newRecord) sfx.play('record', { delay: 0.2 });
    hapticCue('fail');
    window.setTimeout(() => {
      if (state.status !== 'over') return;
      setText(modalTitle, '没有位置了');
      setText(modalText, newRecord ? '本局刷新了最高分！' : '三块都放不下啦，再来一局。');
      setText(modalScore, String(state.score));
      setText(modalBest, String(bestScore));
      openModal();
    }, 380);
  }

  function tryPlace(slot: number, row: number, col: number): void {
    if (state.status !== 'playing') return;
    const piece = state.tray[slot];
    if (!piece) return;
    sfx.unlock();
    if (!canPlace(state.grid, size, piece, row, col)) {
      sfx.play('bump');
      pulseClass(boardEl, 'is-shake');
      return;
    }
    const res = kernelBlock.dispatch(state, { type: 'place', slot, row, col });
    if (res.events[0]?.type !== 'place') return;
    state = res.state;
    selectedSlot = null;
    preview = null;
    target = null;
    const clearEv = res.events.find((e) => e.type === 'clear');
    if (clearEv?.type === 'clear') {
      sfx.play('match');
      if (state.combo >= 2) sfx.play('combo', { delay: 0.08 });
      hapticCue('combo');
      chrome.toast(`消除 ${clearEv.lines} 线 · +${clearEv.points}`, 1200);
    } else {
      sfx.play('place');
      hapticCue('tap');
    }
    render();
    updateStats(clearEv?.type === 'clear');
    if (state.status === 'over') handleOver();
  }

  // ---------- drag & drop ----------

  function cleanupDrag(): void {
    if (drag?.ghost) drag.ghost.remove();
    drag = null;
    target = null;
    preview = null;
    document.querySelectorAll('.drag-ghost').forEach((el) => el.remove());
  }

  function buildGhost(slot: number): HTMLElement | null {
    const piece = state.tray[slot];
    if (!piece) return null;
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.innerHTML = miniHtml(piece);
    document.body.appendChild(ghost);
    return ghost;
  }

  function updateGhost(e: PointerEvent): void {
    if (!drag?.ghost) return;
    const piece = state.tray[drag.slot];
    if (!piece) return;
    const first = cells[0]?.getBoundingClientRect();
    if (!first) return;
    const second = cells[1]?.getBoundingClientRect();
    const stride = second ? second.left - first.left : first.width;
    const cellPx = first.width;
    const { w, h } = pieceDims(piece);
    const ghostW = w * stride - (stride - cellPx);
    const ghostH = h * stride - (stride - cellPx);
    const left = e.clientX - ghostW / 2;
    const top = e.clientY - ghostH - 20;
    drag.ghost.style.width = `${ghostW}px`;
    drag.ghost.style.height = `${ghostH}px`;
    drag.ghost.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    const col = Math.round((left - first.left) / stride);
    const row = Math.round((top - first.top) / stride);
    target = { row, col };
    const ok = canPlace(state.grid, size, piece, row, col);
    const idxs = ok ? pieceCells(piece, row, col).map(([r, c]) => r * size + c) : [];
    refreshPreview({ cells: idxs, ok });
  }

  trayEl.addEventListener('pointerdown', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.tray__slot') : null;
    if (!btn || btn.classList.contains('is-empty')) return;
    const slot = Number(btn.dataset.slot);
    selectSlot(slot);
    drag = { slot, startX: e.clientX, startY: e.clientY, moved: false, ghost: null, pointerId: e.pointerId };
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7) return;
      drag.moved = true;
      drag.ghost = buildGhost(drag.slot);
    }
    updateGhost(e);
  });

  const endDrag = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const current = drag;
    if (current.moved) {
      suppressClickUntil = performance.now() + 350;
      const t = target;
      const okPreview = preview?.ok === true;
      cleanupDrag();
      drag = null;
      if (okPreview && t) tryPlace(current.slot, t.row, t.col);
      else {
        selectedSlot = null;
        renderTray();
        renderBoard();
      }
    } else {
      drag = null;
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // ---------- click / keyboard fallback ----------

  trayEl.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.tray__slot') : null;
    if (!btn || btn.classList.contains('is-empty')) return;
    selectSlot(Number(btn.dataset.slot));
  });

  boardEl.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) return;
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.bcell') : null;
    if (!btn || selectedSlot === null) return;
    const i = Number(btn.dataset.i);
    tryPlace(selectedSlot, Math.floor(i / size), i % size);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '3') selectSlot(Number(e.key) - 1);
    if (e.key === 'Escape') {
      selectedSlot = null;
      renderTray();
      renderBoard();
    }
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard(state);
  render();
  const shapeLabel = cfg.shapes === 'big' ? '大块' : '经典';
  const modeLabel = cfg.mode === 'combo' ? '连消加倍' : '经典';
  chrome.toast(`${size}×${size} · ${shapeLabel}形状 · ${modeLabel}`, 1500);
}