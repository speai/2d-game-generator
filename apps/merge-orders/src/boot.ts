import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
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
  MERGE_ORDERS_COUNTS,
  createStateMergeOrders,
  dispatchMergeOrders,
  normalizeConfigMergeOrders,
  tickMergeOrders,
  type ConfigMergeOrders,
  type MergeOrdersCount,
  type MergeOrdersEvent,
  type MergeOrdersSize,
  type StateMergeOrders,
} from '@games/kernel-merge-orders';

export interface GameOrdersOptions {
  orders?: MergeOrdersCount;
  board?: MergeOrdersSize;
}

export interface BootOrdersConfig {
  brand: BrandConfig;
  game?: GameOrdersOptions;
}

const RESULT_PAUSE_MS = 440;
const STATUS_DEFAULT = '点选数字块，再点相邻的相同数字合并翻倍';
const LOW_TIME_MS = 5000;

interface FloatSpec {
  r: number;
  c: number;
  text: string;
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootOrders({ brand, game }: BootOrdersConfig): void {
  const cfg: ConfigMergeOrders = normalizeConfigMergeOrders(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `orders:best:${cfg.orders}:${cfg.board}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const ticketEl = $('#ticket');
  const orderLabel = $('#order-label');
  const orderHint = $('#order-hint');
  const timerBar = $('#timer-bar');
  const timerFill = $('#timer-fill');
  const boardEl = $('#board');
  const maxTileEl = $('#max-tile');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const ordersEl = $('#orders');
  const targetEl = $('#target');
  const timeEl = $('#time');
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

  let state: StateMergeOrders = createStateMergeOrders(newSeed(), cfg);
  let cellEls: HTMLButtonElement[][] = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';
  let lastPoints = 0;
  let warned = false;
  let lastShownSec = -1;
  let shuffleCount = 0;
  let pendingPops: Array<{ r: number; c: number }> = [];
  let pendingFloats: FloatSpec[] = [];
  let pendingDelivered = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function currentTarget(): number {
    return state.targets[Math.min(state.orderIndex, state.targets.length - 1)] ?? 0;
  }

  function cellAria(r: number, c: number): string {
    const v = state.board[r][c];
    if (v <= 0) return `空位，第 ${r + 1} 行第 ${c + 1} 列`;
    const sel = state.selected && state.selected.r === r && state.selected.c === c;
    return `${v} 方块，第 ${r + 1} 行第 ${c + 1} 列${sel ? '，已选中' : ''}`;
  }

  function buildBoard(): void {
    boardEl.innerHTML = '';
    boardEl.style.setProperty('--n', String(state.size));
    cellEls = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.size; r++) {
      const rowEls: HTMLButtonElement[] = [];
      for (let c = 0; c < state.size; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mo-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.value = '0';
        btn.addEventListener('click', () => onCell(r, c));
        frag.appendChild(btn);
        rowEls.push(btn);
      }
      cellEls.push(rowEls);
    }
    boardEl.appendChild(frag);
  }

  function updateTimerUI(force = false): void {
    const rem = state.status === 'playing' ? Math.max(0, state.orderRemainingMs) : 0;
    const sec = Math.ceil(rem / 1000);
    if (force || sec !== lastShownSec) {
      lastShownSec = sec;
      setText(timeEl, fmtTime(rem));
    }
    const pct =
      state.status === 'playing' && state.orderTimeMs > 0
        ? Math.min(100, Math.max(0, (rem / state.orderTimeMs) * 100))
        : 0;
    timerFill.style.width = `${pct.toFixed(1)}%`;
    timerBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    ticketEl.classList.toggle('is-low', state.status === 'playing' && rem <= LOW_TIME_MS);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(rem)));
  }

  function render(): void {
    const target = currentTarget();
    setText(scoreEl, String(state.score));
    setText(ordersEl, `${state.delivered}/${state.ordersTotal}`);
    setText(targetEl, String(target));
    setText(maxTileEl, String(state.maxTile));
    setText(statusEl, statusText);
    if (state.status === 'playing') {
      setText(orderLabel, `订单 ${Math.min(state.orderIndex + 1, state.ordersTotal)} / ${state.ordersTotal}`);
      setText(orderHint, `合成出 ${target} 或更大即可交付`);
    } else {
      setText(orderLabel, state.cleared ? '全部订单完成' : `已交付 ${state.delivered} / ${state.ordersTotal}`);
      setText(orderHint, state.cleared ? `共 ${state.ordersTotal} 份订单 · 得分 ${state.score}` : `未完成的订单目标 ${target}`);
    }

    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const v = state.board[r][c];
        const btn = cellEls[r]?.[c];
        if (!btn) continue;
        const sel = Boolean(state.selected && state.selected.r === r && state.selected.c === c);
        btn.dataset.value = String(v);
        btn.classList.toggle('is-empty', v <= 0);
        btn.classList.toggle('is-selected', sel);
        btn.dataset.sel = sel ? '1' : '0';
        btn.disabled = state.status !== 'playing';
        btn.setAttribute('aria-label', cellAria(r, c));
        const label = v > 0 ? String(v) : '';
        if (btn.textContent !== label) btn.textContent = label;
      }
    }

    updateTimerUI(true);

    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.ordersTotal = String(state.ordersTotal);
    stageEl.dataset.delivered = String(state.delivered);
    stageEl.dataset.orderIndex = String(state.orderIndex);
    stageEl.dataset.target = String(target);
    stageEl.dataset.orderTimeMs = String(state.orderTimeMs);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.merges = String(state.merges);
    stageEl.dataset.maxTile = String(state.maxTile);
    stageEl.dataset.selected = state.selected ? `${state.selected.r},${state.selected.c}` : '';
    stageEl.dataset.cleared = String(state.cleared);
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' && state.cleared ? '1' : '0';
    stageEl.dataset.shuffled = String(shuffleCount);
    stageEl.dataset.best = String(best);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(lastPoints);
  }

  function applyEffects(): void {
    const pops = pendingPops;
    const floats = pendingFloats;
    const delivered = pendingDelivered;
    pendingPops = [];
    pendingFloats = [];
    pendingDelivered = false;
    for (const p of pops) {
      const el = cellEls[p.r]?.[p.c];
      if (el) pulseClass(el, 'is-pop');
    }
    for (const f of floats) {
      const el = cellEls[f.r]?.[f.c];
      if (!el) continue;
      const span = document.createElement('span');
      span.className = 'mo-float';
      span.textContent = f.text;
      el.appendChild(span);
      window.setTimeout(() => span.remove(), 780);
    }
    if (delivered) {
      ticketEl.classList.remove('is-delivered');
      void ticketEl.offsetWidth;
      ticketEl.classList.add('is-delivered');
      window.setTimeout(() => ticketEl.classList.remove('is-delivered'), 520);
    }
  }

  function finish(events: MergeOrdersEvent[]): void {
    if (roundEnded) return;
    roundEnded = true;
    const won = state.status === 'done' && state.cleared;
    const overEv = events.find((e) => e.type === 'over');
    const reason = overEv?.type === 'over' ? overEv.reason : 'time';
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    lastEvent = won ? 'won' : 'over';
    statusText = won ? `全部订单完成！得分 ${state.score}` : `本局结束 · 得分 ${state.score}`;
    sfx.play(won ? 'win' : 'over');
    hapticCue(won ? 'success' : 'warning');
    if (record) sfx.play('record', { delay: 0.24 });
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      if (won) {
        setText(modalEyebrow, 'ALL ORDERS');
        setText(modalTitle, '订单全部完成！');
        setText(
          modalText,
          `${state.size}×${state.size} 棋盘 · 交付 ${state.delivered}/${state.ordersTotal} 份订单 · 合并 ${state.merges} 次 · 最大方块 ${state.maxTile}${record ? ' · 新纪录！' : ''}`,
        );
      } else if (reason === 'deadlock') {
        setText(modalEyebrow, 'NO MOVES');
        setText(modalTitle, '没有可合并的方块了！');
        setText(
          modalText,
          `${state.size}×${state.size} 棋盘 · 已交付 ${state.delivered}/${state.ordersTotal} 份订单 · 合并 ${state.merges} 次 · 最大方块 ${state.maxTile}${record ? ' · 新纪录！' : ''}`,
        );
      } else {
        setText(modalEyebrow, 'TIME UP');
        setText(modalTitle, '订单超时了！');
        setText(
          modalText,
          `${state.size}×${state.size} 棋盘 · 已交付 ${state.delivered}/${state.ordersTotal} 份订单 · 停在 ${currentTarget()} 订单 · 合并 ${state.merges} 次 · 最大方块 ${state.maxTile}${record ? ' · 新纪录！' : ''}`,
        );
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: MergeOrdersEvent[]): void {
    let ended = false;
    for (const ev of events) {
      if (ev.type === 'select') {
        lastEvent = 'select';
        const v = state.board[ev.r]?.[ev.c] ?? 0;
        sfx.play('select');
        hapticCue('tap');
        statusText = `已选中 ${v} · 再点相邻的 ${v} 合并`;
      } else if (ev.type === 'deselect') {
        lastEvent = 'deselect';
        sfx.play('click');
        statusText = STATUS_DEFAULT;
      } else if (ev.type === 'merge') {
        lastEvent = 'merge';
        lastPoints = ev.points;
        pendingPops.push({ r: ev.to.r, c: ev.to.c });
        pendingFloats.push({ r: ev.to.r, c: ev.to.c, text: `+${ev.points}` });
        sfx.play('merge');
        hapticCue('tap');
        statusText = `合并成 ${ev.value} · +${ev.points} 分`;
      } else if (ev.type === 'deliver') {
        lastEvent = 'deliver';
        lastPoints = ev.points;
        pendingDelivered = true;
        warned = false;
        sfx.play('combo');
        hapticCue('combo');
        statusText =
          ev.nextTarget !== null
            ? `交付 ${ev.target} 订单 +${ev.points} 分 · 下一单 ${ev.nextTarget}`
            : `交付 ${ev.target} 订单 +${ev.points} 分 · 全部完成！`;
        chrome.toast(`订单完成！+${ev.points} 分${ev.nextTarget !== null ? ` · 下一单 ${ev.nextTarget}` : ''}`, 1300);
      } else if (ev.type === 'spawn') {
        pendingPops.push({ r: ev.r, c: ev.c });
        sfx.play('spawn');
      } else if (ev.type === 'shuffled') {
        shuffleCount++;
        chrome.toast('没有可合并的相邻方块 · 棋盘已自动整理', 1400);
      } else if (ev.type === 'won' || ev.type === 'over') {
        ended = true;
      }
    }
    if (ended) finish(events);
  }

  function onCell(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchMergeOrders(state, { type: 'tap', r, c });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    render();
    applyEffects();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateMergeOrders(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    lastPoints = 0;
    warned = false;
    lastShownSec = -1;
    shuffleCount = 0;
    pendingPops = [];
    pendingFloats = [];
    pendingDelivered = false;
    buildBoard();
    render();
    chrome.toast(
      `${state.size}×${state.size} 棋盘 · ${MERGE_ORDERS_COUNTS[state.ordersTotal].name} · 第一单 ${state.targets[0]}`,
      1600,
    );
  }

  function stepSim(dtMs: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    if (document.hidden) return;
    const res = tickMergeOrders(state, dtMs);
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    if (res.events.length > 0) {
      handleEvents(res.events);
    }
    if (state.status === 'playing') {
      updateTimerUI();
      if (!warned && state.orderRemainingMs <= LOW_TIME_MS) {
        warned = true;
        sfx.play('warn');
      }
    }
  }

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    }
  });

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {},
      onError: (error) => console.error('[orders] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}