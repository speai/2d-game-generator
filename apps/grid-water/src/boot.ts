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
  kernelWater,
  normalizeConfigWater,
  solveWater,
  type ConfigWater,
  type StateWater,
} from '@games/kernel-water';

export type GameWaterOptions = ConfigWater;

export interface BootWaterConfig {
  brand: BrandConfig;
  game?: GameWaterOptions;
}

/** 7 liquid colors — fixed palette so every brand/theme keeps liquids distinguishable. */
const PALETTE: readonly string[] = [
  '#ef4444',
  '#3b82f6',
  '#22c55e',
  '#f59e0b',
  '#a855f7',
  '#06b6d4',
  '#ec4899',
];

const MAX_UNDO = 20;
const HINT_MS = 1600;

export function bootWater({ brand, game }: BootWaterConfig): void {
  const cfg = normalizeConfigWater(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });

  let bestLevel = store.load<number>('water:bestLevel', 1);
  if (!Number.isFinite(bestLevel) || bestLevel < 1) bestLevel = 1;

  const tubesEl = $('#tubes');
  const levelEl = $('#level');
  const movesEl = $('#moves');
  const bestEl = $('#best');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalBest = $('#modal-best');
  const modalNext = $('#modal-next');
  const modalReplay = $('#modal-replay');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateWater = kernelWater.createInitialState(newSeed(), cfg);
  let level = 1;
  let selected: number | null = null;
  let undoStack: StateWater[] = [];
  let hint: { from: number; to: number } | null = null;
  let hintTimer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => startGame(1),
    },
  });

  // ---------- rendering ----------

  function renderTubes(receiving?: number): void {
    const total = state.tubes.length;
    const cols = total <= 6 ? total : 4;
    tubesEl.style.setProperty('--cols', String(cols));
    tubesEl.innerHTML = '';

    state.tubes.forEach((tube, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tube';
      btn.dataset.i = String(i);
      if (selected === i) btn.classList.add('is-selected');
      if (hint?.from === i) btn.classList.add('is-hint-from');
      if (hint?.to === i) btn.classList.add('is-hint-to');
      if (receiving === i) btn.classList.add('is-receiving');
      btn.setAttribute('aria-label', `第 ${i + 1} 管，${tube.length} 段液体`);

      tube.forEach((color, j) => {
        const seg = document.createElement('i');
        seg.className = 'liquid';
        seg.style.setProperty('--c', PALETTE[color % PALETTE.length] ?? '#94a3b8');
        if (j === tube.length - 1) seg.classList.add('is-top');
        btn.appendChild(seg);
      });
      btn.addEventListener('click', () => onTubeClick(i));
      tubesEl.appendChild(btn);
    });
  }

  function updateStats(bump = false): void {
    setText(levelEl, String(level));
    setText(movesEl, String(state.moves));
    setText(bestEl, String(Math.max(bestLevel, level)));
    if (bump) {
      pulseClass(movesEl, 'is-bumped');
      pulseClass(bestEl, 'is-bumped');
    }
    undoBtn.disabled = undoStack.length === 0;
    hintBtn.disabled = state.status === 'won';
  }

  function clearHint(): void {
    if (hintTimer !== undefined) window.clearTimeout(hintTimer);
    hintTimer = undefined;
    hint = null;
  }

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- game flow ----------

  function startGame(newLevel: number): void {
    closeModal();
    clearHint();
    level = newLevel;
    selected = null;
    undoStack = [];
    state = kernelWater.createInitialState(newSeed(), cfg);
    renderTubes();
    updateStats();
  }

  function onWon(): void {
    let newRecord = false;
    if (level > bestLevel) {
      bestLevel = level;
      store.save('water:bestLevel', bestLevel);
      newRecord = true;
    }
    updateStats();
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      hapticCue('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      setText(modalText, `第 ${level} 关完成，用了 ${state.moves} 步。`);
      setText(modalMoves, String(state.moves));
      setText(modalBest, String(bestLevel));
      openModal();
    }, 300);
  }

  function onTubeClick(i: number): void {
    if (state.status === 'won') return;
    if (hint) clearHint();
    const tube = state.tubes[i] as readonly number[];

    if (selected === null) {
      if (tube.length === 0) {
        shake(i);
        sfx.play('click');
        renderTubes();
        return;
      }
      selected = i;
      sfx.play('select');
      renderTubes();
      return;
    }

    if (selected === i) {
      selected = null;
      sfx.play('click');
      renderTubes();
      return;
    }

    const from = selected;
    const res = kernelWater.dispatch(state, { type: 'pour', from, to: i });
    if (res.events.some((e) => e.type === 'invalid')) {
      // Invalid pour: switch the selection to the new tube when it has liquid, otherwise nudge it.
      if (tube.length > 0) {
        selected = i;
        sfx.play('select');
        renderTubes();
      } else {
        shake(i);
        sfx.play('click');
        renderTubes();
      }
      return;
    }

    undoStack.push(state);
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    state = res.state;
    selected = null;

    const pourEv = res.events.find((e) => e.type === 'pour');
    const count = pourEv && pourEv.type === 'pour' ? pourEv.count : 1;
    sfx.play('pour', { semitone: Math.max(0, count - 1) });
    hapticCue('tap');
    renderTubes(i);
    updateStats(true);

    if (res.events.some((e) => e.type === 'won')) onWon();
  }

  function shake(i: number): void {
    const el = tubesEl.querySelector<HTMLElement>(`.tube[data-i="${i}"]`);
    if (el) pulseClass(el, 'is-shake');
  }

  function undo(): void {
    if (undoStack.length === 0) return;
    clearHint();
    state = undoStack.pop() as StateWater;
    selected = null;
    renderTubes();
    updateStats();
    sfx.play('undo');
  }

  function showHint(): void {
    if (state.status === 'won') return;
    clearHint();
    const solution = solveWater(state.tubes, state.capacity);
    if (!solution || solution.length === 0) {
      chrome.toast('这一步走不通了，撤销一步试试', 1800);
      sfx.play('click');
      return;
    }
    const move = solution[0];
    if (!move) return;
    selected = null;
    hint = { from: move.from, to: move.to };
    sfx.play('select');
    renderTubes();
    const token = hint;
    hintTimer = window.setTimeout(() => {
      if (hint === token) {
        hint = null;
        hintTimer = undefined;
        renderTubes();
      }
    }, HINT_MS);
  }

  // ---------- bindings ----------

  undoBtn.addEventListener('click', undo);
  hintBtn.addEventListener('click', showHint);
  modalNext.addEventListener('click', () => {
    sfx.play('click');
    startGame(level + 1);
  });
  modalReplay.addEventListener('click', () => {
    sfx.play('click');
    startGame(level);
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  renderTubes();
  updateStats();
}