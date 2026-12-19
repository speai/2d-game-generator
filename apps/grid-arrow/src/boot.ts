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
  createStateArrow,
  dispatchArrow,
  normalizeConfigArrow,
  type ArrowDifficulty,
  type ArrowDir,
  type ArrowEvent,
  type StateArrow,
} from '@games/kernel-arrow';
import { bindGridClicks, buildButtonGrid, setClasses, setGridVars } from '@games/grid-ui';

export interface GameArrowOptions {
  size?: number;
  difficulty?: string;
}

export interface BootArrowConfig {
  brand: BrandConfig;
  game?: GameArrowOptions;
}

const DIFF_LABEL: Record<ArrowDifficulty, string> = { easy: '轻松', normal: '标准', hard: '烧脑' };
const ARROW_GLYPH: Record<ArrowDir, string> = { up: '↑', right: '→', down: '↓', left: '←' };
const DIR_LABEL: Record<ArrowDir, string> = { up: '向上', right: '向右', down: '向下', left: '向左' };

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootArrow({ brand, game }: BootArrowConfig): void {
  const cfg = normalizeConfigArrow(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `arrow:best:${cfg.size}:${cfg.difficulty}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best =
    typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0
      ? Math.floor(loadedBest)
      : 0;

  const boardEl = $('#board');
  const leftEl = $('#st-left');
  const movesEl = $('#st-moves');
  const timeEl = $('#st-time');
  const bestEl = $('#st-best');
  const statusEl = $('#status');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalMoves = $('#modal-moves');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateArrow = createStateArrow(newSeed(), cfg);
  let bestAtStart = best;
  let cells: HTMLButtonElement[][] = [];
  let rafId: number | null = null;
  let lastTs = 0;
  let lastSec = -1;
  let notice = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    boardEl.style.setProperty('--n', String(cfg.size));
    setGridVars(boardEl, cfg.size, cfg.size);
    boardEl.dataset.size = String(cfg.size);
    cells = buildButtonGrid(boardEl, cfg.size, cfg.size, {
      className: 'ga-cell',
      label: (r, c) => `第 ${r + 1} 行第 ${c + 1} 列`,
    });
  }

  function refreshTime(force = false): void {
    const sec = Math.floor(state.elapsedMs / 1000);
    if (!force && sec === lastSec) return;
    lastSec = sec;
    setText(timeEl, formatTime(state.elapsedMs));
  }

  function statusText(): string {
    if (state.status === 'won') return '全部箭头都飞出去啦！';
    if (state.hintCell) return `提示：第 ${state.hintCell.r + 1} 行第 ${state.hintCell.c + 1} 列可以飞出`;
    if (notice) return notice;
    return `剩余 ${state.remaining} 个箭头 · 点按箭头让它滑出棋盘`;
  }

  function render(): void {
    const hint = state.hintCell;
    for (let r = 0; r < cfg.size; r++) {
      for (let c = 0; c < cfg.size; c++) {
        const el = cells[r]![c]!;
        const arrow = state.board[r]![c] ?? null;
        const isHint = !!hint && hint.r === r && hint.c === c;
        setClasses(el, 'ga-cell', { 'is-arrow': !!arrow, 'is-hint': isHint });
        if (arrow) {
          el.dataset.dir = arrow.dir;
          el.textContent = ARROW_GLYPH[arrow.dir];
        } else {
          delete el.dataset.dir;
          el.textContent = '';
        }
        const what = arrow
          ? `${DIR_LABEL[arrow.dir]}箭头${isHint ? '，提示可以飞出' : ''}`
          : '空位';
        el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${what}`);
      }
    }
    boardEl.dataset.status = state.status;
    boardEl.dataset.remaining = String(state.remaining);
    boardEl.dataset.moves = String(state.moves);
    boardEl.dataset.hint = state.hintCell ? `${state.hintCell.r},${state.hintCell.c}` : '';
    boardEl.setAttribute(
      'aria-label',
      `箭头消消 ${cfg.size}×${cfg.size} 棋盘，剩余 ${state.remaining} 个箭头，已走 ${state.moves} 步`,
    );
    hintBtn.disabled = state.status !== 'playing' || state.hintCell !== null || dialog.isOpen;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
    resetBtn.disabled = state.status !== 'playing' || dialog.isOpen;
    resetBtn.setAttribute('aria-disabled', resetBtn.disabled ? 'true' : 'false');
  }

  function updateHud(): void {
    setText(leftEl, String(state.remaining));
    setText(movesEl, String(state.moves));
    setText(bestEl, best > 0 ? String(best) : '0');
    refreshTime(true);
    setText(statusEl, statusText());
  }

  function stopClock(): void {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
  }

  function startClock(): void {
    stopClock();
    if (state.status !== 'playing') return;
    const step = (ts: number): void => {
      rafId = null;
      if (state.status !== 'playing' || dialog.isOpen) {
        lastTs = 0;
        return;
      }
      const raw = lastTs > 0 ? ts - lastTs : 0;
      lastTs = ts;
      const dt = Math.max(0, Math.min(250, raw));
      if (dt > 0) {
        const res = dispatchArrow(state, { type: 'tick', ms: dt });
        if (res.state !== state) {
          state = res.state;
          refreshTime();
        }
      }
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
  }

  function handleEvents(events: ArrowEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'cleared') {
        notice = '';
        sfx.play('flip');
        hapticCue('tap');
      } else if (ev.type === 'blocked') {
        notice = `第 ${ev.r + 1} 行第 ${ev.c + 1} 列被挡住了`;
        sfx.play('bump');
        hapticCue('warning');
      } else if (ev.type === 'hinted') {
        notice = '';
        sfx.play('spawn');
        hapticCue('tap');
        if (ev.cell) chrome.toast(`提示：第 ${ev.cell.r + 1} 行第 ${ev.cell.c + 1} 列可以飞出`, 1500);
      } else if (ev.type === 'reset') {
        notice = '';
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'won') {
        stopClock();
        const record = ev.score > bestAtStart && ev.score > 0;
        if (ev.score > best) {
          best = ev.score;
          store.save(bestSlot, best);
        }
        pulseClass(bestEl, 'is-bumped');
        setText(modalText, `${cfg.size}×${cfg.size} · ${DIFF_LABEL[cfg.difficulty]} · 用时 ${formatTime(ev.elapsedMs)} · 提示 ${state.hintsUsed} 次${record ? ' · 新纪录！' : ''}`);
        setText(modalScore, String(ev.score));
        setText(modalMoves, String(ev.moves));
        dialog.open();
        sfx.play('record');
        hapticCue('success');
      }
    }
  }

  function tapCell(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchArrow(state, { type: 'tap', r, c });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
    const blocked = res.events.find((ev) => ev.type === 'blocked');
    if (blocked) {
      const el = cells[blocked.r]?.[blocked.c];
      if (el) {
        el.classList.add('is-nope');
        window.setTimeout(() => el.classList.remove('is-nope'), 320);
      }
    }
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.hintCell) return;
    sfx.unlock();
    const res = dispatchArrow(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
  }

  function resetPuzzle(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchArrow(state, { type: 'reset' });
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
    startClock();
    chrome.toast('已重新开始本题', 1200);
  }

  function newGame(): void {
    stopClock();
    dialog.close();
    bestAtStart = best;
    state = createStateArrow(newSeed(), cfg);
    notice = '';
    lastSec = -1;
    render();
    updateHud();
    startClock();
    chrome.toast(`${cfg.size}×${cfg.size} · ${DIFF_LABEL[cfg.difficulty]} · ${state.remaining} 个箭头`, 1500);
  }

  bindGridClicks(boardEl, '.ga-cell', (hit) => tapCell(hit.r, hit.c));
  hintBtn.addEventListener('click', useHint);
  resetBtn.addEventListener('click', resetPuzzle);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      lastTs = 0;
    } else if (state.status === 'playing' && !dialog.isOpen && rafId === null) {
      startClock();
    }
  });

  buildBoard();
  render();
  updateHud();
  startClock();
  chrome.toast(`${cfg.size}×${cfg.size} · ${DIFF_LABEL[cfg.difficulty]} · ${state.remaining} 个箭头`, 1600);
}