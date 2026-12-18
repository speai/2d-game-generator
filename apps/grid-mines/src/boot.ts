import { SaveStore, browserStorage } from '@games/core';
import { $, setText, pulseClass, GameChrome, SynthSfx, newSeed, haptic, type BrandConfig } from '@games/ui';
import {
  CELL_FLAG,
  CELL_MINE,
  CELL_REVEALED,
  kernelMines,
  normalizeConfigMines,
  type ConfigMines,
  type MinesDifficulty,
  type StateMines,
} from '@games/kernel-mines';

export type GameMinesOptions = ConfigMines;

export interface BootMinesConfig {
  brand: BrandConfig;
  game?: GameMinesOptions;
}

const DIFF_LABEL: Record<MinesDifficulty, string> = { easy: '初级', normal: '中级', hard: '高级' };
const LONG_PRESS_MS = 380;

const FLAG_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4"/><path d="M7 5h10l-2.4 3.6L17 12H7z" fill="currentColor" stroke="none"/><path d="M4 21h9"/></svg>`;
const MINE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/><path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21M5.6 5.6l2.5 2.5M15.9 15.9l2.5 2.5M18.4 5.6l-2.5 2.5M8.1 15.9l-2.5 2.5"/></svg>`;

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootMines({ brand, game }: BootMinesConfig): void {
  const difficulty = normalizeConfigMines(game);
  const store = new SaveStore(browserStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new SynthSfx();
  const bestSlot = `mines:best:${difficulty}`;
  let bestTime = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestTime) || bestTime < 0) bestTime = 0;

  const boardEl = $('#board');
  const leftEl = $('#left');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const flagBtn = $<HTMLButtonElement>('#btn-flag');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');

  let state: StateMines = kernelMines.createInitialState(newSeed(), { difficulty });
  let flagMode = false;
  let cells: HTMLButtonElement[] = [];
  let startedAt: number | null = null;
  let elapsedMs = 0;
  let timerId: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    bridge: {
      onRestart: () => newGame(),
      onMute: (muted) => {
        sfx.muted = muted;
      },
    },
  });
  sfx.muted = chrome.muted;

  // ---------- timer ----------

  function startTimer(): void {
    if (startedAt !== null || state.status !== 'playing') return;
    startedAt = performance.now() - elapsedMs;
    timerId = window.setInterval(tickTimer, 250);
  }

  function tickTimer(): void {
    if (startedAt === null) return;
    elapsedMs = performance.now() - startedAt;
    setText(timeEl, fmtTime(elapsedMs));
  }

  function stopTimer(): void {
    if (timerId !== undefined) window.clearInterval(timerId);
    timerId = undefined;
    if (startedAt !== null) {
      elapsedMs = performance.now() - startedAt;
      startedAt = null;
    }
    setText(timeEl, fmtTime(elapsedMs));
  }

  // ---------- board ----------

  function buildBoard(rows: number, cols: number): void {
    boardEl.style.setProperty('--cols', String(cols));
    boardEl.dataset.difficulty = difficulty;
    boardEl.innerHTML = '';
    cells = [];
    const total = rows * cols;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mcell';
      btn.dataset.i = String(i);
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const lost = state.status === 'lost';
    const won = state.status === 'won';
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const c = state.cells[i] as number;
      const mine = (c & CELL_MINE) !== 0;
      const revealed = (c & CELL_REVEALED) !== 0;
      const flagged = (c & CELL_FLAG) !== 0;
      let cls = 'mcell';
      let html = '';
      let n = '';
      if (revealed) {
        cls += ' is-revealed';
        if (mine) {
          cls += ' is-mine';
          if (i === state.exploded) cls += ' is-exploded';
          html = MINE_SVG;
        } else if ((state.counts[i] as number) > 0) {
          n = String(state.counts[i]);
          cls += ` is-n${n}`;
          html = n;
        }
      } else if (flagged) {
        cls += ' is-flag';
        if (lost && !mine) cls += ' is-wrong';
        html = FLAG_SVG;
      } else if (lost && mine) {
        cls += ' is-mine';
        html = MINE_SVG;
      } else if (won && mine) {
        cls += ' is-flag';
        html = FLAG_SVG;
      }
      if (el.className !== cls) el.className = cls;
      if (n) {
        if (el.dataset.n !== n) el.dataset.n = n;
      } else if (el.dataset.n !== undefined) {
        delete el.dataset.n;
      }
      if (el.innerHTML !== html) el.innerHTML = html;
    }
    flagBtn.classList.toggle('is-active', flagMode);
    flagBtn.setAttribute('aria-pressed', String(flagMode));
    setText(flagBtn, flagMode ? '标旗 开' : '标旗 关');
    flagBtn.disabled = state.status !== 'playing';
  }

  function updateStats(bump = false): void {
    setText(leftEl, String(state.mines - state.flags));
    setText(timeEl, fmtTime(elapsedMs));
    setText(bestEl, bestTime > 0 ? fmtTime(bestTime) : '—');
    if (bump) pulseClass(leftEl, 'is-bumped');
  }

  function openModal(): void {
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal(): void {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  // ---------- game flow ----------

  function newGame(): void {
    stopTimer();
    elapsedMs = 0;
    closeModal();
    flagMode = false;
    state = kernelMines.createInitialState(newSeed(), { difficulty });
    buildBoard(state.rows, state.cols);
    render();
    updateStats();
  }

  function finishWin(): void {
    stopTimer();
    let newRecord = false;
    if (elapsedMs > 0 && (bestTime <= 0 || elapsedMs < bestTime)) {
      bestTime = elapsedMs;
      store.save(bestSlot, bestTime);
      newRecord = true;
    }
    updateStats(true);
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.success();
      haptic([12, 40, 12]);
      setText(modalEyebrow, 'FIELD CLEAR');
      setText(modalTitle, '扫雷成功！');
      setText(
        modalText,
        `难度：${DIFF_LABEL[difficulty]} · 用时 ${fmtTime(elapsedMs)}${newRecord ? ' · 新纪录！' : ''}`,
      );
      setText(modalTime, fmtTime(elapsedMs));
      setText(modalBest, bestTime > 0 ? fmtTime(bestTime) : '—');
      openModal();
    }, 380);
  }

  function finishLose(): void {
    stopTimer();
    sfx.fail();
    haptic([30, 40, 30]);
    pulseClass(boardEl, 'is-shake');
    window.setTimeout(() => {
      if (state.status !== 'lost') return;
      setText(modalEyebrow, 'BOOM');
      setText(modalTitle, '踩到雷了');
      setText(modalText, `难度：${DIFF_LABEL[difficulty]} · 再试一次，这次记住它的位置。`);
      setText(modalTime, fmtTime(elapsedMs));
      setText(modalBest, bestTime > 0 ? fmtTime(bestTime) : '—');
      openModal();
    }, 650);
  }

  function toggleFlag(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelMines.dispatch(state, { type: 'flag', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    const ev = res.events[0];
    if (ev && ev.type === 'flag') sfx.tone(ev.flagged ? 620 : 420, 45, { type: 'square', gain: 0.03 });
    haptic(5);
    render();
    updateStats(true);
  }

  function revealCell(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const firstReveal = !state.minesPlaced;
    const res = kernelMines.dispatch(state, { type: 'reveal', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    if (firstReveal) startTimer();
    state = res.state;

    const revealedEv = res.events.find((e) => e.type === 'reveal');
    const opened = revealedEv && revealedEv.type === 'reveal' ? revealedEv.indices.length : 1;
    if (res.events.some((e) => e.type === 'explode')) {
      render();
      updateStats();
      finishLose();
      return;
    }
    if (opened > 1) {
      sfx.tone(480, 60, { type: 'sine', gain: 0.04, slideTo: 640 });
    } else {
      sfx.tone(520, 38, { type: 'sine', gain: 0.035 });
    }
    haptic(opened > 1 ? 6 : 3);
    render();
    updateStats();

    if (res.events.some((e) => e.type === 'win')) finishWin();
  }

  // ---------- input ----------

  let pressTimer: number | undefined;
  let pressCell: number | null = null;
  let suppressClick = false;

  boardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('.mcell');
    if (!target) return;
    const idx = Number(target.dataset.i);
    pressCell = idx;
    if (pressTimer !== undefined) window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      pressTimer = undefined;
      if (pressCell === idx) {
        suppressClick = true;
        toggleFlag(idx);
      }
    }, LONG_PRESS_MS);
  });

  const endPress = (): void => {
    if (pressTimer !== undefined) {
      window.clearTimeout(pressTimer);
      pressTimer = undefined;
    }
    pressCell = null;
  };
  boardEl.addEventListener('pointerup', endPress);
  boardEl.addEventListener('pointercancel', endPress);
  boardEl.addEventListener('pointerleave', endPress);

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('.mcell');
    if (!target) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const idx = Number(target.dataset.i);
    if (flagMode) toggleFlag(idx);
    else revealCell(idx);
  });

  boardEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const target = (e.target as HTMLElement).closest<HTMLElement>('.mcell');
    if (!target) return;
    if (suppressClick) {
      suppressClick = false;
      return; // already toggled by the long-press timer
    }
    toggleFlag(Number(target.dataset.i));
  });

  flagBtn.addEventListener('click', () => {
    if (state.status !== 'playing') return;
    flagMode = !flagMode;
    sfx.click();
    render();
  });
  modalRestart.addEventListener('click', () => {
    sfx.click();
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard(state.rows, state.cols);
  render();
  updateStats();
  chrome.toast(`难度：${DIFF_LABEL[difficulty]} · ${state.rows}×${state.cols} · ${state.mines} 雷`, 1700);
}