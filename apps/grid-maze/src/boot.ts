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
  createStateMaze,
  dispatchMaze,
  normalizeConfigMaze,
  mazeTimeLeftMs,
  mazeScore,
  type MazeEvent,
  type MazeMode,
  type MazeSize,
  type StateMaze,
} from '@games/kernel-maze';

export interface GameMazeOptions {
  size?: number;
  mode?: MazeMode;
}

export interface BootMazeConfig {
  brand: BrandConfig;
  game?: GameMazeOptions;
}

const SIZE_LABEL: Record<MazeSize, string> = { 7: '7×7', 9: '9×9', 11: '11×11' };

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootMaze({ brand, game }: BootMazeConfig): void {
  const cfg = normalizeConfigMaze(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `maze:best:${cfg.size}:${cfg.mode}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0 ? Math.floor(loadedBest) : 0;

  const boardEl = $('#maze-board');
  const statusEl = $('#status');
  const movesEl = $('#st-moves');
  const timeEl = $('#st-time');
  const hintsEl = $('#st-hints');
  const bestEl = $('#st-best');
  const padUp = $<HTMLButtonElement>('#pad-up');
  const padDown = $<HTMLButtonElement>('#pad-down');
  const padLeft = $<HTMLButtonElement>('#pad-left');
  const padRight = $<HTMLButtonElement>('#pad-right');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateMaze = createStateMaze(newSeed(), cfg);
  let cells: HTMLDivElement[][] = [];
  let tokenEl: HTMLSpanElement | null = null;
  let rafId: number | null = null;
  let lastTs = 0;
  let swipe: { id: number; x: number; y: number } | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    const cols = state.walls[0]?.length ?? 0;
    boardEl.style.setProperty('--cols', String(cols));
    boardEl.replaceChildren();
    cells = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.walls.length; r++) {
      const row: HTMLDivElement[] = [];
      for (let c = 0; c < cols; c++) {
        const d = document.createElement('div');
        d.className = 'mz-cell';
        d.dataset.r = String(r);
        d.dataset.c = String(c);
        row.push(d);
        frag.append(d);
      }
      cells.push(row);
    }
    const token = document.createElement('span');
    token.id = 'mz-player';
    token.className = 'mz-token';
    token.setAttribute('aria-hidden', 'true');
    tokenEl = token;
    frag.append(token);
    boardEl.append(frag);
  }

  function updateTimeText(): void {
    if (state.mode === 'blitz') {
      const left = mazeTimeLeftMs(state);
      setText(timeEl, formatTime(left));
      timeEl.classList.toggle('is-urgent', left <= 10_000 && state.status === 'playing');
    } else {
      setText(timeEl, formatTime(0));
      timeEl.classList.remove('is-urgent');
    }
  }

  function render(): void {
    const hintKeys = new Set(state.hintPath.map((p) => `${p.r},${p.c}`));
    for (let r = 0; r < cells.length; r++) {
      for (let c = 0; c < cells[r]!.length; c++) {
        const el = cells[r]![c]!;
        const cls = ['mz-cell'];
        const wall = state.walls[r]![c] === 1;
        cls.push(wall ? 'is-wall' : 'is-open');
        if (!wall) {
          if (state.visited[r]?.[c]) cls.push('is-visited');
          if (hintKeys.has(`${r},${c}`)) cls.push('is-hint');
          if (r === state.goal.r && c === state.goal.c) cls.push('is-goal');
        }
        el.className = cls.join(' ');
      }
    }
    if (tokenEl) {
      tokenEl.style.gridRow = String(state.pos.r + 1);
      tokenEl.style.gridColumn = String(state.pos.c + 1);
    }
    boardEl.setAttribute(
      'aria-label',
      `迷宫 ${cfg.size}×${cfg.size}，当前位置第 ${state.pos.r + 1} 行第 ${state.pos.c + 1} 列，出口第 ${state.goal.r + 1} 行第 ${state.goal.c + 1} 列`,
    );
    setText(movesEl, String(state.moves));
    setText(hintsEl, String(state.hintsUsed));
    hintBtn.disabled = state.status !== 'playing' || dialog.isOpen || state.hintPath.length > 0;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
    updateTimeText();
  }

  function updateHud(): void {
    setText(movesEl, String(state.moves));
    setText(hintsEl, String(state.hintsUsed));
    setText(bestEl, best > 0 ? String(best) : '—');
    updateTimeText();
  }

  function setStatus(): void {
    if (state.status === 'won') setText(statusEl, '抵达出口！');
    else if (state.status === 'timeout') setText(statusEl, '时间到');
    else if (state.hintPath.length > 0) setText(statusEl, '沿高亮路线走向出口');
    else if (state.mode === 'blitz') setText(statusEl, '限时 90 秒 · 走向右下角出口');
    else setText(statusEl, '滑动、方向键或 WASD 走向出口');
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
    if (state.mode !== 'blitz' || state.status !== 'playing') return;
    const step = (ts: number): void => {
      rafId = null;
      if (state.mode !== 'blitz' || state.status !== 'playing' || dialog.isOpen) {
        lastTs = 0;
        return;
      }
      const raw = lastTs > 0 ? ts - lastTs : 0;
      lastTs = ts;
      const dt = Math.max(0, Math.min(250, raw));
      if (dt > 0) {
        const res = dispatchMaze(state, { type: 'tick', ms: dt });
        if (res.state !== state) {
          state = res.state;
          updateTimeText();
          react(res.events);
          if (state.status !== 'playing') {
            render();
            return;
          }
        }
      }
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
  }

  function showResultModal(kind: 'won' | 'timeout'): void {
    const won = kind === 'won';
    const score = won ? mazeScore(state) : 0;
    const usedMs = state.mode === 'blitz' ? state.limitMs - mazeTimeLeftMs(state) : state.elapsedMs;
    setText(modalEyebrow, won ? 'MAZE CLEAR' : 'TIME UP');
    setText(modalTitle, won ? '抵达出口！' : '时间到');
    setText(
      modalText,
      won
        ? `${SIZE_LABEL[cfg.size]} · ${cfg.mode === 'blitz' ? '限时 90 秒' : '休闲模式'} · 用时 ${formatTime(usedMs)} · ${state.hintsUsed > 0 ? `使用提示 ${state.hintsUsed} 次` : '全程未用提示'} · 得分 ${score}`
        : '90 秒倒计时结束，再试一次吧。',
    );
    setText(modalMoves, String(state.moves));
    setText(modalTime, formatTime(usedMs));
    setText(modalBest, best > 0 ? String(best) : '—');
    updateHud();
    dialog.open();
    if (won) {
      sfx.play('record');
      hapticCue('success');
    } else {
      sfx.play('fail');
      hapticCue('fail');
    }
  }

  function react(events: MazeEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'moved') {
        sfx.play('place');
        hapticCue('step');
      } else if (ev.type === 'hint') {
        sfx.play('spawn');
        hapticCue('tap');
        chrome.toast('已标出最短路线 · 扣 150 分', 1300);
        setStatus();
      } else if (ev.type === 'won') {
        sfx.play('record');
        hapticCue('combo');
        const score = mazeScore(state);
        if (score > best) {
          best = score;
          store.save(bestSlot, best);
        }
        stopClock();
        render();
        updateHud();
        setStatus();
        showResultModal('won');
      } else if (ev.type === 'timeout') {
        stopClock();
        reactTimeout();
      }
    }
  }

  function reactTimeout(): void {
    sfx.play('fail');
    hapticCue('fail');
    render();
    updateHud();
    setStatus();
    showResultModal('timeout');
  }

  function move(dr: number, dc: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchMaze(state, { type: 'move', dr, dc });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    if (state.status === 'playing') {
      setStatus();
      if (state.mode === 'blitz' && rafId === null && !dialog.isOpen) startClock();
    }
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.hintPath.length > 0) return;
    sfx.unlock();
    const res = dispatchMaze(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    setStatus();
  }

  function newGame(): void {
    stopClock();
    dialog.close();
    state = createStateMaze(newSeed(), cfg);
    buildBoard();
    render();
    updateHud();
    setStatus();
    startClock();
    chrome.toast(`${SIZE_LABEL[cfg.size]} · ${cfg.mode === 'blitz' ? '限时 90 秒' : '休闲模式'}`, 1500);
  }

  padUp.addEventListener('click', () => move(-1, 0));
  padDown.addEventListener('click', () => move(1, 0));
  padLeft.addEventListener('click', () => move(0, -1));
  padRight.addEventListener('click', () => move(0, 1));
  hintBtn.addEventListener('click', useHint);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  boardEl.addEventListener('pointerdown', (e) => {
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  boardEl.addEventListener('pointerup', (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (Math.max(ax, ay) < 18) return;
    if (ax >= ay) move(0, dx > 0 ? 1 : -1);
    else move(dy > 0 ? 1 : -1, 0);
  });
  boardEl.addEventListener('pointercancel', () => {
    swipe = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    let dr = 0;
    let dc = 0;
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        dr = -1;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        dr = 1;
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        dc = -1;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        dc = 1;
        break;
      default:
        return;
    }
    if (dialog.isOpen) return;
    e.preventDefault();
    move(dr, dc);
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      lastTs = 0;
    } else if (state.mode === 'blitz' && state.status === 'playing' && !dialog.isOpen && rafId === null) {
      startClock();
    }
  });

  buildBoard();
  render();
  updateHud();
  setStatus();
  startClock();
  pulseClass(movesEl, 'is-bumped');
  chrome.toast(`${SIZE_LABEL[cfg.size]} · ${cfg.mode === 'blitz' ? '限时 90 秒' : '休闲模式'}`, 1500);
}