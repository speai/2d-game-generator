import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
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
  createStateFall,
  dispatchFall,
  fallGhostRow,
  fallPieceCells,
  fallShapeCells,
  normalizeConfigFall,
  type FallBoardPreset,
  type FallCommand,
  type FallEvent,
  type FallSpeed,
  type StateFall,
} from '@games/kernel-fall';
import { buildGrid, directionFromSwipe, setGridVars } from '@games/grid-ui';

export interface GameFallOptions {
  board?: string;
  speed?: string;
  preview?: number;
}

export interface BootFallConfig {
  brand: BrandConfig;
  game?: GameFallOptions;
}

const BOARD_LABEL: Record<FallBoardPreset, string> = {
  '10x20': '10×20 标准盘',
  '8x16': '8×16 紧凑盘',
};
const SPEED_LABEL: Record<FallSpeed, string> = { slow: '慢速', normal: '标准', fast: '快速' };

function miniPieceEl(kind: number): HTMLElement {
  const shape = fallShapeCells(kind, 0);
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of shape) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  const w = maxC + 1;
  const h = maxR + 1;
  const piece = document.createElement('div');
  piece.className = `gf-mini__piece gf-k${kind + 1}`;
  piece.style.setProperty('--w', String(w));
  piece.style.setProperty('--h', String(h));
  piece.style.gridTemplateColumns = `repeat(${w}, 1fr)`;
  piece.style.gridTemplateRows = `repeat(${h}, 1fr)`;
  for (const [r, c] of shape) {
    const cell = document.createElement('span');
    cell.style.gridRow = String(r + 1);
    cell.style.gridColumn = String(c + 1);
    piece.appendChild(cell);
  }
  return piece;
}

