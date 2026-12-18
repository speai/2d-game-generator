import { SaveStore, browserStorage } from '@games/core';
import { $, setText, pulseClass, GameChrome, SynthSfx, newSeed, haptic, type BrandConfig } from '@games/ui';
import {
  kernel2248,
  normalizeConfig2248,
  type Config2248,
  type Dir2248,
  type State2248,
  type Tile2248,
} from '@games/kernel-2248';

export type Game2248Options = Config2248;

export interface Boot2248Config {
  brand: BrandConfig;
  game?: Game2248Options;
}

const MAX_UNDO = 10;

function dirFromSwipe(dx: number, dy: number, diagonals: boolean): Dir2248 | null {
  if (Math.hypot(dx, dy) < 22) return null;
  if (!diagonals) {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }
  const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const idx = ((oct % 8) + 8) % 8;
  const map: Dir2248[] = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  return map[idx] ?? null;
}

export function boot2248({ brand, game }: Boot2248Config): void {
  const cfg = normalizeConfig2248(game);
  const store = new SaveStore(browserStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new SynthSfx();
  const bestSlot = `2248:best:${cfg.size}:${cfg.target}:${cfg.diagonals ? 8 : 4}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const boardEl = $('#board');
  const gridEl = $('#board-grid');
  const tilesEl = $('#board-tiles');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const movesEl = $('#moves');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const modal = $('#modal');
  const modalScore = $('#modal-score');
  const modalMoves = $('#modal-moves');
  const modalRestart = $('#modal-restart');

  const tileEls = new Map<number, HTMLElement>();
  let state: State2248 = kernel2248.createInitialState(newSeed(), cfg);
  let undoStack: State2248[] = [];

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

  // ---------- rendering ----------

  function paintTile(el: HTMLElement, value: number): void {
    const text = String(value);
    if (el.textContent !== text) el.textContent = text;
    el.dataset.len = String(Math.min(6, text.length));
    const k = Math.max(1, Math.round(Math.log2(value)));
    const pct = Math.min(90, 14 + (k - 1) * 9);
    el.style.background = `color-mix(in srgb, var(--accent) ${pct}%, var(--surface))`;
    el.style.color = pct >= 55 ? 'var(--accent-ink)' : 'var(--text)';
    el.style.boxShadow = pct >= 55 ? 'inset 0 -3px 0 rgba(0, 0, 0, 0.14)' : 'none';
  }

  function renderTiles(s: State2248, merged?: Set<number>): void {
    const alive = new Set<number>();
    for (const t of s.tiles as readonly Tile2248[]) {
      alive.add(t.id);
      let el = tileEls.get(t.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tile is-new';
        el.dataset.id = String(t.id);
        el.style.setProperty('--r', String(t.r));
        el.style.setProperty('--c', String(t.c));
        tileEls.set(t.id, el);
        tilesEl.appendChild(el);
      } else {
        el.style.setProperty('--r', String(t.r));
        el.style.setProperty('--c', String(t.c));
      }
      paintTile(el, t.value);
      if (merged?.has(t.id)) pulseClass(el, 'is-merged');
    }
    for (const [id, el] of tileEls) {
      if (!alive.has(id)) {
        el.remove();
        tileEls.delete(id);
      }
    }
  }

  function updateStats(bumpScore = false): void {
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(movesEl, String(state.moves));
    if (bumpScore) pulseClass(scoreEl, 'is-bumped');
    undoBtn.disabled = undoStack.length === 0;
  }

  function commitBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
      pulseClass(bestEl, 'is-bumped');
    }
  }

  function showModal(): void {
    setText(modalScore, String(state.score));
    setText(modalMoves, String(state.moves));
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function hideModal(): void {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  function rebuildBoard(size: number): void {
    boardEl.style.setProperty('--n', String(size));
    boardEl.dataset.n = String(size);
    gridEl.innerHTML = '';
    for (let i = 0; i < size * size; i++) {
      const cell = document.createElement('i');
      cell.className = 'board__cell';
      gridEl.appendChild(cell);
    }
    tilesEl.innerHTML = '';
    tileEls.clear();
  }

  function newGame(): void {
    hideModal();
    state = kernel2248.createInitialState(newSeed(), cfg);
    undoStack = [];
    rebuildBoard(state.size);
    renderTiles(state);
    updateStats();
  }

  // ---------- gameplay ----------

  function move(dir: Dir2248): void {
    if (state.status === 'over' || modal.classList.contains('is-open')) return;
    const prev = state;
    const res = kernel2248.dispatch(state, { type: 'move', dir });
    if (res.events.some((e) => e.type === 'invalid')) return;
    undoStack.push(prev);
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    state = res.state;

    const mergedIds = new Set<number>();
    let mergeCount = 0;
    for (const ev of res.events) {
      if (ev.type === 'merge') {
        for (const m of ev.merges) {
          mergedIds.add(m.survivorId);
          const k = Math.max(1, Math.round(Math.log2(m.value)));
          sfx.tone(360 + Math.min(k, 12) * 55, 70, {
            type: 'triangle',
            gain: 0.05,
            delay: mergeCount * 0.035,
          });
          mergeCount++;
        }
      } else if (ev.type === 'score') {
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'target') {
        chord();
        haptic([12, 40, 12]);
        window.setTimeout(() => chrome.toast(`达成 ${ev.value}！继续冲更高分`, 2400), 260);
      } else if (ev.type === 'gameover') {
        window.setTimeout(() => {
          if (state.status === 'over') {
            sfx.fail();
            haptic(30);
            showModal();
          }
        }, 280);
      }
    }
    if (mergeCount > 0) haptic(6);

    renderTiles(state, mergedIds);
    commitBest();
    updateStats(true);
  }

  function chord(): void {
    sfx.success();
  }

  function undo(): void {
    if (undoStack.length === 0) return;
    const prev = undoStack.pop() as State2248;
    state = prev;
    renderTiles(state);
    updateStats();
    sfx.click();
  }

  // ---------- input ----------

  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;

  boardEl.addEventListener('pointerdown', (e) => {
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    try {
      boardEl.setPointerCapture(e.pointerId);
    } catch {
      // synthetic events / old browsers
    }
  });
  boardEl.addEventListener('pointerup', (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    const dir = dirFromSwipe(e.clientX - startX, e.clientY - startY, state.diagonals);
    if (dir) move(dir);
  });
  boardEl.addEventListener('pointercancel', () => {
    pointerId = null;
  });

  window.addEventListener('keydown', (e) => {
    const map: Record<string, Dir2248> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };
    let dir = map[e.key] ?? map[e.key.toLowerCase()];
    if (!dir && state.diagonals) {
      const diag: Record<string, Dir2248> = {
        q: 'up-left',
        e: 'up-right',
        z: 'down-left',
        c: 'down-right',
      };
      dir = diag[e.key.toLowerCase()];
    }
    if (!dir) return;
    e.preventDefault();
    move(dir);
  });

  undoBtn.addEventListener('click', undo);
  modalRestart.addEventListener('click', () => {
    sfx.click();
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  rebuildBoard(state.size);
  renderTiles(state);
  updateStats();
  if (cfg.diagonals) {
    chrome.toast('八向模式：斜着滑也能合并', 1800);
  }
}