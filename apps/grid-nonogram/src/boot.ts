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
  createInitialState,
  dispatch,
  nextPatternSeed,
  normalizeConfigNonogram,
  type ConfigNonogram,
  type StateNonogram,
} from '@games/kernel-nonogram';

export type GameNonogramOptions = ConfigNonogram;

export interface BootNonogramConfig {
  brand: BrandConfig;
  game?: GameNonogramOptions;
}

export function bootNonogram({ brand, game }: BootNonogramConfig): void {
  const cfg = normalizeConfigNonogram(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `nonogram:best:${cfg.size}:${cfg.pack}`;
  let bestMoves = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMoves) || bestMoves < 0) bestMoves = 0;

  const boardEl = $('#board');
  const patternEl = $('#pattern');
  const movesEl = $('#moves');
  const bestEl = $('#best');
  const markBtn = $<HTMLButtonElement>('#btn-mark');
  const clearBtn = $<HTMLButtonElement>('#btn-clear');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateNonogram = createInitialState(newSeed(), cfg);
  let markMode = false;
  let cells: HTMLButtonElement[] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame(false) },
  });

  function clueSpan(text: string, cls: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = text;
    return span;
  }

  function buildBoard(): void {
    const n = state.size;
    boardEl.style.setProperty('--n', String(n));
    boardEl.dataset.size = String(n);
    boardEl.setAttribute('aria-label', `数织棋盘 ${n}×${n}`);
    boardEl.innerHTML = '';
    cells = [];

    const frag = document.createDocumentFragment();
    const corner = document.createElement('div');
    corner.className = 'nclue nclue--corner';
    frag.appendChild(corner);

    for (let c = 0; c < n; c++) {
      const clue = document.createElement('div');
      clue.className = 'nclue nclue--col';
      for (const num of state.colClues[c] ?? [0]) clue.appendChild(clueSpan(String(num), 'nclue__num'));
      frag.appendChild(clue);
    }

    for (let r = 0; r < n; r++) {
      const clue = document.createElement('div');
      clue.className = 'nclue nclue--row';
      for (const num of state.rowClues[r] ?? [0]) clue.appendChild(clueSpan(String(num), 'nclue__num'));
      frag.appendChild(clue);

      for (let c = 0; c < n; c++) {
        const idx = r * n + c;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ncell';
        btn.dataset.i = String(idx);
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列`);
        frag.appendChild(btn);
        cells.push(btn);
      }
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const v = state.cells[i];
      let cls = 'ncell';
      let html = '';
      let pressed: string | null = null;
      if (v === 1) {
        cls += ' is-filled';
        pressed = 'true';
      } else if (v === 2) {
        cls += ' is-crossed';
        html = '×';
        pressed = 'mixed';
      }
      if (el.className !== cls) el.className = cls;
      if (el.innerHTML !== html) el.innerHTML = html;
      if (pressed !== null) el.setAttribute('aria-pressed', pressed);
      else el.removeAttribute('aria-pressed');
      el.disabled = state.status !== 'playing';
    }
    markBtn.classList.toggle('is-active', markMode);
    markBtn.setAttribute('aria-pressed', String(markMode));
    setText(markBtn, markMode ? '划叉 开' : '划叉 关');
    setText(movesEl, String(state.moves));
    setText(bestEl, bestMoves > 0 ? String(bestMoves) : '—');
    clearBtn.disabled = state.status !== 'playing' || state.moves === 0;
  }

  function newGame(autoNext: boolean, seedOverride?: number): void {
    dialog.close();
    markMode = false;
    const seed = seedOverride ?? (autoNext ? nextPatternSeed(state) : newSeed());
    state = createInitialState(seed, cfg);
    setText(patternEl, state.patternName);
    buildBoard();
    render();
    chrome.toast(`${state.size}×${state.size} · ${state.patternName}`, 1600);
  }

  function finishWin(): void {
    let newRecord = false;
    if (state.moves > 0 && (bestMoves <= 0 || state.moves < bestMoves)) {
      bestMoves = state.moves;
      store.save(bestSlot, bestMoves);
      newRecord = true;
    }
    render();
    pulseClass(movesEl, 'is-bumped');
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
      setText(modalEyebrow, 'PICTURE COMPLETE');
      setText(modalTitle, `完成「${state.patternName}」！`);
      setText(modalText, `共用 ${state.moves} 步${newRecord ? ' · 刷新最少步数！' : ''}`);
      setText(modalMoves, String(state.moves));
      setText(modalBest, bestMoves > 0 ? String(bestMoves) : '—');
      dialog.open();
    }, 420);
  }

  function act(index: number, mark: boolean): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatch(state, { type: mark ? 'mark' : 'fill', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    const changed = res.events.find((e) => e.type === 'change');
    state = res.state;
    if (changed && changed.type === 'change') {
      sfx.play(changed.value === 1 ? 'open' : changed.value === 2 ? 'flag' : 'click');
      hapticCue(changed.value === 1 ? 'tap' : 'select');
    }
    render();
    if (res.events.some((e) => e.type === 'win')) finishWin();
  }

  // ---------- input ----------

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('.ncell');
    if (!target || (target as HTMLButtonElement).disabled) return;
    const idx = Number(target.dataset.i);
    if (markMode) act(idx, true);
    else act(idx, false);
  });

  boardEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const target = (e.target as HTMLElement).closest<HTMLElement>('.ncell');
    if (!target || (target as HTMLButtonElement).disabled) return;
    act(Number(target.dataset.i), true);
  });

  markBtn.addEventListener('click', () => {
    if (state.status !== 'playing') return;
    markMode = !markMode;
    sfx.play('click');
    render();
  });

  clearBtn.addEventListener('click', () => {
    if (state.status !== 'playing') return;
    sfx.play('click');
    state = createInitialState(state.patternIndex, cfg);
    setText(patternEl, state.patternName);
    buildBoard();
    render();
  });

  nextBtn.addEventListener('click', () => {
    sfx.play('click');
    newGame(true);
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame(true);
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  newGame(false);
}