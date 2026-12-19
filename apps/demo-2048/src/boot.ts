import { GameLoop, SaveStore, bindVisibilityPause, classifySwipe } from '@games/core';
import { kernel2048, type Direction, type Event2048, type State2048 } from '@games/kernel-2048';
import { createStage } from '@games/render';
import {
  $,
  AudioDirector,
  DARK_THEMES,
  DialogController,
  applyBrandToDocument,
  applyTheme,
  formatNumber,
  hapticCue,
  installMobileShell,
  isThemeName,
  newSeed,
  nextTheme,
  prefersReducedMotion,
  pulseClass,
  resolveThemeColor,
  setText,
  syncSystemChrome,
  watchReducedMotion,
  type BrandConfig,
  type ThemeName,
  platformStorage,
} from '@games/ui';
import { BoardView } from './board-view';
import { paletteFor } from './palettes';

/** Per-game options from the generator (or game.config.json). Rules live in the kernel config. */
export interface Game2048Options {
  /** Board is size × size (3–6). */
  size?: number;
  /** Tile value that counts as "target reached". */
  target?: number;
}

export interface Game2048RuntimeConfig {
  brand: BrandConfig;
  game?: Game2048Options;
}

const MAX_HISTORY = 10;
const SWIPE_MIN = 24;

export function normalizeOptions(options: Game2048Options | undefined): { size: number; target: number } {
  const size = Math.min(6, Math.max(3, Math.round(Number(options?.size) || 4)));
  const target = Math.min(131072, Math.max(256, Math.round(Number(options?.target) || 2048)));
  return { size, target };
}

interface SavedGame {
  state: State2048;
  history: State2048[];
  best: number;
}

interface Prefs {
  theme: ThemeName;
  muted: boolean;
}

function isState2048(value: unknown): value is State2048 {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<State2048>;
  return (
    typeof s.size === 'number' &&
    Array.isArray(s.tiles) &&
    typeof s.score === 'number' &&
    typeof s.moves === 'number' &&
    typeof s.target === 'number' &&
    typeof s.targetReached === 'boolean' &&
    typeof s.nextTileId === 'number' &&
    typeof s.rngState === 'number' &&
    (s.status === 'playing' || s.status === 'over')
  );
}

/**
 * Boots the 2048 template into the DOM shell (the standalone index.html or the
 * generator runtime shell must already be in place). Shared by `main.ts` and
 * `runtime.ts` so the standalone app and the generated single-file game run
 * exactly the same code.
 */
