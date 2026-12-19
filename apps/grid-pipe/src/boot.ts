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
  PIPE_E,
  PIPE_N,
  PIPE_S,
  PIPE_W,
  flowCells,
  kernelPipe,
  normalizeConfigPipe,
  type PipeSize,
  type StatePipe,
} from '@games/kernel-pipe';

export interface GamePipeOptions {
  size?: number;
  limitSec?: number;
}

export interface BootPipeConfig {
  brand: BrandConfig;
  game?: GamePipeOptions;
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function pipeSvg(mask: number): string {
  const d: string[] = [];
  if (mask & PIPE_N) d.push('M20 20V0');
  if (mask & PIPE_E) d.push('M20 20H40');
  if (mask & PIPE_S) d.push('M20 20V40');
  if (mask & PIPE_W) d.push('M20 20H0');
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${d.join('')}" /><circle cx="20" cy="20" r="6.5" /></svg>`;
}

export function bootPipe({ brand, game }: BootPipeConfig): void {
  const size: PipeSize = normalizeConfigPipe({ size: game?.size });
  const limitSec = game?.limitSec === 60 || game?.limitSec === 120 ? game.limitSec : 0;
  const limitMs = limitSec * 1000;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `pipe:best:${size}:${limitSec}`;
  let bestMoves = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMoves) || bestMoves < 0) bestMoves = 0;

  const boardEl = $('#board');
  const movesEl = $('#moves');
  const timeEl = $('#time');
  const timeLabelEl = $('#time-label');
  const bestEl = $('#best');
  const progressBtn = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalTimeLabel = $('#modal-time-label');
  const modalTime = $('#modal-time');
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

  let state: StatePipe = kernelPipe.createInitialState(newSeed(), { size });
  let cells: HTMLButtonElement[] = [];
  let startedAt: number | null = null;
  let elapsedMs = 0;
  let timerId: number | undefined;
  let timedOut = false;

  // ---------- timer ----------

  function timeText(): string {
    if (limitMs > 0) return fmtTime(Math.max(0, limitMs - elapsedMs));
    return fmtTime(elapsedMs);
  }

  function startTimer(): void {
    if (startedAt !== null || timerId !== undefined) return;
    startedAt = performance.now() - elapsedMs;
    timerId = window.setInterval(tickTimer, 200);
  }

  function tickTimer(): void {
    if (startedAt === null) return;
    elapsedMs = performance.now() - startedAt;
    if (limitMs > 0 && elapsedMs >= limitMs) {
      elapsedMs = limitMs;
      timeUp();
      return;
    }
    setText(timeEl, timeText());
  }

  function stopTimer(): void {
    if (timerId !== undefined) window.clearInterval(timerId);
    timerId = undefined;
    if (startedAt !== null) {
      elapsedMs = performance.now() - startedAt;
      startedAt = null;
    }
    setText(timeEl, timeText());
  }

  // ---------- rendering ----------

  function buildBoard(s: StatePipe): void {
    boardEl.style.setProperty('--cols', String(s.size));
    boardEl.dataset.size = String(s.size);
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.tiles.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pipecell';
      btn.dataset.i = String(i);
      if (i === s.start) btn.classList.add('is-source');
      if (i === s.goal) btn.classList.add('is-goal');
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const flow = new Set(flowCells(state.tiles, state.size, state.start));
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const mask = state.tiles[i] as number;
      const key = `${mask}|${flow.has(i) ? 1 : 0}`;
      if (el.dataset.key === key) continue;
      el.dataset.key = key;
      el.classList.toggle('is-flow', flow.has(i));
      el.innerHTML = pipeSvg(mask);
    }
    setText(progressBtn, `已接通 ${flow.size} / ${state.tiles.length} 格`);
  }

  function updateStats(bump = false): void {
    setText(movesEl, String(state.moves));
    setText(timeEl, timeText());
    setText(bestEl, bestMoves > 0 ? String(bestMoves) : '—');
    if (bump) pulseClass(movesEl, 'is-bumped');
  }

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- flow ----------

  function newGame(): void {
    stopTimer();
    closeModal();
    elapsedMs = 0;
    timedOut = false;
    state = kernelPipe.createInitialState(newSeed(), { size });
    buildBoard(state);
    render();
    setText(timeLabelEl, limitMs > 0 ? '剩余' : '用时');
    updateStats();
    startTimer();
    chrome.toast(`${size}×${size} · ${limitMs > 0 ? `限时 ${limitSec} 秒` : '不限时'}`, 1400);
  }

  function handleWin(): void {
    stopTimer();
    let newRecord = false;
    if (bestMoves <= 0 || state.moves < bestMoves) {
      bestMoves = state.moves;
      store.save(bestSlot, bestMoves);
      newRecord = true;
    }
    updateStats(true);
    sfx.play('success');
    if (newRecord) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      setText(modalEyebrow, 'WATER FLOW');
      setText(modalTitle, '接通了！');
      setText(modalText, `${size}×${size} · ${state.moves} 步${newRecord ? ' · 新纪录！' : ''}`);
      setText(modalMoves, String(state.moves));
      setText(modalTimeLabel, '用时');
      setText(modalTime, fmtTime(elapsedMs));
      openModal();
    }, 300);
  }

  function timeUp(): void {
    if (timedOut) return;
    timedOut = true;
    stopTimer();
    sfx.play('fail');
    hapticCue('fail');
    pulseClass(boardEl, 'is-shake');
    setText(modalEyebrow, 'TIME UP');
    setText(modalTitle, '时间到');
    setText(modalText, `限时 ${limitSec} 秒用完，已接通 ${flowCells(state.tiles, state.size, state.start).length} 格。`);
    setText(modalMoves, String(state.moves));
    setText(modalTimeLabel, '剩余');
    setText(modalTime, '0:00');
    openModal();
  }

  function rotate(index: number, dir: 1 | -1 = 1): void {
    if (state.status !== 'playing' || timedOut) return;
    sfx.unlock();
    const res = kernelPipe.dispatch(state, { type: 'rotate', index, dir });
    if (res.events[0]?.type !== 'rotate') return;
    state = res.state;
    sfx.play('flip');
    hapticCue('tap');
    render();
    updateStats(true);
    if (res.events.some((e) => e.type === 'win')) handleWin();
  }

  // ---------- input ----------

  boardEl.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.pipecell') : null;
    if (!btn) return;
    rotate(Number(btn.dataset.i), e.shiftKey ? -1 : 1);
  });
  boardEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.pipecell') : null;
    if (btn) rotate(Number(btn.dataset.i), -1);
  });
  progressBtn.addEventListener('click', () => {
    sfx.play('click');
    chrome.toast('水从左上角「源」出发，要通到右下角「终」', 1800);
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard(state);
  render();
  setText(timeLabelEl, limitMs > 0 ? '剩余' : '用时');
  updateStats();
  startTimer();
  chrome.toast(`${size}×${size} · ${limitMs > 0 ? `限时 ${limitSec} 秒` : '不限时'}`, 1400);
}