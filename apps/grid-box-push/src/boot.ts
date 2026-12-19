import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createProgress,
  packSummary,
  parseProgress,
  progressSlot,
  recordClear,
  type LevelProgress,
} from '@games/level';
import {
  BOXPUSH_PACKS,
  kernelBoxPush,
  normalizeConfigBoxPush,
  packName,
  type ConfigBoxPush,
  type BoxPushDir,
  type BoxPushPackId,
  type StateBoxPush,
} from '@games/kernel-box-push';

export type GameBoxPushOptions = ConfigBoxPush;

export interface BootBoxPushConfig {
  brand: BrandConfig;
  game?: GameBoxPushOptions;
}

const SWIPE_MIN = 22;

export function bootBoxPush({ brand, game }: BootBoxPushConfig): void {
  const { pack: packId, undo: undoAllowed } = normalizeConfigBoxPush(game);
  const pack = BOXPUSH_PACKS[packId];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const slot = progressSlot(`box-push:${packId}`);

  let progress: LevelProgress = parseProgress(store.load<unknown>(slot, createProgress()));

  const boardEl = $('#board');
  const levelEl = $('#level');
  const movesEl = $('#moves');
  const bestEl = $('#best');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const prevBtn = $<HTMLButtonElement>('#btn-prev');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalMoves = $('#modal-moves');
  const modalBest = $('#modal-best');
  const modalNext = $<HTMLButtonElement>('#modal-next');
  const modalReplay = $<HTMLButtonElement>('#modal-replay');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => resetLevel(),
    },
  });

  let packIdSafe: BoxPushPackId = packId;
  let state: StateBoxPush = kernelBoxPush.loadLevel(packIdSafe, initialIndex());
  state = { ...state, canUndo: undoAllowed };
  let cells: HTMLButtonElement[] = [];

  function initialIndex(): number {
    const idxOf = (id: string | undefined): number => pack.levels.findIndex((l) => l.id === id);
    // Resume at the next uncleared level; if the pack is finished, stay on the last played one.
    const summary = packSummary(pack, progress);
    if (summary.nextLevelId) {
      const i = idxOf(summary.nextLevelId);
      if (i >= 0) return i;
    }
    const last = idxOf(progress.lastPlayed);
    return last >= 0 ? last : 0;
  }

  function closeModal(): void {
    dialog.close();
  }

  function openModal(): void {
    dialog.open();
  }

  function buildBoard(s: StateBoxPush): void {
    boardEl.style.setProperty('--cols', String(s.width));
    boardEl.style.setProperty('--rows', String(s.height));
    boardEl.style.aspectRatio = `${s.width} / ${s.height}`;
    boardEl.dataset.level = s.levelId;
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.width * s.height; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skcell';
      btn.dataset.i = String(i);
      btn.tabIndex = -1;
      frag.appendChild(btn);
      cells.push(btn);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const { walls, goals, boxes, player } = state;
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLButtonElement;
      const wall = walls[i] === 1;
      const goal = goals[i] === 1;
      const box = boxes[i] === 1;
      const isPlayer = i === player;
      let cls = 'skcell';
      if (wall) cls += ' is-wall';
      if (goal) cls += ' is-goal';
      if (box) cls += ' is-box';
      if (box && goal) cls += ' is-on';
      if (isPlayer) cls += ' is-player';
      if (el.className !== cls) el.className = cls;
      const inner = isPlayer ? '<span class="skplayer" aria-hidden="true"></span>' : box ? '<span class="skbox" aria-hidden="true"></span>' : '';
      if (el.dataset.inner !== inner) {
        el.dataset.inner = inner;
        el.innerHTML = inner;
      }
    }
    undoBtn.disabled = state.status !== 'playing' || !state.canUndo || state.history.length === 0;
    prevBtn.disabled = state.levelIndex === 0 && state.status !== 'won';
  }

  function updateStats(bump = false): void {
    setText(levelEl, `${state.levelIndex + 1} / ${state.levelCount}`);
    setText(movesEl, String(state.moves));
    const rec = progress.records[state.levelId];
    setText(bestEl, rec?.bestMoves !== undefined ? String(rec.bestMoves) : '—');
    if (bump) pulseClass(movesEl, 'is-bumped');
  }

  function startLevel(index: number): void {
    closeModal();
    packIdSafe = packId;
    state = kernelBoxPush.loadLevel(packIdSafe, index);
    state = { ...state, canUndo: undoAllowed };
    buildBoard(state);
    render();
    updateStats();
    chrome.toast(`${packName(packId)} · 第 ${state.levelIndex + 1} 关`, 1400);
  }

  function resetLevel(): void {
    const idx = state.levelIndex;
    startLevel(idx);
  }

  function handleWin(): void {
    const out = recordClear(progress, state.levelId, { stars: 1, moves: state.moves });
    const nextIndex = state.levelIndex + 1;
    const hasNext = nextIndex < pack.levels.length;
    let nextProgress = out.progress;
    if (hasNext) {
      const nextId = pack.levels[nextIndex]?.id;
      if (nextId) nextProgress = { ...nextProgress, lastPlayed: nextId };
    } else {
      nextProgress = { ...nextProgress, lastPlayed: state.levelId };
    }
    progress = nextProgress;
    store.save(slot, progress);
    const best = progress.records[state.levelId]?.bestMoves ?? state.moves;
    const improved = out.improved;

    sfx.play('success');
    if (improved) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      setText(modalEyebrow, hasNext ? 'LEVEL CLEAR' : 'ALL CLEAR');
      setText(modalTitle, hasNext ? '过关！' : '通关啦！');
      setText(
        modalText,
        hasNext
          ? `${packName(packId)}第 ${state.levelIndex + 1} 关完成 · ${state.moves} 步${out.improved ? ' · 新纪录！' : ''}`
          : `${packName(packId)}全部 ${pack.levels.length} 关完成，可以再来一轮刷新步数。`,
      );
      setText(modalMoves, String(state.moves));
      setText(modalBest, String(best));
      modalNext.hidden = !hasNext;
      modalNext.textContent = '下一关';
      modalReplay.textContent = hasNext ? '重玩本关' : '再玩一轮';
      updateStats(true);
      openModal();
    }, 320);
  }

  function doMove(dir: BoxPushDir): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelBoxPush.dispatch(state, { type: 'move', dir });
    const ev = res.events[0];
    if (!ev || ev.type === 'blocked') {
      if (ev?.type === 'blocked') {
        sfx.play('bump');
        pulseClass(boardEl, 'is-bump');
      }
      return;
    }
    if (ev.type !== 'move') return;
    state = res.state;
    if (ev.pushed) {
      sfx.play('push');
      hapticCue('hit');
    } else {
      sfx.play('step');
      hapticCue('step');
    }
    render();
    updateStats(true);
    if (res.events.some((e) => e.type === 'win')) handleWin();
  }

  function doUndo(): void {
    if (state.status !== 'playing' || !state.canUndo || state.history.length === 0) return;
    sfx.unlock();
    const res = kernelBoxPush.dispatch(state, { type: 'undo' });
    if (res.events[0]?.type !== 'undo') {
      sfx.play('bump');
      return;
    }
    state = res.state;
    sfx.play('flip');
    hapticCue('tap');
    render();
    updateStats();
  }

  function goPrev(): void {
    if (state.levelIndex === 0) return;
    sfx.play('click');
    startLevel(state.levelIndex - 1);
  }

  // ---------- input ----------

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      doMove('up');
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      doMove('down');
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      doMove('left');
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      doMove('right');
    } else if (e.key === 'z' || e.key === 'Z' || e.key === 'u' || e.key === 'U') {
      doUndo();
    }
  });

  const dpad = document.querySelector('.sk-dpad');
  dpad?.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('[data-dir]') : null;
    const dir = btn?.dataset.dir as BoxPushDir | undefined;
    if (dir) doMove(dir);
  });

  let swipeStart: { x: number; y: number } | null = null;
  boardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    swipeStart = { x: e.clientX, y: e.clientY };
  });
  boardEl.addEventListener('pointerup', (e) => {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  });
  boardEl.addEventListener('pointercancel', () => {
    swipeStart = null;
  });

  undoBtn.addEventListener('click', doUndo);
  prevBtn.addEventListener('click', goPrev);
  modalNext.addEventListener('click', () => {
    const next = state.levelIndex + 1;
    sfx.play('click');
    if (next < pack.levels.length) startLevel(next);
    else resetLevel();
  });
  modalReplay.addEventListener('click', () => {
    sfx.play('click');
    resetLevel();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  buildBoard(state);
  render();
  updateStats();
  chrome.toast(`${packName(packId)} · 第 ${state.levelIndex + 1} 关`, 1400);
}