export async function boot2048(config: Game2048RuntimeConfig): Promise<void> {
  installMobileShell();
  const brand = config.brand;
  const options = normalizeOptions(config.game);
  const SAVE_SLOT = `${brand.id}-save`;
  const PREFS_SLOT = `${brand.id}-prefs`;

  const saveStore = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));

  // ---------- preferences ----------
  const savedPrefs = saveStore.load<Partial<Prefs>>(PREFS_SLOT, {});
  const fallbackTheme: ThemeName = isThemeName(brand.defaultTheme) ? brand.defaultTheme : 'cream';
  let theme: ThemeName = isThemeName(savedPrefs.theme) ? savedPrefs.theme : fallbackTheme;
  let muted = savedPrefs.muted === true;

  // ---------- game state ----------
  const raw = saveStore.load<Partial<SavedGame> | null>(SAVE_SLOT, null);
  const hadSave = Boolean(raw && isState2048(raw.state));
  let state: State2048;
  let history: State2048[];
  let best: number;
  if (raw && isState2048(raw.state)) {
    state = raw.state;
    history = Array.isArray(raw.history) ? raw.history.filter(isState2048).slice(-MAX_HISTORY) : [];
    best = typeof raw.best === 'number' && Number.isFinite(raw.best) ? raw.best : 0;
  } else {
    state = kernel2048.createInitialState(newSeed(), options);
    history = [];
    best = 0;
  }

  // ---------- DOM ----------
  const stageEl = $<HTMLDivElement>('#stage');
  const scoreEl = $<HTMLSpanElement>('#score');
  const bestEl = $<HTMLSpanElement>('#best');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const restartBtn = $<HTMLButtonElement>('#btn-restart');
  const themeBtn = $<HTMLButtonElement>('#btn-theme');
  const soundBtn = $<HTMLButtonElement>('#btn-sound');
  const icoSoundOn = $<SVGSVGElement>('#ico-sound-on');
  const icoSoundOff = $<SVGSVGElement>('#ico-sound-off');
  const modal = $<HTMLDivElement>('#modal');
  const modalScoreEl = $<HTMLSpanElement>('#modal-score');
  const modalBestEl = $<HTMLSpanElement>('#modal-best');
  const modalUndoBtn = $<HTMLButtonElement>('#modal-undo');
  const modalRestartBtn = $<HTMLButtonElement>('#modal-restart');
  const toastEl = $<HTMLDivElement>('#toast');
  const hintEl = $<HTMLElement>('.hint');
  if (hintEl) {
    hintEl.textContent = `滑动棋盘移动方块 · 合并出 ${state.target}`;
    const kbd = document.createElement('span');
    kbd.className = 'hint__kbd';
    kbd.textContent = ' · 方向键 / WASD 同样可用';
    hintEl.appendChild(kbd);
  }

  // ---------- platform services ----------
  const sfx = new AudioDirector({ music: 'calm' });
  sfx.setMuted(muted, { silent: true });
  let reducedMotion = prefersReducedMotion();
  const boardView = new BoardView(paletteFor(theme), { reducedMotion });
  let board: BoardView | null = null;
  let bestAtStart = best;
  let recordCelebrated = false;

  let modalOpen = false;
  let buffered: Direction | null = null;
  let toastTimer: number | undefined;
  let pointerStart: { x: number; y: number; id: number } | null = null;

  const dialog = new DialogController(modal, {
    onOpen: () => {
      modalOpen = true;
      buffered = null;
      sfx.duck(true);
    },
    onClose: () => {
      modalOpen = false;
      sfx.duck(false);
    },
  });

  watchReducedMotion((reduced) => {
    reducedMotion = reduced;
    boardView.setReducedMotion(reduced);
    boardView.rebuild(state);
  });

  applyBrandToDocument(brand);
  applyTheme(theme);
  applyThemeColor();

  const stage = await createStage(stageEl, {
    onResize: (width, height) => board?.resize(width, height, state),
  });
  stage.world.addChild(boardView.view);
  board = boardView;
  boardView.resize(stage.width, stage.height, state);
  if (!hadSave && stage.width > 16 && stage.height > 16) {
    boardView.rebuild(state, { intro: true });
  }

  // ---------- HUD ----------
  function updateHud(bump = false, newBest = false): void {
    setText(scoreEl, formatNumber(state.score));
    setText(bestEl, formatNumber(best));
    undoBtn.disabled = history.length === 0;
    if (bump) pulseClass(scoreEl, 'is-bumped');
    if (newBest) pulseClass(bestEl, 'is-bumped');
  }

  function persistGame(): void {
    const payload: SavedGame = { state, history: history.slice(-MAX_HISTORY), best };
    saveStore.save(SAVE_SLOT, payload);
  }

  function savePrefs(): void {
    const prefs: Prefs = { theme, muted };
    saveStore.save(PREFS_SLOT, prefs);
  }

  function applyThemeColor(): void {
    const color = resolveThemeColor(theme, brand.themeColors);
    syncSystemChrome(color, DARK_THEMES.includes(theme));
  }

  function reflectSoundUi(): void {
    icoSoundOn.toggleAttribute('hidden', muted);
    icoSoundOff.toggleAttribute('hidden', !muted);
    const label = muted ? '开启音效' : '关闭音效';
    soundBtn.setAttribute('aria-label', label);
    soundBtn.setAttribute('title', label);
    soundBtn.setAttribute('aria-pressed', String(!muted));
  }

  // ---------- toasts & modal ----------
  function toast(message: string): void {
    toastEl.textContent = message;
    toastEl.classList.add('is-open');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-open'), 2600);
  }

  function openModal(): void {
    setText(modalScoreEl, formatNumber(state.score));
    setText(modalBestEl, formatNumber(best));
    modalUndoBtn.hidden = history.length === 0;
    updateHud();
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  function scheduleGameOver(snapshot: State2048): void {
    window.setTimeout(() => {
      if (state === snapshot && state.status === 'over' && !modalOpen) openModal();
    }, 440);
  }

  // ---------- audio / theme ----------
  function setMuted(next: boolean, playClick = true): void {
    muted = next;
    sfx.setMuted(muted, { silent: true });
    reflectSoundUi();
    savePrefs();
    if (playClick) sfx.play('click');
  }

  function setTheme(next: ThemeName): void {
    theme = next;
    applyTheme(theme);
    applyThemeColor();
    boardView.setPalette(paletteFor(theme), state);
    savePrefs();
    sfx.play('click');
  }

  // ---------- game actions ----------
  function playEvents(events: readonly Event2048[]): void {
    let mergeDelay = 0;
    for (const ev of events) {
      if (ev.type === 'slide') {
        sfx.play('slide');
      } else if (ev.type === 'merge') {
        for (const m of ev.merges) {
          sfx.play('merge', {
            semitone: Math.max(0, Math.round(Math.log2(m.value)) - 2),
            delay: mergeDelay,
          });
          mergeDelay += 0.035;
        }
        hapticCue('hit');
      } else if (ev.type === 'spawn') {
        sfx.play('spawn');
      } else if (ev.type === 'target') {
        sfx.play('win');
        hapticCue('success');
      } else if (ev.type === 'gameover') {
        sfx.play('over');
        if (state.score > bestAtStart && state.score > 0 && !recordCelebrated) {
          recordCelebrated = true;
          sfx.play('record', { delay: 0.24 });
          hapticCue('record');
        }
      }
    }
  }

  function tryMove(dir: Direction): void {
    if (modalOpen || state.status === 'over') return;
    if (boardView.busy) {
      // Input buffering: remember the latest direction and play it when the
      // current animation lands, so fast swipes never feel dropped.
      buffered = dir;
      return;
    }
    buffered = null;

    const result = kernel2048.dispatch(state, { type: 'move', dir });
    if (result.events.some((ev) => ev.type === 'invalid')) {
      sfx.play('bump');
      return;
    }

    history.push(state);
    if (history.length > MAX_HISTORY) history.shift();
    state = result.state;
    boardView.sync(state, result.events);

    const prevBest = best;
    if (state.score > best) best = state.score;
    updateHud(true, best > prevBest);
    if (prevBest > 0 && best > prevBest && !recordCelebrated) {
      recordCelebrated = true;
      sfx.play('record', { delay: 0.1 });
      hapticCue('record');
    }
    playEvents(result.events);
    persistGame();

    if (result.events.some((ev) => ev.type === 'target')) {
      toast(`合成 ${state.target}！继续挑战更高分`);
    }
    if (state.status === 'over') scheduleGameOver(state);
  }

  function restart(): void {
    state = kernel2048.createInitialState(newSeed(), options);
    history = [];
    buffered = null;
    bestAtStart = best;
    recordCelebrated = false;
    boardView.rebuild(state, { intro: true });
    closeModal();
    updateHud();
    persistGame();
    sfx.play('click');
  }

  function undo(): void {
    const prev = history.pop();
    if (!prev) return;
    state = prev;
    buffered = null;
    boardView.rebuild(state);
    closeModal();
    updateHud();
    persistGame();
    sfx.play('undo');
    hapticCue('tap');
  }

  // ---------- input: pointer swipes (early trigger) ----------
  stageEl.addEventListener('pointerdown', (event) => {
    sfx.unlock();
    pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    try {
      stageEl.setPointerCapture(event.pointerId);
    } catch {
      // synthetic pointers cannot be captured — swipe still works through bubbling
    }
  });

  stageEl.addEventListener('pointermove', (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.id) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    if (Math.hypot(dx, dy) < SWIPE_MIN) return;
    const dir = classifySwipe(pointerStart, { x: event.clientX, y: event.clientY }, SWIPE_MIN);
    pointerStart = null;
    if (dir) tryMove(dir);
  });

  stageEl.addEventListener('pointerup', (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.id) return;
    const dir = classifySwipe(pointerStart, { x: event.clientX, y: event.clientY }, 18);
    pointerStart = null;
    if (dir) tryMove(dir);
  });

  stageEl.addEventListener('pointercancel', () => {
    pointerStart = null;
  });

  // ---------- input: keyboard ----------
  const KEY_DIRS: Record<string, Direction> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right',
    W: 'up',
    S: 'down',
    A: 'left',
    D: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const dir = KEY_DIRS[event.key];
    if (!dir) return;
    event.preventDefault();
    sfx.unlock();
    tryMove(dir);
  });

  // ---------- UI bindings ----------
  restartBtn.addEventListener('click', () => {
    sfx.unlock();
    restart();
  });
  undoBtn.addEventListener('click', () => {
    sfx.unlock();
    undo();
  });
  modalRestartBtn.addEventListener('click', () => {
    sfx.unlock();
    restart();
  });
  modalUndoBtn.addEventListener('click', () => {
    sfx.unlock();
    undo();
  });
  soundBtn.addEventListener('click', () => {
    sfx.unlock();
    setMuted(!muted);
  });
  themeBtn.addEventListener('click', () => {
    sfx.unlock();
    setTheme(nextTheme(theme));
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, passive: true });

  // ---------- boot UI ----------
  reflectSoundUi();
  updateHud();
  if (state.status === 'over') openModal();

  // ---------- main loop ----------
  const loop = new GameLoop(
    {
      update(dtMs) {
        boardView.update(dtMs);
        if (!boardView.busy && buffered !== null) {
          const dir = buffered;
          buffered = null;
          tryMove(dir);
        }
      },
      onError(error) {
        console.error(`[${brand.id}] loop error`, error);
      },
    },
    { fixedStepMs: 1000 / 60 },
  );
  loop.start();
  bindVisibilityPause(loop);
}