export function bootFall({ brand, game }: BootFallConfig): void {
  const cfg = normalizeConfigFall(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `fall:best:${cfg.board}:${cfg.speed}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best =
    typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0
      ? Math.floor(loadedBest)
      : 0;

  const boardEl = $('#board');
  const scoreEl = $('#st-score');
  const linesEl = $('#st-lines');
  const levelEl = $('#st-level');
  const bestEl = $('#st-best');
  const sideLevelEl = $('#side-level');
  const holdEl = $('#hold');
  const nextEl = $('#next');
  const statusEl = $('#status');
  const leftBtn = $<HTMLButtonElement>('#btn-left');
  const rightBtn = $<HTMLButtonElement>('#btn-right');
  const rotateBtn = $<HTMLButtonElement>('#btn-rotate');
  const softBtn = $<HTMLButtonElement>('#btn-soft');
  const hardBtn = $<HTMLButtonElement>('#btn-hard');
  const holdBtn = $<HTMLButtonElement>('#btn-hold');
  const pauseBtn = $<HTMLButtonElement>('#btn-pause');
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

  let state: StateFall = createStateFall(newSeed(), cfg);
  let bestAtStart = best;
  let lastLevel = 1;
  let cells: HTMLDivElement[][] = [];
  let ghostLayer!: HTMLDivElement;
  let activeLayer!: HTMLDivElement;
  const ghostBlocks: HTMLDivElement[] = [];
  const activeBlocks: HTMLDivElement[] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    setGridVars(boardEl, cfg.rows, cfg.cols);
    boardEl.style.setProperty('--n', String(cfg.cols));
    boardEl.dataset.cols = String(cfg.cols);
    boardEl.dataset.rows = String(cfg.rows);
    cells = buildGrid<HTMLDivElement>(boardEl, cfg.rows, cfg.cols, () => {
      const cell = document.createElement('div');
      cell.className = 'gf-cell';
      return cell;
    }) as HTMLDivElement[][];
    ghostLayer = document.createElement('div');
    ghostLayer.className = 'gf-layer gf-ghost';
    ghostLayer.setAttribute('aria-hidden', 'true');
    activeLayer = document.createElement('div');
    activeLayer.className = 'gf-layer gf-active';
    activeLayer.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) {
      const gb = document.createElement('div');
      gb.className = 'gf-block';
      ghostLayer.appendChild(gb);
      ghostBlocks.push(gb);
      const ab = document.createElement('div');
      ab.className = 'gf-block';
      activeLayer.appendChild(ab);
      activeBlocks.push(ab);
    }
    const pausedEl = document.createElement('div');
    pausedEl.className = 'gf-paused';
    pausedEl.setAttribute('aria-hidden', 'true');
    pausedEl.innerHTML = '<span>已暂停</span><small>点按棋盘继续</small>';
    boardEl.append(ghostLayer, activeLayer, pausedEl);
  }

  function placeBlocks(layer: HTMLDivElement, blocks: HTMLDivElement[], kind: number, positions: { r: number; c: number }[]): void {
    for (let i = 0; i < blocks.length; i++) {
      const el = blocks[i]!;
      const pos = positions[i];
      if (!pos || pos.r < 0 || pos.r >= cfg.rows) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = '';
      el.className = `gf-block gf-k${kind + 1}`;
      el.style.left = `${(pos.c / cfg.cols) * 100}%`;
      el.style.top = `${(pos.r / cfg.rows) * 100}%`;
      el.style.width = `${100 / cfg.cols}%`;
      el.style.height = `${100 / cfg.rows}%`;
    }
    layer.classList.remove('is-hidden');
  }

  function renderActive(): void {
    const active = state.active;
    if (!active) {
      activeLayer.classList.add('is-hidden');
      ghostLayer.classList.add('is-hidden');
      return;
    }
    const pieceCells = fallPieceCells(active);
    placeBlocks(activeLayer, activeBlocks, active.kind, pieceCells);
    const ghostRow = fallGhostRow(state);
    if (ghostRow === null || ghostRow <= active.r) {
      ghostLayer.classList.add('is-hidden');
    } else {
      const offset = ghostRow - active.r;
      placeBlocks(
        ghostLayer,
        ghostBlocks,
        active.kind,
        pieceCells.map((p) => ({ r: p.r + offset, c: p.c })),
      );
    }
  }

  function renderBoard(): void {
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const value = state.board[r]![c] ?? 0;
        const el = cells[r]![c]!;
        el.className = value > 0 ? `gf-cell is-k${value}` : 'gf-cell';
      }
    }
    boardEl.dataset.status = state.status;
    boardEl.dataset.score = String(state.score);
    boardEl.dataset.lines = String(state.lines);
    boardEl.dataset.level = String(state.level);
    boardEl.dataset.active = state.active ? String(state.active.kind) : '';
    boardEl.setAttribute(
      'aria-label',
      `方块消行棋盘 ${cfg.cols}×${cfg.rows}，得分 ${state.score}，已消 ${state.lines} 行，第 ${state.level} 级`,
    );
    boardEl.classList.toggle('is-paused', state.status === 'paused');
  }

  function renderMini(host: HTMLElement, kinds: number[]): void {
    host.replaceChildren();
    host.classList.toggle('is-empty', kinds.length === 0);
    if (kinds.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'gf-mini__empty';
      empty.textContent = '—';
      host.appendChild(empty);
      return;
    }
    for (const kind of kinds) host.appendChild(miniPieceEl(kind));
  }

  function renderPreviews(): void {
    renderMini(nextEl, state.queue.slice(0, cfg.preview));
    renderMini(holdEl, state.hold === null ? [] : [state.hold]);
  }

  function statusText(): string {
    if (state.status === 'over') return '堆叠见顶 · 点「再来一局」继续挑战';
    if (state.status === 'paused') return '已暂停 · 点按棋盘或暂停键继续';
    return `第 ${state.level} 级 · 每消 10 行提速 · ${SPEED_LABEL[cfg.speed]}`;
  }

  function updateHud(): void {
    setText(scoreEl, String(state.score));
    setText(linesEl, String(state.lines));
    setText(levelEl, String(state.level));
    setText(sideLevelEl, String(state.level));
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    const paused = state.status === 'paused';
    setText(pauseBtn, paused ? '▶' : 'Ⅱ');
    pauseBtn.setAttribute('aria-label', paused ? '继续游戏' : '暂停游戏');
    pauseBtn.disabled = state.status === 'over';
  }

  function renderAll(): void {
    renderBoard();
    renderActive();
    renderPreviews();
    updateHud();
    holdBtn.disabled = !state.active || !state.canHold || state.status !== 'playing';
  }

  function finishRun(score: number, lines: number): void {
    const record = score > bestAtStart && score > 0;
    if (score > best) {
      best = score;
      store.save(bestSlot, best);
    }
    updateHud();
    setText(modalEyebrow, 'GAME OVER');
    setText(modalTitle, '堆叠见顶！');
    setText(
      modalText,
      `${BOARD_LABEL[cfg.board]} · ${SPEED_LABEL[cfg.speed]} · 消行 ${lines} 行 · 第 ${state.level} 级${record ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(score));
    setText(modalBest, String(best));
    dialog.open();
    sfx.play(record ? 'record' : 'over');
    hapticCue(record ? 'record' : 'fail');
  }

  function handleEvents(events: FallEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'shifted':
          sfx.play('click');
          break;
        case 'rotated':
          sfx.play('click');
          hapticCue('tap');
          break;
        case 'soft':
          break;
        case 'hard':
          sfx.play('place');
          hapticCue('tap');
          break;
        case 'held':
          sfx.play('flip');
          hapticCue('tap');
          break;
        case 'locked': {
          if (ev.level > lastLevel) {
            lastLevel = ev.level;
            chrome.toast(`升到第 ${ev.level} 级 · 下落更快了`, 1500);
            pulseClass(levelEl, 'is-bumped');
            pulseClass(sideLevelEl, 'is-bumped');
          }
          if (ev.cleared > 0) {
            sfx.play(ev.cleared >= 4 ? 'gold' : 'match', { semitone: Math.min(ev.cleared - 1, 4) });
            hapticCue(ev.cleared >= 2 ? 'combo' : 'success');
            pulseClass(scoreEl, 'is-bumped');
            pulseClass(linesEl, 'is-bumped');
            boardEl.classList.remove('is-clearing');
            void boardEl.offsetWidth;
            boardEl.classList.add('is-clearing');
            if (ev.cleared >= 2) chrome.toast(`消行 ×${ev.cleared} · +${ev.scoreDelta}`, 1500);
          } else {
            sfx.play('place');
            hapticCue('tap');
          }
          break;
        }
        case 'spawned':
          break;
        case 'over':
          finishRun(ev.score, ev.lines);
          break;
        case 'paused':
        case 'resumed':
          break;
      }
    }
  }

  function act(cmd: FallCommand): boolean {
    if (dialog.isOpen) return false;
    if (state.status !== 'playing') return false;
    sfx.unlock();
    const res = dispatchFall(state, cmd);
    if (res.state === state && res.events.length === 0) return false;
    state = res.state;
    handleEvents(res.events);
    renderAll();
    return true;
  }

  function togglePause(): void {
    if (dialog.isOpen || state.status === 'over') return;
    sfx.unlock();
    if (state.status === 'playing') {
      state = dispatchFall(state, { type: 'pause' }).state;
      sfx.play('click');
    } else if (state.status === 'paused') {
      state = dispatchFall(state, { type: 'resume' }).state;
      sfx.play('open');
    }
    renderAll();
  }

  function newGame(): void {
    dialog.close();
    bestAtStart = best;
    lastLevel = 1;
    state = createStateFall(newSeed(), cfg);
    renderAll();
    chrome.toast(`${BOARD_LABEL[cfg.board]} · ${SPEED_LABEL[cfg.speed]} · 预览 ${cfg.preview} 个`, 1600);
  }

  function bindRepeat(btn: HTMLButtonElement, fn: () => void): void {
    let delayId = 0;
    let repeatId = 0;
    const stop = (): void => {
      if (delayId) {
        window.clearTimeout(delayId);
        delayId = 0;
      }
      if (repeatId) {
        window.clearInterval(repeatId);
        repeatId = 0;
      }
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    const start = (e: PointerEvent): void => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stop();
      fn();
      delayId = window.setTimeout(() => {
        delayId = 0;
        repeatId = window.setInterval(() => fn(), 85);
      }, 230);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('click', (e) => {
      if (e.detail === 0) fn();
    });
  }

  // Pointer gestures on the board: tap rotates, swipe moves / hard-drops.
  let gesture: { id: number; x: number; y: number; t: number } | null = null;
  boardEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen) return;
    sfx.unlock();
    if (state.status === 'paused') {
      togglePause();
      return;
    }
    if (state.status !== 'playing') return;
    e.preventDefault();
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  boardEl.addEventListener('pointerup', (e) => {
    if (!gesture || gesture.id !== e.pointerId) return;
    const g = gesture;
    gesture = null;
    if (dialog.isOpen || state.status !== 'playing') return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const elapsed = performance.now() - g.t;
    const dir = directionFromSwipe(dx, dy, 18);
    if (!dir) {
      if (Math.hypot(dx, dy) < 14 && elapsed < 650) act({ type: 'rotate', dir: 1 });
      return;
    }
    if (dir === 'left') act({ type: 'left' });
    else if (dir === 'right') act({ type: 'right' });
    else if (dir === 'down') act({ type: 'soft' });
    else if (dir === 'up') act({ type: 'hard' });
  });
  boardEl.addEventListener('pointercancel', () => {
    gesture = null;
  });
  boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

  bindRepeat(leftBtn, () => act({ type: 'left' }));
  bindRepeat(rightBtn, () => act({ type: 'right' }));
  bindRepeat(softBtn, () => act({ type: 'soft' }));
  rotateBtn.addEventListener('click', () => act({ type: 'rotate', dir: 1 }));
  hardBtn.addEventListener('click', () => act({ type: 'hard' }));
  holdBtn.addEventListener('click', () => act({ type: 'hold' }));
  pauseBtn.addEventListener('click', () => togglePause());
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (!dialog.isOpen) {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if (dialog.isOpen) return;
    const repeatable = e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S';
    if (e.repeat && !repeatable) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      act({ type: 'left' });
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      act({ type: 'right' });
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      act({ type: 'soft' });
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      act({ type: 'rotate', dir: 1 });
    } else if (e.key === 'z' || e.key === 'Z') {
      e.preventDefault();
      act({ type: 'rotate', dir: -1 });
    } else if (e.key === ' ') {
      e.preventDefault();
      act({ type: 'hard' });
    } else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') {
      e.preventDefault();
      act({ type: 'hold' });
    }
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.status === 'playing' && !dialog.isOpen) {
      state = dispatchFall(state, { type: 'pause' }).state;
      renderAll();
    }
  });

  buildBoard();
  renderAll();
  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status !== 'playing' || dialog.isOpen) return;
        const res = dispatchFall(state, { type: 'tick', ms: dtMs });
        if (res.state === state) return;
        state = res.state;
        if (res.events.length === 0) {
          renderActive();
          return;
        }
        handleEvents(res.events);
        renderAll();
      },
      render: () => undefined,
      onError: (error) => console.error('[fall] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${BOARD_LABEL[cfg.board]} · ${SPEED_LABEL[cfg.speed]} · 预览 ${cfg.preview} 个`, 1800);
}