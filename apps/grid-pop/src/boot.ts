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
  createStatePop,
  dispatchPop,
  normalizeConfigPop,
  type PopEvent,
  type StatePop,
} from '@games/kernel-pop';
import { bindGridClicks, buildButtonGrid, setClasses, setGridVars } from '@games/grid-ui';

export interface GamePopOptions {
  size?: number;
  goal?: number;
  mode?: string;
}

export interface BootPopConfig {
  brand: BrandConfig;
  game?: GamePopOptions;
}

const COLOR_GLYPH = ['●', '◆', '■', '▲'] as const;
const COLOR_NAME = ['红', '黄', '青', '紫'] as const;

export function bootPop({ brand, game }: BootPopConfig): void {
  const cfg = normalizeConfigPop(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `pop:best:${cfg.size}:${cfg.goal}:${cfg.mode}`;
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best =
    typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0
      ? Math.floor(loadedBest)
      : 0;

  const boardEl = $('#board');
  const scoreEl = $('#st-score');
  const goalEl = $('#st-goal');
  const movesEl = $('#st-moves');
  const bestEl = $('#st-best');
  const statusEl = $('#status');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalMoves = $('#modal-moves');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StatePop = createStatePop(newSeed(), cfg);
  let bestAtStart = best;
  let cells: HTMLButtonElement[][] = [];
  let notice = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    setGridVars(boardEl, cfg.size, cfg.size);
    boardEl.dataset.size = String(cfg.size);
    boardEl.dataset.mode = cfg.mode;
    boardEl.dataset.goal = String(cfg.goal);
    cells = buildButtonGrid(boardEl, cfg.size, cfg.size, {
      className: 'pop-cell',
      label: (r, c) => `第 ${r + 1} 行第 ${c + 1} 列`,
    });
  }

  function tilesLeft(): number {
    let n = 0;
    for (const row of state.board) for (const v of row) if (v >= 0) n += 1;
    return n;
  }

  function statusText(): string {
    if (state.status === 'won') return '目标达成！';
    if (state.status === 'over') return tilesLeft() === 0 ? '清盘啦！' : '没有可消的色块了';
    if (state.hintCell) return `提示：第 ${state.hintCell.r + 1} 行第 ${state.hintCell.c + 1} 列可以消除`;
    if (notice) return notice;
    if (state.mode === 'endless') return '无尽模式 · 点按 2 个以上相连的同色块';
    return `目标 ${state.goal} 分 · 点按 2 个以上相连的同色块`;
  }

  function render(): void {
    const hint = state.hintCell;
    for (let r = 0; r < cfg.size; r++) {
      for (let c = 0; c < cfg.size; c++) {
        const el = cells[r]![c]!;
        const v = state.board[r]![c] ?? -1;
        const empty = v < 0;
        const isHint = !!hint && hint.r === r && hint.c === c;
        setClasses(el, 'pop-cell', {
          'is-empty': empty,
          'is-c0': v === 0,
          'is-c1': v === 1,
          'is-c2': v === 2,
          'is-c3': v === 3,
          'is-hint': isHint,
        });
        if (empty) {
          delete el.dataset.color;
          el.textContent = '';
          el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，空位`);
        } else {
          el.dataset.color = String(v);
          el.textContent = COLOR_GLYPH[v] ?? '';
          el.setAttribute(
            'aria-label',
            `第 ${r + 1} 行第 ${c + 1} 列，${COLOR_NAME[v] ?? '彩色'}色块${isHint ? '，提示可以消除' : ''}`,
          );
        }
      }
    }
    boardEl.dataset.status = state.status;
    boardEl.dataset.score = String(state.score);
    boardEl.dataset.moves = String(state.moves);
    boardEl.dataset.hint = state.hintCell ? `${state.hintCell.r},${state.hintCell.c}` : '';
    boardEl.setAttribute(
      'aria-label',
      `同色点消 ${cfg.size}×${cfg.size} 棋盘，当前 ${state.score} 分，已走 ${state.moves} 步`,
    );
    hintBtn.disabled = state.status !== 'playing' || state.hintCell !== null || dialog.isOpen;
    hintBtn.setAttribute('aria-disabled', hintBtn.disabled ? 'true' : 'false');
    resetBtn.disabled = state.status !== 'playing' || dialog.isOpen;
    resetBtn.setAttribute('aria-disabled', resetBtn.disabled ? 'true' : 'false');
  }

  function updateHud(): void {
    setText(scoreEl, String(state.score));
    setText(goalEl, state.mode === 'endless' ? '∞' : String(state.goal));
    setText(movesEl, String(state.moves));
    setText(bestEl, String(Math.max(best, state.score)));
    setText(statusEl, statusText());
  }

  function flashNope(r: number, c: number): void {
    const el = cells[r]?.[c];
    if (!el) return;
    el.classList.add('is-nope');
    window.setTimeout(() => el.classList.remove('is-nope'), 320);
  }

  function finishRun(kind: 'won' | 'over'): void {
    const record = state.score > bestAtStart && state.score > 0;
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
    pulseClass(bestEl, 'is-bumped');
    const clearedAll = tilesLeft() === 0;
    if (kind === 'won') {
      setText(modalEyebrow, 'GOAL CLEARED');
      setText(modalTitle, '达标过关！');
    } else {
      setText(modalEyebrow, 'NO MORE MOVES');
      setText(modalTitle, clearedAll ? '清盘啦！' : '没有可消的色块了');
    }
    const modeText = state.mode === 'goal' ? `目标 ${state.goal} 分` : '无尽模式';
    setText(
      modalText,
      `${cfg.size}×${cfg.size} · ${modeText} · 单次最大 ${state.largest} 个${record ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalMoves, String(state.moves));
    dialog.open();
    sfx.play(kind === 'won' ? 'win' : record ? 'record' : 'fail');
    hapticCue(kind === 'won' ? 'success' : 'fail');
  }

  function handleEvents(events: PopEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'popped') {
        notice = `+${ev.scoreDelta} 分`;
        pulseClass(scoreEl, 'is-bumped');
        sfx.play(ev.bonus > 0 ? 'gold' : 'match');
        hapticCue(ev.count >= 4 ? 'combo' : 'hit');
        if (ev.bonus > 0) chrome.toast(`清盘奖励 +${ev.bonus} 分！`, 1600);
        else if (ev.count >= 5) chrome.toast(`一次消掉 ${ev.count} 个 · +${ev.scoreDelta} 分`, 1300);
      } else if (ev.type === 'hinted') {
        notice = '';
        sfx.play('spawn');
        hapticCue('tap');
        if (ev.cell) chrome.toast(`提示：第 ${ev.cell.r + 1} 行第 ${ev.cell.c + 1} 列`, 1400);
      } else if (ev.type === 'reset') {
        notice = '';
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'won') {
        finishRun('won');
      } else if (ev.type === 'over') {
        finishRun('over');
      }
    }
  }

  function tapCell(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchPop(state, { type: 'tap', r, c });
    if (res.state === state) {
      notice = '这一格没有可消的同色组 · 至少 2 个相连';
      flashNope(r, c);
      sfx.play('bump');
      hapticCue('warning');
      setText(statusEl, statusText());
      return;
    }
    notice = '';
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
  }

  function useHint(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.hintCell) return;
    sfx.unlock();
    const res = dispatchPop(state, { type: 'hint' });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
  }

  function resetBoard(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchPop(state, { type: 'reset' });
    state = res.state;
    handleEvents(res.events);
    render();
    updateHud();
    chrome.toast('已重开本局（同一盘面）', 1300);
  }

  function newGame(): void {
    dialog.close();
    bestAtStart = best;
    state = createStatePop(newSeed(), cfg);
    notice = '';
    render();
    updateHud();
    const modeText = cfg.mode === 'goal' ? `目标 ${cfg.goal} 分` : '无尽模式';
    chrome.toast(`${cfg.size}×${cfg.size} · ${modeText}`, 1500);
  }

  bindGridClicks(boardEl, '.pop-cell', (hit) => tapCell(hit.r, hit.c));
  hintBtn.addEventListener('click', useHint);
  resetBtn.addEventListener('click', resetBoard);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  buildBoard();
  render();
  updateHud();
  const modeText = cfg.mode === 'goal' ? `目标 ${cfg.goal} 分` : '无尽模式';
  chrome.toast(`${cfg.size}×${cfg.size} · ${modeText}`, 1600);
}