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
  createStatePath,
  dispatchPath,
  normalizeConfigPath,
  pathScore,
  pathVisited,
  type PathEvent,
  type PathMode,
  type StatePath,
} from '@games/kernel-path';
import {
  bindGridClicks,
  buildButtonGrid,
  cellFromPoint,
  cellHitFromEvent,
  setClasses,
} from '@games/grid-ui';

export interface GamePathOptions {
  size?: number;
  mode?: PathMode;
}

export interface BootPathConfig {
  brand: BrandConfig;
  game?: GamePathOptions;
}

const MODE_LABEL: Record<PathMode, string> = { classic: '计时模式', relaxed: '悠闲模式' };

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootPath({ brand, game }: BootPathConfig): void {
  const cfg = normalizeConfigPath(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `path:best:${cfg.size}:${cfg.mode}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0 ? Math.floor(loadedBest) : 0;

  const boardEl = $('#board');
  const statusEl = $('#status');
  const movesEl = $('#st-moves');
  const timeEl = $('#st-time');
  const hintsEl = $('#st-hints');
  const bestEl = $('#st-best');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalTime = $('#modal-time');
  const modalScore = $('#modal-score');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StatePath = createStatePath(newSeed(), cfg);
  let cells: HTMLButtonElement[][] = [];
  let rafId: number | null = null;
  let lastTs = 0;
  let activePointer: number | null = null;
  let dragMoved = false;
  let suppressClick = false;
  let suppressTimer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    boardEl.style.setProperty('--n', String(cfg.size));
    cells = buildButtonGrid(boardEl, cfg.size, cfg.size, {
      className: 'gp-cell',
      label: (r, c) => `第 ${r + 1} 行第 ${c + 1} 列`,
    });
  }

  function updateTimeText(): void {
    if (state.mode === 'classic') setText(timeEl, formatTime(state.elapsedMs));
    else setText(timeEl, '—');
  }

  function render(): void {
    const indexByKey = new Map<string, number>();
    state.path.forEach((p, i) => indexByKey.set(`${p.r},${p.c}`, i));
    const end = state.path[state.path.length - 1]!;
    const hint = state.hintCell;
    for (const row of cells) {
      for (const el of row) {
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        const idx = indexByKey.get(`${r},${c}`);
        const isStart = r === state.start.r && c === state.start.c;
        const isGoal = r === state.goal.r && c === state.goal.c;
        const isTip = r === end.r && c === end.c;
        const isHint = !!hint && hint.r === r && hint.c === c;
        setClasses(el, 'gp-cell', {
          'is-visited': idx !== undefined,
          'is-start': isStart,
          'is-goal': isGoal,
          'is-tip': isTip,
          'is-hint': isHint,
        });
        const what = isTip
          ? '当前笔尖'
          : idx !== undefined
            ? `已连接第 ${idx + 1} 个格子`
            : isGoal
              ? '终点，未到达'
              : '未走过';
        el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${what}${isHint ? '，建议下一步' : ''}`);
        el.setAttribute('aria-pressed', idx !== undefined ? 'true' : 'false');
      }
    }
    boardEl.setAttribute(
      'aria-label',
      `一笔画 ${cfg.size}×${cfg.size} 棋盘，已连接 ${state.path.length} 格，共 ${state.total} 格`,
    );
    undoBtn.disabled = state.status !== 'playing' || state.path.length <= 1 || dialog.isOpen;
    undoBtn.setAttribute('aria-disabled', undoBtn.disabled ? 'true' : 'false');
    hintBtn.disabled = state.status !== 'playing' || state.hintCell !== null || dialog.isOpen;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
  }

  function updateHud(): void {
    setText(movesEl, String(state.moves));
    setText(hintsEl, String(state.hintsUsed));
    setText(bestEl, best > 0 ? String(best) : '—');
    updateTimeText();
  }

  function setStatus(): void {
    if (state.status === 'won') {
      setText(statusEl, '一笔画成！');
    } else if (state.hintCell) {
      setText(statusEl, `提示：下一步第 ${state.hintCell.r + 1} 行第 ${state.hintCell.c + 1} 列`);
    } else if (state.path.length === 1) {
      setText(statusEl, '从「起」出发，一笔经过全部格子到达「终」');
    } else {
      setText(statusEl, `已连接 ${state.path.length}/${state.total} 格 · 继续走向「终」`);
    }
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
    if (state.mode !== 'classic' || state.status !== 'playing') return;
    const step = (ts: number): void => {
      rafId = null;
      if (state.mode !== 'classic' || state.status !== 'playing' || dialog.isOpen) {
        lastTs = 0;
        return;
      }
      const raw = lastTs > 0 ? ts - lastTs : 0;
      lastTs = ts;
      const dt = Math.max(0, Math.min(250, raw));
      if (dt > 0) {
        const res = dispatchPath(state, { type: 'tick', ms: dt });
        if (res.state !== state) {
          state = res.state;
          updateTimeText();
        }
      }
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
  }

  function showWinModal(score: number): void {
    setText(modalEyebrow, 'PATH COMPLETE');
    setText(modalTitle, '一笔画成！');
    setText(
      modalText,
      `${cfg.size}×${cfg.size} · ${MODE_LABEL[cfg.mode]} · ${state.hintsUsed > 0 ? `使用提示 ${state.hintsUsed} 次` : '全程未用提示'} · 最佳 ${best > 0 ? best : score}`,
    );
    setText(modalMoves, String(state.moves));
    setText(modalTime, state.mode === 'classic' ? formatTime(state.elapsedMs) : '—');
    setText(modalScore, String(score));
    updateHud();
    dialog.open();
    sfx.play('record');
    hapticCue('success');
  }

  function react(events: PathEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'stepped') {
        sfx.play('place');
        hapticCue('step');
      } else if (ev.type === 'undone') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'hinted') {
        sfx.play('spawn');
        hapticCue('tap');
        chrome.toast(
          ev.cell ? `提示：下一步第 ${ev.cell.r + 1} 行第 ${ev.cell.c + 1} 列` : '当前走法已无法完成，先撤销几步试试',
          1500,
        );
      } else if (ev.type === 'reset') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'won') {
        stopClock();
        const score = pathScore(state);
        if (score > best) {
          best = score;
          store.save(bestSlot, best);
        }
        render();
        updateHud();
        setStatus();
        showWinModal(score);
      }
    }
  }

  function cellStep(r: number, c: number): boolean {
    if (dialog.isOpen || state.status !== 'playing') return false;
    const end = state.path[state.path.length - 1]!;
    if (end.r === r && end.c === c) return false;
    const len = state.path.length;
    if (len > 1) {
      const prev = state.path[len - 2]!;
      if (prev.r === r && prev.c === c) {
        sfx.unlock();
        const res = dispatchPath(state, { type: 'undo' });
        if (res.state === state) return false;
        state = res.state;
        react(res.events);
        render();
        updateHud();
        setStatus();
        return true;
      }
    }
    if (Math.abs(end.r - r) + Math.abs(end.c - c) !== 1) return false;
    if (pathVisited(state)[r]?.[c]) return false;
    sfx.unlock();
    const res = dispatchPath(state, { type: 'step', r, c });
    if (res.state === state) return false;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    if (state.status === 'playing') setStatus();
    return true;
  }

  function undo(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.path.length <= 1) return;
    sfx.unlock();
    const res = dispatchPath(state, { type: 'undo' });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    setStatus();
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.hintCell !== null) return;
    sfx.unlock();
    const res = dispatchPath(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    setStatus();
  }

  function resetPuzzle(): void {
    stopClock();
    dialog.close();
    const res = dispatchPath(state, { type: 'reset' });
    state = res.state;
    react(res.events);
    render();
    updateHud();
    setStatus();
    startClock();
    chrome.toast('已重新开始本题', 1200);
  }

  function newGame(): void {
    stopClock();
    dialog.close();
    state = createStatePath(newSeed(), cfg);
    render();
    updateHud();
    setStatus();
    startClock();
    chrome.toast(`${cfg.size}×${cfg.size} · ${MODE_LABEL[cfg.mode]}`, 1500);
  }

  boardEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    activePointer = e.pointerId;
    dragMoved = false;
    const hit = cellHitFromEvent(boardEl, '.gp-cell', e);
    if (hit) cellStep(hit.r, hit.c);
  });
  boardEl.addEventListener('pointermove', (e) => {
    if (activePointer !== e.pointerId) return;
    const hit = cellFromPoint(e.clientX, e.clientY, boardEl, '.gp-cell');
    if (!hit) return;
    const before = state;
    if (cellStep(hit.r, hit.c) && state !== before) dragMoved = true;
  });
  const endPointer = (e: PointerEvent): void => {
    if (activePointer !== e.pointerId) return;
    activePointer = null;
    if (dragMoved) {
      suppressClick = true;
      if (suppressTimer !== undefined) window.clearTimeout(suppressTimer);
      suppressTimer = window.setTimeout(() => {
        suppressClick = false;
        suppressTimer = undefined;
      }, 120);
    }
    dragMoved = false;
  };
  boardEl.addEventListener('pointerup', endPointer);
  boardEl.addEventListener('pointercancel', endPointer);

  bindGridClicks(boardEl, '.gp-cell', (hit) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    cellStep(hit.r, hit.c);
  });
  undoBtn.addEventListener('click', undo);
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
    } else if (state.mode === 'classic' && state.status === 'playing' && !dialog.isOpen && rafId === null) {
      startClock();
    }
  });

  buildBoard();
  render();
  updateHud();
  setStatus();
  startClock();
  pulseClass(movesEl, 'is-bumped');
  chrome.toast(`${cfg.size}×${cfg.size} · ${MODE_LABEL[cfg.mode]}`, 1500);
}