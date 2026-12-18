import { SaveStore, browserStorage } from '@games/core';
import { $, setText, pulseClass, GameChrome, SynthSfx, newSeed, haptic, type BrandConfig } from '@games/ui';
import {
  kernelGomoku,
  normalizeConfigGomoku,
  type ConfigGomoku,
  type GomokuAi,
  type StateGomoku,
} from '@games/kernel-gomoku';

export type GameGomokuOptions = ConfigGomoku;

export interface BootGomokuConfig {
  brand: BrandConfig;
  game?: GameGomokuOptions;
}

const AI_LABEL: Record<GomokuAi, string> = { easy: '轻松', normal: '标准', hard: '大师' };

export function bootGomoku({ brand, game }: BootGomokuConfig): void {
  const cfg = normalizeConfigGomoku(game);
  const store = new SaveStore(browserStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new SynthSfx();
  const winsSlot = `gomoku:wins:${cfg.size}:${cfg.ai}:${cfg.first}`;
  let wins = store.load<number>(winsSlot, 0);
  if (!Number.isFinite(wins) || wins < 0) wins = 0;

  const boardEl = $('#board');
  const sideEl = $('#side');
  const movesEl = $('#moves');
  const winsEl = $('#wins');
  const statusEl = $('#status');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalWins = $('#modal-wins');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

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

  let state: StateGomoku = kernelGomoku.createInitialState(newSeed(), cfg);
  let cells: HTMLButtonElement[] = [];

  // ---------- rendering ----------

  function buildBoard(s: StateGomoku): void {
    boardEl.style.setProperty('--cols', String(s.size));
    boardEl.dataset.size = String(s.size);
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.size * s.size; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gocell';
      btn.dataset.i = String(i);
      btn.tabIndex = -1;
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function canUndo(s: StateGomoku): boolean {
    return s.history.some((i) => s.cells[i] === s.human);
  }

  function render(): void {
    const winSet = new Set(state.winLine);
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const stone = state.cells[i] as number;
      let cls = 'gocell';
      if (stone === 1) cls += ' is-black';
      else if (stone === 2) cls += ' is-white';
      if (i === state.lastMove) cls += ' is-last';
      if (winSet.has(i)) cls += ' is-win';
      if (el.className !== cls) el.className = cls;
      const inner = stone === 0 ? '' : '<span class="gostone" aria-hidden="true"></span>';
      if (el.dataset.inner !== inner) {
        el.dataset.inner = inner;
        el.innerHTML = inner;
      }
    }
    setText(sideEl, state.human === 1 ? '黑棋' : '白棋');
    setText(movesEl, String(state.moves));
    setText(winsEl, String(wins));
    if (state.status === 'won') setText(statusEl, state.winner === state.human ? '你赢了！' : '电脑赢了');
    else if (state.status === 'draw') setText(statusEl, '平局');
    else setText(statusEl, '轮到你落子');
    statusEl.dataset.state = state.status;
    undoBtn.disabled = !canUndo(state);
  }

  // ---------- modal ----------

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
    closeModal();
    state = kernelGomoku.createInitialState(newSeed(), cfg);
    buildBoard(state);
    render();
    chrome.toast(
      `${state.size}×${state.size} · ${AI_LABEL[cfg.ai]} AI · ${cfg.first === 'human' ? '你执黑先行' : '电脑执黑先行'}`,
      1600,
    );
  }

  function handleEnd(): void {
    if (state.winner === state.human) {
      wins++;
      store.save(winsSlot, wins);
      sfx.success();
      haptic([12, 40, 12]);
    } else if (state.winner === state.aiStone) {
      sfx.fail();
      haptic([30, 40, 30]);
    } else {
      sfx.click();
    }
    render();
    pulseClass(winsEl, 'is-bumped');
    window.setTimeout(() => {
      if (state.status === 'playing') return;
      const humanWon = state.winner === state.human;
      const aiWon = state.winner === state.aiStone;
      setText(modalEyebrow, humanWon ? 'FIVE IN A ROW' : aiWon ? 'AI WINS' : 'DRAW');
      setText(modalTitle, humanWon ? '你赢了！' : aiWon ? '电脑赢了' : '平局');
      setText(
        modalText,
        humanWon
          ? '五子连珠，漂亮。'
          : aiWon
            ? '再想想，下一局换个落点。'
            : '棋盘下满了，势均力敌。',
      );
      setText(modalMoves, String(state.moves));
      setText(modalWins, String(wins));
      openModal();
    }, 420);
  }

  function place(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelGomoku.dispatch(state, { type: 'place', index });
    if (res.events[0]?.type !== 'place') return;
    state = res.state;
    for (const ev of res.events) {
      if (ev.type === 'place') {
        if (ev.player === state.aiStone) sfx.tone(360, 45, { type: 'sine', gain: 0.04 });
        else sfx.tone(520, 40, { type: 'triangle', gain: 0.05 });
      }
    }
    haptic(4);
    render();
    if (state.status !== 'playing') handleEnd();
  }

  function undo(): void {
    if (!canUndo(state)) return;
    sfx.unlock();
    const res = kernelGomoku.dispatch(state, { type: 'undo' });
    if (res.events[0]?.type !== 'undo') return;
    state = res.state;
    closeModal();
    sfx.flip();
    haptic(4);
    render();
  }

  // ---------- input ----------

  boardEl.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.gocell') : null;
    if (!btn) return;
    place(Number(btn.dataset.i));
  });
  undoBtn.addEventListener('click', undo);
  modalRestart.addEventListener('click', () => {
    sfx.click();
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard(state);
  render();
  chrome.toast(
    `${state.size}×${state.size} · ${AI_LABEL[cfg.ai]} AI · ${cfg.first === 'human' ? '你执黑先行' : '电脑执黑先行'}`,
    1600,
  );
}