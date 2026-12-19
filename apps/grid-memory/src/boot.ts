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
import { kernelMemory, normalizeConfigMemory, type ConfigMemory, type StateMemory } from '@games/kernel-memory';

export type MemoryTheme = 'fruit' | 'animal' | 'space';

export interface GameMemoryOptions extends ConfigMemory {
  theme?: MemoryTheme;
}

export interface BootMemoryConfig {
  brand: BrandConfig;
  game?: GameMemoryOptions;
}

const EMOJI_SETS: Record<MemoryTheme, readonly string[]> = {
  fruit: ['🍎', '🍌', '🍇', '🍓', '🍉', '🍊', '🍋', '🍑', '🍒', '🥝', '🍍', '🥥'],
  animal: ['🐶', '🐱', '🐼', '🦊', '🐸', '🐵', '🐯', '🐰', '🦁', '🐨', '🐷', '🐙'],
  space: ['🚀', '🪐', '🌙', '⭐', '☄️', '🛸', '🌍', '👽', '🔭', '🛰️', '🌞', '🌌'],
};

const THEME_LABEL: Record<MemoryTheme, string> = { fruit: '水果', animal: '动物', space: '太空' };
const MISMATCH_MS = 780;

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function normalizeTheme(value: unknown): MemoryTheme {
  return value === 'animal' || value === 'space' ? value : 'fruit';
}

export function bootMemory({ brand, game }: BootMemoryConfig): void {
  const cfg = normalizeConfigMemory(game);
  const theme = normalizeTheme(game?.theme);
  const emojis = EMOJI_SETS[theme];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `memory:best:${cfg.pairs}`;
  let bestMoves = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMoves) || bestMoves < 0) bestMoves = 0;

  const cardsEl = $('#cards');
  const movesEl = $('#moves');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateMemory = kernelMemory.createInitialState(newSeed(), { pairs: cfg.pairs });
  let cardEls: HTMLButtonElement[] = [];
  let roundToken = 0;
  let mismatchTimer: number | undefined;
  let startedAt: number | null = null;
  let elapsedMs = 0;
  let timerId: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  // ---------- timer ----------

  function startTimer(): void {
    if (startedAt !== null || state.status === 'won') return;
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

  // ---------- rendering ----------

  function buildCards(): void {
    cardsEl.innerHTML = '';
    cardEls = [];
    state.cards.forEach((symbol, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mcard';
      btn.dataset.i = String(i);
      btn.setAttribute('aria-label', `第 ${i + 1} 张牌`);

      const inner = document.createElement('span');
      inner.className = 'mcard__inner';

      const cover = document.createElement('span');
      cover.className = 'mcard__face mcard__face--cover';
      const diamond = document.createElement('i');
      diamond.className = 'mcard__diamond';
      cover.appendChild(diamond);

      const front = document.createElement('span');
      front.className = 'mcard__face mcard__face--front';
      front.textContent = emojis[symbol % emojis.length] ?? '❔';

      inner.append(cover, front);
      btn.appendChild(inner);
      btn.addEventListener('click', () => onFlip(i));
      cardsEl.appendChild(btn);
      cardEls.push(btn);
    });
  }

  function render(): void {
    for (let i = 0; i < cardEls.length; i++) {
      const el = cardEls[i] as HTMLButtonElement;
      el.classList.toggle('is-open', state.open.includes(i));
      el.classList.toggle('is-matched', state.matched[i] === true);
      el.setAttribute('aria-disabled', String(state.matched[i] === true));
    }
  }

  function updateStats(bump = false): void {
    setText(movesEl, String(state.moves));
    setText(timeEl, fmtTime(elapsedMs));
    setText(bestEl, bestMoves > 0 ? String(bestMoves) : '—');
    if (bump) pulseClass(movesEl, 'is-bumped');
  }

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- game flow ----------

  function newGame(): void {
    roundToken++;
    if (mismatchTimer !== undefined) window.clearTimeout(mismatchTimer);
    mismatchTimer = undefined;
    stopTimer();
    elapsedMs = 0;
    closeModal();
    state = kernelMemory.createInitialState(newSeed(), { pairs: cfg.pairs });
    buildCards();
    render();
    updateStats();
  }

  function onWin(): void {
    stopTimer();
    let newRecord = false;
    if (bestMoves <= 0 || state.moves < bestMoves) {
      bestMoves = state.moves;
      store.save(bestSlot, bestMoves);
      newRecord = true;
    }
    updateStats(true);
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
      setText(
        modalText,
        `用时 ${fmtTime(elapsedMs)} · 共 ${state.moves} 步${newRecord ? ' · 新纪录！' : ''}`,
      );
      setText(modalMoves, String(state.moves));
      setText(modalBest, bestMoves > 0 ? String(bestMoves) : '—');
      openModal();
    }, 420);
  }

  function onFlip(index: number): void {
    if (state.status !== 'playing' || state.mismatch) return;
    if (state.matched[index] || state.open.includes(index)) return;
    sfx.unlock();
    const res = kernelMemory.dispatch(state, { type: 'flip', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    if (startedAt === null) startTimer();
    state = res.state;
    render();
    updateStats(res.events.some((e) => e.type === 'match' || e.type === 'mismatch'));
    sfx.play('flip');
    hapticCue('tap');

    const matchEv = res.events.find((e) => e.type === 'match');
    if (matchEv && matchEv.type === 'match') {
      sfx.play('match');
      hapticCue('hit');
      for (const idx of matchEv.indices) pulseClass(cardEls[idx] as HTMLButtonElement, 'is-pop');
    }

    if (res.events.some((e) => e.type === 'mismatch')) {
      sfx.play('mismatch');
      const token = roundToken;
      mismatchTimer = window.setTimeout(() => {
        mismatchTimer = undefined;
        if (token !== roundToken || state.status !== 'playing') return;
        const hideRes = kernelMemory.dispatch(state, { type: 'hide' });
        if (hideRes.events.some((e) => e.type === 'invalid')) return;
        state = hideRes.state;
        render();
        sfx.play('click');
      }, MISMATCH_MS);
    }

    if (res.events.some((e) => e.type === 'win')) onWin();
  }

  // ---------- bindings ----------

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildCards();
  render();
  updateStats();
  chrome.toast(`${THEME_LABEL[theme]}主题 · ${cfg.pairs * 2} 张牌（${cfg.pairs} 对）`, 1700);
}