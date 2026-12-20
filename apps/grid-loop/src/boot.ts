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
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  createStateLoop,
  dispatchLoop,
  loopDegree,
  normalizeConfigLoop,
  type LoopConfig,
  type LoopDifficulty,
  type LoopSize,
  type StateLoop,
} from '@games/kernel-loop';

export interface GameLoopOptions {
  size?: LoopSize;
  difficulty?: LoopDifficulty;
}

export interface BootLoopConfig {
  brand: BrandConfig;
  game?: GameLoopOptions;
}

const RESULT_PAUSE_MS = 440;
const STATUS_DEFAULT = '点选两座同行或同列的小岛，在它们之间搭桥';
const DIFF_NAMES: Record<LoopDifficulty, string> = { easy: '入门', normal: '标准', hard: '挑战' };
const SVG_NS = 'http://www.w3.org/2000/svg';

export function bootLoop({ brand, game }: BootLoopConfig): void {
  const cfg: LoopConfig = normalizeConfigLoop(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `loop:best:${cfg.size}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const boardEl = $('#board');
  const statusEl = $('#status');
  const remainingEl = $('#remaining');
  const linkedEl = $('#linked');
  const hintsEl = $('#hints');
  const bestEl = $('#best');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateLoop = createStateLoop(newSeed(), cfg);
  let svgEl: SVGSVGElement | null = null;
  let islandEls: Array<HTMLButtonElement | null> = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function centerOf(island: number): { x: number; y: number } {
    const it = state.islands[island];
    const n = state.size;
    return { x: ((it.c + 0.5) / n) * 100, y: ((it.r + 0.5) / n) * 100 };
  }

  function buildBoard(): void {
    boardEl.innerHTML = '';
    boardEl.style.setProperty('--n', String(state.size));
    boardEl.dataset.size = String(state.size);
    boardEl.dataset.puzzle = String(state.puzzleIndex);
    svgEl = document.createElementNS(SVG_NS, 'svg');
    svgEl.setAttribute('class', 'glp-svg');
    svgEl.setAttribute('viewBox', '0 0 100 100');
    svgEl.setAttribute('preserveAspectRatio', 'none');
    svgEl.setAttribute('aria-hidden', 'true');
    boardEl.appendChild(svgEl);

    const grid = document.createElement('div');
    grid.className = 'glp-grid';
    islandEls = new Array<HTMLButtonElement | null>(state.islands.length).fill(null);
    const byCell = new Map<string, number>();
    state.islands.forEach((it, i) => byCell.set(`${it.r},${it.c}`, i));

    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const cell = document.createElement('div');
        cell.className = 'glp-cell';
        const idx = byCell.get(`${r},${c}`);
        if (idx !== undefined) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'glp-island';
          btn.dataset.island = String(idx);
          btn.dataset.r = String(r);
          btn.dataset.c = String(c);
          btn.textContent = String(state.islands[idx].need);
          btn.addEventListener('click', () => onIsland(idx));
          islandEls[idx] = btn;
          cell.appendChild(btn);
        }
        grid.appendChild(cell);
      }
    }
    boardEl.appendChild(grid);
  }

  function renderBridges(): void {
    if (!svgEl) return;
    svgEl.innerHTML = '';
    for (const edge of state.edges) {
      if (edge.count <= 0) continue;
      const a = centerOf(edge.a);
      const b = centerOf(edge.b);
      const horizontal = edge.orientation === 'h';
      const offsets = edge.count === 2 ? [-1.15, 1.15] : [0];
      for (const off of offsets) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('x1', horizontal ? String(a.x) : String(a.x + off));
        line.setAttribute('y1', horizontal ? String(a.y + off) : String(a.y));
        line.setAttribute('x2', horizontal ? String(b.x) : String(b.x + off));
        line.setAttribute('y2', horizontal ? String(b.y + off) : String(b.y));
        line.setAttribute('class', 'glp-bridge' + (edge.count === 2 ? ' glp-bridge--double' : ''));
        line.dataset.a = String(edge.a);
        line.dataset.b = String(edge.b);
        line.dataset.count = String(edge.count);
        svgEl.appendChild(line);
      }
    }
  }

  function render(): void {
    setText(remainingEl, String(state.remaining));
    setText(linkedEl, `${state.linkedIslands}/${state.islandsCount}`);
    setText(hintsEl, String(state.hints));
    setText(bestEl, String(best));
    setText(statusEl, statusText);

    for (let i = 0; i < state.islands.length; i++) {
      const btn = islandEls[i];
      if (!btn) continue;
      const it = state.islands[i];
      const deg = loopDegree(state, i);
      const satisfied = deg === it.need;
      btn.className =
        'glp-island' +
        (satisfied ? ' is-satisfied' : '') +
        (state.selected === i ? ' is-selected' : '') +
        (deg > 0 ? ` glp-island--deg${Math.min(4, deg)}` : '');
      btn.dataset.need = String(it.need);
      btn.dataset.degree = String(deg);
      btn.dataset.satisfied = satisfied ? '1' : '0';
      btn.dataset.selected = state.selected === i ? '1' : '0';
      const status =
        state.selected === i
          ? '已选中'
          : satisfied
            ? '桥数已满足'
            : deg > 0
              ? `已搭 ${deg} 座桥，还差 ${it.need - deg} 座`
              : '尚未搭桥';
      btn.setAttribute(
        'aria-label',
        `数字 ${it.need} 的小岛，第 ${it.r + 1} 行第 ${it.c + 1} 列，${status}`,
      );
    }
    renderBridges();

    const bridges = state.edges
      .filter((e) => e.count > 0)
      .map((e) => `${e.a}-${e.b}:${e.count}`)
      .join(';');
    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.puzzleIndex = String(state.puzzleIndex);
    stageEl.dataset.islands = String(state.islandsCount);
    stageEl.dataset.bridgesTotal = String(state.bridgesTotal);
    stageEl.dataset.bridgesPlaced = String(state.bridgesPlaced);
    stageEl.dataset.remaining = String(state.remaining);
    stageEl.dataset.satisfied = String(state.satisfied);
    stageEl.dataset.linked = String(state.linkedIslands);
    stageEl.dataset.selected = state.selected === null ? '' : String(state.selected);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.best = String(best);
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' ? '1' : '0';
    stageEl.dataset.bridges = bridges;
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastEdge = String(state.lastEdge);
    stageEl.dataset.lastCount = String(state.lastCount);
    stageEl.dataset.lastVia = state.lastVia ?? '';
  }

  function finish(): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    sfx.play('win');
    hapticCue('success');
    if (record) sfx.play('record', { delay: 0.24 });
    lastEvent = 'win';
    statusText = `全部连通！得分 ${state.score}`;
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'ALL LINKED');
      setText(modalTitle, '全部连通！');
      setText(
        modalText,
        `${state.size}×${state.size} 棋盘 · ${DIFF_NAMES[state.difficulty]}难度 · ${state.islandsCount} 座小岛 · ${state.bridgesTotal} 座桥 · 提示 ${state.hints} 次 · 第 ${state.puzzleIndex + 1} 题${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleResult(res: ReturnType<typeof dispatchLoop>, focusIsland?: number): void {
    const events = res.events;
    const has = (ev: string) => events.includes(ev);
    const prevSelected = state.selected;
    state = res.state;
    if (has('blocked')) {
      lastEvent = 'blocked';
      sfx.play('bump');
      const idx = focusIsland ?? prevSelected;
      if (idx !== null && idx !== undefined) {
        const btn = islandEls[idx];
        if (btn) pulseClass(btn, 'is-shake');
      }
      statusText = '这里搭不了桥：桥数会超出数字，或会与其他桥交叉';
      render();
      return;
    }
    lastEvent = events[events.length - 1] ?? '';
    if (has('win')) {
      render();
      finish();
      return;
    }
    if (has('select')) {
      sfx.play('select');
      const need = state.islands[state.selected ?? 0]?.need ?? '';
      statusText = `已选中数字 ${need} 的小岛，再点同一行或同一列的小岛搭桥`;
    } else if (has('deselect')) {
      sfx.play('click');
      statusText = '已取消选中';
    } else if (has('bridge')) {
      sfx.play('tap');
      hapticCue('tap');
      statusText = '搭起 1 座桥 · 再点一次这对小岛可加为双桥';
    } else if (has('double')) {
      sfx.play('merge');
      hapticCue('tap');
      statusText = '加为双桥 · 再点一次可拆掉';
    } else if (has('remove')) {
      sfx.play('click');
      statusText = '拆掉了这对小岛之间的桥';
    } else if (has('hint')) {
      sfx.play('select');
      statusText = '提示：已校准一处桥数';
    }
    render();
  }

  function onIsland(idx: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    handleResult(dispatchLoop(state, { type: 'select', island: idx }), idx);
  }

  function describeToast(): string {
    return `${state.size}×${state.size} 棋盘 · ${DIFF_NAMES[state.difficulty]}难度 · ${state.islandsCount} 座小岛 · 第 ${state.puzzleIndex + 1} 题`;
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateLoop(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    buildBoard();
    render();
    chrome.toast(describeToast(), 1600);
  }

  function resetRound(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = dispatchLoop(state, { type: 'reset' }).state;
    statusText = '已重开本题 · 点选两座同行或同列的小岛';
    lastEvent = 'reset';
    buildBoard();
    render();
    sfx.play('click');
    chrome.toast('已重开本题', 1000);
  }

  hintBtn.addEventListener('click', () => {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchLoop(state, { type: 'hint' });
    handleResult(res);
  });
  resetBtn.addEventListener('click', () => {
    if (dialog.isOpen) return;
    sfx.unlock();
    resetRound();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    } else if (e.key === 'h' || e.key === 'H') {
      if (!e.repeat) hintBtn.click();
    }
  });

  newGame();
}