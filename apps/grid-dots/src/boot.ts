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
  createStateDots,
  dispatchDots,
  dotsCellOwner,
  normalizeConfigDots,
  type DotsConfig,
  type DotsMoves,
  type DotsSize,
  type DotsPair,
  type StateDots,
} from '@games/kernel-dots';

export interface GameDotsOptions {
  size?: DotsSize;
  moves?: DotsMoves;
}

export interface BootDotsConfig {
  brand: BrandConfig;
  game?: GameDotsOptions;
}

const RESULT_PAUSE_MS = 440;
const COLOR_NAMES = ['', '珊瑚', '琥珀', '翡翠', '湖蓝'];
const STATUS_DEFAULT = '从圆点起笔，连接同色圆点并铺满棋盘';

export function bootDots({ brand, game }: BootDotsConfig): void {
  const cfg: DotsConfig = normalizeConfigDots(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `dots:best:${cfg.size}:${cfg.moves}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const boardEl = $('#board');
  const statusEl = $('#status');
  const pairsEl = $('#pairs');
  const movesEl = $('#moves');
  const scoreEl = $('#score');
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

  let state: StateDots = createStateDots(newSeed(), cfg);
  let cellEls: HTMLButtonElement[][] = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';
  let suppressClick = false;
  let drag: { pointerId: number; startedHere: boolean; moved: boolean; lastKey: string } | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function keyOf(r: number, c: number): string {
    return `${r},${c}`;
  }

  function pairAtCell(r: number, c: number): DotsPair | null {
    for (const p of state.pairs) {
      if ((p.a.r === r && p.a.c === c) || (p.b.r === r && p.b.c === c)) return p;
    }
    return null;
  }

  function cellAria(r: number, c: number): string {
    const pair = pairAtCell(r, c);
    const owner = dotsCellOwner(state, r, c);
    const activeIdx = state.active.findIndex((p) => p.r === r && p.c === c);
    const base = `第 ${r + 1} 行第 ${c + 1} 列`;
    if (activeIdx >= 0) return `${base}，当前连线第 ${activeIdx + 1} 格`;
    if (pair) {
      const done = Boolean(state.paths[String(pair.color)]);
      return `${base}，${COLOR_NAMES[pair.color]}圆点${done ? '（已连通）' : ''}`;
    }
    if (owner > 0) return `${base}，${COLOR_NAMES[owner]}路径`;
    return `${base}，空位`;
  }

  function buildBoard(): void {
    boardEl.innerHTML = '';
    boardEl.style.setProperty('--n', String(state.gridSize));
    boardEl.dataset.size = String(state.gridSize);
    cellEls = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.gridSize; r++) {
      const row: HTMLButtonElement[] = [];
      for (let c = 0; c < state.gridSize; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gd-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.dot = '0';
        btn.dataset.owner = '0';
        btn.dataset.active = '0';
        btn.dataset.hint = '0';
        btn.dataset.head = '0';
        frag.appendChild(btn);
        row.push(btn);
      }
      cellEls.push(row);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const filled = state.filled;
    setText(pairsEl, `${state.donePairs}/${state.pairsTotal}`);
    setText(movesEl, String(state.movesLeft));
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(statusEl, statusText);

    const hintKeys = new Set(state.hintPath.map((p) => keyOf(p.r, p.c)));
    const activeHead = state.active[state.active.length - 1];

    for (let r = 0; r < state.gridSize; r++) {
      for (let c = 0; c < state.gridSize; c++) {
        const btn = cellEls[r]?.[c];
        if (!btn) continue;
        const pair = pairAtCell(r, c);
        const owner = dotsCellOwner(state, r, c);
        const activeIdx = state.active.findIndex((p) => p.r === r && p.c === c);
        const isActive = activeIdx >= 0;
        const isHead = Boolean(activeHead && activeHead.r === r && activeHead.c === c);
        const isHint = hintKeys.has(keyOf(r, c));
        btn.dataset.dot = String(pair?.color ?? 0);
        btn.dataset.owner = String(owner);
        btn.dataset.active = isActive ? '1' : '0';
        btn.dataset.hint = isHint ? '1' : '0';
        btn.dataset.head = isHead ? '1' : '0';
        btn.className =
          'gd-cell' +
          (owner > 0 ? ` gd-owner-${owner}` : '') +
          (isActive ? ` gd-active-${state.activeColor}` : '') +
          (isHead ? ' is-head' : '') +
          (isHint ? ' is-hint' : '') +
          (state.status === 'done' ? ' is-locked' : '');
        btn.setAttribute('aria-label', cellAria(r, c));
      }
    }

    const hintCells = state.hintPath.map((p) => `${p.r},${p.c}`).join(';');
    const doneColors = Object.keys(state.paths)
      .map((k) => Number(k))
      .sort((a, b) => a - b)
      .join(',');
    const activeCells = state.active.map((p) => `${p.r},${p.c}`).join(';');

    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.gridSize);
    stageEl.dataset.moves = String(state.moves);
    stageEl.dataset.maxMoves = String(state.maxMoves);
    stageEl.dataset.movesLeft = String(state.movesLeft);
    stageEl.dataset.movesUsed = String(state.movesUsed);
    stageEl.dataset.pairsTotal = String(state.pairsTotal);
    stageEl.dataset.pairsDone = String(state.donePairs);
    stageEl.dataset.filled = String(filled);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.best = String(best);
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' ? '1' : '0';
    stageEl.dataset.activeColor = String(state.activeColor);
    stageEl.dataset.activeLen = String(state.active.length);
    stageEl.dataset.activeCells = activeCells;
    stageEl.dataset.doneColors = doneColors;
    stageEl.dataset.hintColor = String(state.hintColor);
    stageEl.dataset.hintCells = hintCells;
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastColor = String(state.lastColor);
    stageEl.dataset.lastFilled = String(state.lastFilled);
    stageEl.dataset.lastScore = String(state.lastScore);
  }

  function finish(): void {
    if (roundEnded) return;
    roundEnded = true;
    const won = state.status === 'done';
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    if (won) {
      sfx.play('win');
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('warning');
    }
    if (record) sfx.play('record', { delay: 0.24 });
    lastEvent = won ? 'win' : 'over';
    statusText = won ? `全部连通！得分 ${state.score}` : `步数用完 · 得分 ${state.score}`;
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, won ? 'ALL LINKED' : 'OUT OF STEPS');
      setText(modalTitle, won ? '全部连通！' : '步数用完！');
      setText(
        modalText,
        `${state.gridSize}×${state.gridSize} 棋盘 · 连通 ${state.donePairs}/${state.pairsTotal} 对 · 已填 ${state.filled}/${state.gridSize * state.gridSize} 格 · 起笔 ${state.movesUsed}/${state.maxMoves} 次${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleResult(res: ReturnType<typeof dispatchDots>, focus?: { r: number; c: number }): void {
    const events = res.events;
    const has = (ev: string) => events.includes(ev);
    state = res.state;
    if (has('blocked')) {
      lastEvent = 'blocked';
      sfx.play('bump');
      if (focus) {
        const btn = cellEls[focus.r]?.[focus.c];
        if (btn) pulseClass(btn, 'is-shake');
      }
      statusText = '这一步走不通，换个方向试试';
      render();
      return;
    }
    lastEvent = events[events.length - 1] ?? '';
    if (has('win') || has('over')) {
      render();
      finish();
      return;
    }
    if (has('complete')) {
      sfx.play('merge');
      hapticCue('tap');
      statusText = `连通「${COLOR_NAMES[state.lastColor]}」路径 · +${state.lastScore} 分`;
    } else if (has('start')) {
      sfx.play('tap');
      hapticCue('tap');
      statusText = `从「${COLOR_NAMES[state.activeColor]}」圆点起笔，沿相邻格继续连线`;
    } else if (has('extend')) {
      sfx.play('select');
    } else if (has('hint')) {
      sfx.play('select');
      statusText = `提示：沿高亮格连通「${COLOR_NAMES[state.hintColor]}」`;
    } else if (has('reset')) {
      statusText = STATUS_DEFAULT;
    } else if (has('end')) {
      sfx.play('click');
      statusText = '已收笔 · 重新从圆点起笔';
    }
    render();
  }

  function tryExtendStep(step: { r: number; c: number }): boolean {
    const res = dispatchDots(state, { type: 'extend', r: step.r, c: step.c });
    if (
      res.events.includes('extend') ||
      res.events.includes('complete') ||
      res.events.includes('win') ||
      res.events.includes('over')
    ) {
      handleResult(res, step);
      return true;
    }
    return false;
  }

  function onCellClick(r: number, c: number): void {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (state.activeColor === 0) {
      const pair = pairAtCell(r, c);
      if (!pair || state.paths[String(pair.color)]) return;
      handleResult(dispatchDots(state, { type: 'start', r, c }), { r, c });
      return;
    }
    const pair = pairAtCell(r, c);
    if (pair && pair.color !== state.activeColor && !state.paths[String(pair.color)]) {
      // 取消当前笔画，改从另一色圆点起笔
      const endedRes = dispatchDots(state, { type: 'end' });
      if (endedRes.state.status === 'over') {
        handleResult(endedRes);
        return;
      }
      state = endedRes.state;
      handleResult(dispatchDots(state, { type: 'start', r, c }), { r, c });
      return;
    }
    handleResult(dispatchDots(state, { type: 'extend', r, c }), { r, c });
  }

  function onBoardPointerDown(e: PointerEvent): void {
    if (dialog.isOpen || state.status !== 'playing' || e.button > 0) return;
    const target = e.target instanceof Element ? e.target.closest('.gd-cell') : null;
    if (!target) return;
    const r = Number(target.getAttribute('data-r'));
    const c = Number(target.getAttribute('data-c'));
    if (!Number.isInteger(r) || !Number.isInteger(c)) return;
    sfx.unlock();
    if (state.activeColor > 0) {
      const last = state.active[state.active.length - 1];
      drag = { pointerId: e.pointerId, startedHere: false, moved: false, lastKey: keyOf(last.r, last.c) };
      return;
    }
    const pair = pairAtCell(r, c);
    if (!pair || state.paths[String(pair.color)]) return;
    suppressClick = true;
    handleResult(dispatchDots(state, { type: 'start', r, c }), { r, c });
    if (state.activeColor > 0 && state.status === 'playing') {
      drag = { pointerId: e.pointerId, startedHere: true, moved: false, lastKey: keyOf(r, c) };
    }
  }

  function cellAtPoint(x: number, y: number): { r: number; c: number } | null {
    const el = document.elementFromPoint(x, y);
    const cell = el instanceof Element ? el.closest('.gd-cell') : null;
    if (!cell) return null;
    const r = Number(cell.getAttribute('data-r'));
    const c = Number(cell.getAttribute('data-c'));
    return Number.isInteger(r) && Number.isInteger(c) ? { r, c } : null;
  }

  function onWindowPointerMove(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId || state.activeColor <= 0) return;
    const pos = cellAtPoint(e.clientX, e.clientY);
    if (!pos) return;
    const targetKey = keyOf(pos.r, pos.c);
    if (targetKey === drag.lastKey) return;
    let guard = 0;
    while (state.activeColor > 0 && guard < 24) {
      const active = state.active;
      const last = active[active.length - 1];
      if (last.r === pos.r && last.c === pos.c) break;
      const next =
        last.r !== pos.r
          ? { r: last.r + Math.sign(pos.r - last.r), c: last.c }
          : { r: last.r, c: last.c + Math.sign(pos.c - last.c) };
      if (!tryExtendStep(next)) {
        // 先走列方向再尝试一次（处理对角拖拽）
        if (last.r !== pos.r && last.c !== pos.c) {
          const alt = { r: last.r, c: last.c + Math.sign(pos.c - last.c) };
          if (tryExtendStep(alt)) {
            guard++;
            continue;
          }
        }
        break;
      }
      drag.moved = true;
      guard++;
    }
    drag.lastKey = targetKey;
  }

  function finishPointer(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    if (d.moved) {
      suppressClick = true;
      if (state.activeColor > 0 && state.status === 'playing') {
        handleResult(dispatchDots(state, { type: 'end' }));
      }
    } else if (d.startedHere) {
      suppressClick = true;
    }
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateDots(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    suppressClick = false;
    drag = null;
    buildBoard();
    render();
    chrome.toast(`${state.gridSize}×${state.gridSize} 棋盘 · 最多起笔 ${state.maxMoves} 次 · 连通所有同色点并填满棋盘`, 1600);
  }

  function resetRound(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = dispatchDots(state, { type: 'reset' }).state;
    statusText = '已重开本局 · 从圆点起笔';
    lastEvent = 'reset';
    suppressClick = false;
    drag = null;
    buildBoard();
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  boardEl.addEventListener('pointerdown', onBoardPointerDown);
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);
  boardEl.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest('.gd-cell') : null;
    if (!target) return;
    const r = Number(target.getAttribute('data-r'));
    const c = Number(target.getAttribute('data-c'));
    if (Number.isInteger(r) && Number.isInteger(c)) onCellClick(r, c);
  });

  hintBtn.addEventListener('click', () => {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchDots(state, { type: 'hint' });
    if (res.events.includes('hint')) {
      handleResult(res);
      chrome.toast('已高亮下一对圆点的参考路径（不消耗步数）', 1200);
    }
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