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
  normalizeConfigSlide,
  type ConfigSlide,
  type SlideBlock,
  type StateSlide,
} from '@games/kernel-slide';

export type GameSlideOptions = ConfigSlide;

export interface BootSlideConfig {
  brand: BrandConfig;
  game?: GameSlideOptions;
}

export function bootSlide({ brand, game }: BootSlideConfig): void {
  const cfg = normalizeConfigSlide(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `slide:best:${cfg.size}:${cfg.limit}`;
  let bestMoves = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMoves) || bestMoves < 0) bestMoves = 0;

  const boardEl = $('#board');
  const exitEl = $('#exit');
  const movesEl = $('#moves');
  const limitEl = $('#limit');
  const parEl = $('#par');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const moveUp = $<HTMLButtonElement>('#move-up');
  const moveDown = $<HTMLButtonElement>('#move-down');
  const moveLeft = $<HTMLButtonElement>('#move-left');
  const moveRight = $<HTMLButtonElement>('#move-right');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalLimit = $('#modal-limit');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateSlide = createInitialState(newSeed(), cfg);
  let selectedId: string | null = 'M';
  const blockEls = new Map<string, HTMLButtonElement>();

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function styleBlock(el: HTMLElement, b: SlideBlock): void {
    el.style.left = `${(b.x / state.w) * 100}%`;
    el.style.top = `${(b.y / state.h) * 100}%`;
    el.style.width = `${(b.w / state.w) * 100}%`;
    el.style.height = `${(b.h / state.h) * 100}%`;
  }

  function blockLabel(b: SlideBlock): string {
    if (b.id === 'M') return '主';
    if (b.w === 2) return '横';
    if (b.h === 2) return '竖';
    return '';
  }

  function buildBoard(): void {
    boardEl.style.setProperty('--w', String(state.w));
    boardEl.style.setProperty('--h', String(state.h));
    boardEl.dataset.size = String(state.size);
    boardEl.dataset.status = state.status;
    exitEl.style.left = `${(state.exitCol / state.w) * 100}%`;
    exitEl.style.width = `${(2 / state.w) * 100}%`;
    for (const el of blockEls.values()) el.remove();
    blockEls.clear();

    const frag = document.createDocumentFragment();
    for (const b of state.blocks) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sblock sblock--${b.id === 'M' ? 'main' : b.w === 2 ? 'h' : b.h === 2 ? 'v' : 's'}`;
      btn.dataset.id = b.id;
      btn.setAttribute('aria-label', b.id === 'M' ? '主块 2×2' : b.w === 2 ? '横向方块 2×1' : b.h === 2 ? '竖向方块 1×2' : '单格方块');
      const face = document.createElement('span');
      face.className = 'sblock__face';
      face.textContent = blockLabel(b);
      btn.appendChild(face);
      styleBlock(btn, b);
      frag.appendChild(btn);
      blockEls.set(b.id, btn);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    boardEl.dataset.status = state.status;
    for (const b of state.blocks) {
      const el = blockEls.get(b.id);
      if (!el) continue;
      styleBlock(el, b);
      el.classList.toggle('is-selected', selectedId === b.id);
      el.setAttribute('aria-pressed', String(selectedId === b.id));
      el.disabled = state.status !== 'playing';
    }
    setText(movesEl, `${state.moves}${bestMoves > 0 ? ` · 最佳 ${bestMoves}` : ''}`);
    setText(limitEl, String(state.maxMoves));
    setText(parEl, String(state.par));
    undoBtn.disabled = state.history.length === 0;
    resetBtn.disabled = state.moves === 0;
    const playing = state.status === 'playing';
    for (const btn of [moveUp, moveDown, moveLeft, moveRight]) btn.disabled = !playing || selectedId === null;
  }

  function newGame(): void {
    dialog.close();
    state = createInitialState(newSeed(), cfg);
    selectedId = 'M';
    buildBoard();
    render();
    chrome.toast(`${state.size === 3 ? '入门' : state.size === 4 ? '经典' : '大师'}盘面 · 步数上限 ${state.maxMoves}`, 1700);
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
      setText(modalEyebrow, 'EXIT OPEN');
      setText(modalTitle, '主块出关！');
      setText(modalText, `用了 ${state.moves} 步（上限 ${state.maxMoves}）${newRecord ? ' · 新纪录！' : ''}`);
      setText(modalMoves, String(state.moves));
      setText(modalLimit, String(state.maxMoves));
      dialog.open();
    }, 360);
  }

  function finishLost(): void {
    sfx.play('fail');
    hapticCue('fail');
    pulseClass(boardEl, 'is-shake');
    window.setTimeout(() => {
      if (state.status !== 'lost') return;
      setText(modalEyebrow, 'OUT OF MOVES');
      setText(modalTitle, '步数用完了');
      setText(modalText, `上限 ${state.maxMoves} 步。可以撤销几步换个思路，或重新开局。`);
      setText(modalMoves, String(state.moves));
      setText(modalLimit, String(state.maxMoves));
      dialog.open();
    }, 480);
  }

  function tryMove(id: string, dx: number, dy: number): boolean {
    if (state.status !== 'playing') return false;
    sfx.unlock();
    selectedId = id;
    const res = dispatch(state, { type: 'move', id, dx, dy });
    if (res.events.some((e) => e.type === 'invalid')) {
      render();
      return false;
    }
    state = res.state;
    sfx.play('step');
    hapticCue('step');
    render();
    if (res.events.some((e) => e.type === 'win')) finishWin();
    else if (res.events.some((e) => e.type === 'lost')) finishLost();
    return true;
  }

  function moveSelected(dx: number, dy: number): void {
    if (!selectedId) return;
    tryMove(selectedId, dx, dy);
  }

  function undo(): void {
    if (state.history.length === 0) return;
    sfx.unlock();
    const prevMain = state.blocks.find((b) => b.id === 'M');
    state = dispatch(state, { type: 'undo' }).state;
    selectedId = selectedId ?? prevMain?.id ?? 'M';
    sfx.play('flip');
    hapticCue('tap');
    render();
  }

  function reset(): void {
    if (state.moves === 0) return;
    sfx.unlock();
    state = dispatch(state, { type: 'reset' }).state;
    selectedId = 'M';
    sfx.play('click');
    buildBoard();
    render();
  }

  // ---------- pointer drag ----------

  let dragId: string | null = null;
  let dragX = 0;
  let dragY = 0;
  let dragMoved = false;

  boardEl.addEventListener('pointerdown', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('.sblock');
    if (!target || state.status !== 'playing') return;
    dragId = target.dataset.id ?? null;
    selectedId = dragId;
    dragX = e.clientX;
    dragY = e.clientY;
    dragMoved = false;
    target.setPointerCapture?.(e.pointerId);
    render();
  });

  boardEl.addEventListener('pointermove', (e) => {
    if (!dragId) return;
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    const threshold = 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
    dragMoved = true;
    if (Math.abs(dx) >= Math.abs(dy)) tryMove(dragId, dx > 0 ? 1 : -1, 0);
    else tryMove(dragId, 0, dy > 0 ? 1 : -1);
    dragX = e.clientX;
    dragY = e.clientY;
  });

  const endDrag = (): void => {
    dragId = null;
    dragMoved = false;
  };
  boardEl.addEventListener('pointerup', endDrag);
  boardEl.addEventListener('pointercancel', endDrag);

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('.sblock');
    if (!target || dragMoved) return;
    selectedId = target.dataset.id ?? null;
    sfx.play('select');
    render();
  });

  // ---------- buttons & keyboard ----------

  moveUp.addEventListener('click', () => moveSelected(0, -1));
  moveDown.addEventListener('click', () => moveSelected(0, 1));
  moveLeft.addEventListener('click', () => moveSelected(-1, 0));
  moveRight.addEventListener('click', () => moveSelected(1, 0));
  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', reset);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
      e.preventDefault();
      moveSelected(0, -1);
    } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
      e.preventDefault();
      moveSelected(0, 1);
    } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
      e.preventDefault();
      moveSelected(-1, 0);
    } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
      e.preventDefault();
      moveSelected(1, 0);
    } else if (e.key.toLowerCase() === 'z' && !e.ctrlKey && !e.metaKey) {
      undo();
    }
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard();
  render();
  chrome.toast(`${state.size === 3 ? '入门' : state.size === 4 ? '经典' : '大师'}盘面 · 步数上限 ${state.maxMoves}`, 1700);
}