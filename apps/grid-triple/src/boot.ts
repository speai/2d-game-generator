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
  TRIPLE_GOALS,
  TRIPLE_MAX_TIER,
  createStateTriple,
  dispatchTriple,
  normalizeConfigTriple,
  tripleGroupAt,
  type ConfigTriple,
  type StateTriple,
  type TripleEvent,
  type TripleGoal,
  type TripleSize,
} from '@games/kernel-triple';

export interface GameTripleOptions {
  size?: TripleSize;
  goal?: TripleGoal;
}

export interface BootTripleConfig {
  brand: BrandConfig;
  game?: GameTripleOptions;
}

const RESULT_PAUSE_MS = 440;
const TIER_NAMES = ['', '嫩芽', '花苞', '花朵', '果实', '星辉'];
const STATUS_DEFAULT = '点按 3 个相连的同阶物品合成更高一级';

interface FloatSpec {
  r: number;
  c: number;
  text: string;
}

export function bootTriple({ brand, game }: BootTripleConfig): void {
  const cfg: ConfigTriple = normalizeConfigTriple(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `triple:best:${cfg.size}:${cfg.goal}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const boardEl = $('#board');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const goalEl = $('#goal');
  const movesEl = $('#moves');
  const bestEl = $('#best');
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

  let state: StateTriple = createStateTriple(newSeed(), cfg);
  let tileEls: HTMLButtonElement[][] = [];
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';
  let lastPoints = 0;
  let lastCells: string = '';
  let lastTier = 0;
  let lastMergedTier = 0;
  let lastCount = 0;
  let pendingPops: Array<{ r: number; c: number }> = [];
  let pendingFloats: FloatSpec[] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function sizeLabel(): string {
    return `${state.size}×${state.size}`;
  }

  function tierCount(tier: number): number {
    let n = 0;
    for (const row of state.board) for (const v of row) if (v === tier) n++;
    return n;
  }

  function tileAria(r: number, c: number, tier: number): string {
    if (tier <= 0) return '空位';
    const base = `${TIER_NAMES[tier]}，第 ${r + 1} 行第 ${c + 1} 列`;
    if (state.status !== 'playing') return base;
    const grp = tripleGroupAt(state, r, c);
    return grp.length >= 3 ? `${base}，可合成，共 ${grp.length} 个` : base;
  }

  function fillTile(btn: HTMLButtonElement, tier: number): void {
    if (btn.dataset.shown === String(tier)) return;
    btn.dataset.shown = String(tier);
    btn.textContent = '';
    if (tier <= 0) return;
    const num = document.createElement('span');
    num.className = 'gt-tile__num';
    num.textContent = String(tier);
    const name = document.createElement('span');
    name.className = 'gt-tile__name';
    name.textContent = TIER_NAMES[tier] ?? '';
    btn.append(num, name);
  }

  function buildBoard(): void {
    boardEl.innerHTML = '';
    boardEl.style.setProperty('--n', String(state.size));
    tileEls = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.size; r++) {
      const rowEls: HTMLButtonElement[] = [];
      for (let c = 0; c < state.size; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gt-tile';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.tier = '0';
        btn.addEventListener('click', () => onTile(r, c));
        frag.appendChild(btn);
        rowEls.push(btn);
      }
      tileEls.push(rowEls);
    }
    boardEl.appendChild(frag);
  }

  function render(): void {
    const remaining = Math.max(0, state.maxMoves - state.moves);
    setText(scoreEl, String(state.score));
    setText(goalEl, String(state.goal));
    setText(movesEl, String(remaining));
    setText(bestEl, String(best));
    setText(statusEl, statusText);

    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const tier = state.board[r][c];
        const btn = tileEls[r]?.[c];
        if (!btn) continue;
        btn.dataset.tier = String(tier > 0 ? tier : 0);
        btn.classList.toggle('is-empty', tier <= 0);
        btn.disabled = tier <= 0 || state.status !== 'playing';
        fillTile(btn, tier);
        btn.setAttribute('aria-label', tileAria(r, c, tier));
      }
    }

    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.goal = String(state.goal);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.moves = String(state.moves);
    stageEl.dataset.maxMoves = String(state.maxMoves);
    stageEl.dataset.movesLeft = String(remaining);
    stageEl.dataset.bestTier = String(state.bestTier);
    stageEl.dataset.cleared = String(state.cleared);
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' && state.cleared ? '1' : '0';
    stageEl.dataset.tierCounts = [1, 2, 3, 4, 5].map((t) => tierCount(t)).join(',');
    stageEl.dataset.best = String(best);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(lastPoints);
    stageEl.dataset.lastCells = lastCells;
    stageEl.dataset.lastTier = String(lastTier);
    stageEl.dataset.lastMergedTier = String(lastMergedTier);
    stageEl.dataset.lastCount = String(lastCount);
  }

  function applyEffects(): void {
    const pops = pendingPops;
    const floats = pendingFloats;
    pendingPops = [];
    pendingFloats = [];
    for (const p of pops) {
      const el = tileEls[p.r]?.[p.c];
      if (el) pulseClass(el, 'is-pop');
    }
    for (const f of floats) {
      const el = tileEls[f.r]?.[f.c];
      if (!el) continue;
      const span = document.createElement('span');
      span.className = 'gt-float';
      span.textContent = f.text;
      el.appendChild(span);
      window.setTimeout(() => span.remove(), 780);
    }
  }

  function finish(events: TripleEvent[]): void {
    if (roundEnded) return;
    roundEnded = true;
    const wonEv = events.find((e) => e.type === 'won');
    const overEv = events.find((e) => e.type === 'over');
    const won = Boolean(wonEv) && state.cleared;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
      render();
    }
    if (won) {
      sfx.play('win');
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('warning');
    }
    if (record) sfx.play('record', { delay: 0.24 });
    if (overEv?.type === 'over' && !won) lastEvent = 'over';
    if (wonEv) lastEvent = 'won';
    statusText = won ? `目标达成！得分 ${state.score}` : `本局结束 · 得分 ${state.score}`;
    render();
    stageEl.dataset.lastEvent = lastEvent;

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      const noMoves = overEv?.type === 'over' && state.moves < state.maxMoves;
      if (won) {
        setText(modalEyebrow, 'GOAL REACHED');
        setText(modalTitle, '目标达成！');
        setText(
          modalText,
          `${sizeLabel()} 棋盘 · 目标 ${state.goal} 分 · 用了 ${state.moves}/${state.maxMoves} 步 · 最高合成 ${state.bestTier} 阶（${TIER_NAMES[state.bestTier]}）${record ? ' · 新纪录！' : ''}`,
        );
      } else {
        setText(modalEyebrow, noMoves ? 'NO MOVES' : 'OUT OF MOVES');
        setText(modalTitle, noMoves ? '没有可合成的组合了！' : '步数用完了！');
        setText(
          modalText,
          `${sizeLabel()} 棋盘 · 最终 ${state.score} / ${state.goal} 分 · 还差 ${Math.max(0, state.goal - state.score)} 分 · 用了 ${state.moves}/${state.maxMoves} 步 · 最高合成 ${state.bestTier} 阶${record ? ' · 新纪录！' : ''}`,
        );
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: TripleEvent[]): void {
    let ended = false;
    for (const ev of events) {
      if (ev.type === 'merged') {
        lastEvent = 'merged';
        lastPoints = ev.points;
        lastCells = ev.cells.map((p) => `${p.r},${p.c}`).join(';');
        lastTier = ev.tier;
        lastMergedTier = ev.mergedTier;
        lastCount = ev.count;
        const big = ev.mergedTier >= 4 || ev.count >= 5 || ev.tier >= TRIPLE_MAX_TIER;
        sfx.play(big ? 'combo' : 'merge');
        hapticCue(big ? 'combo' : 'tap');
        pendingPops.push({ r: ev.at.r, c: ev.at.c });
        pendingFloats.push({ r: ev.at.r, c: ev.at.c, text: `+${ev.points}` });
        statusText =
          ev.mergedTier > 0
            ? `合成「${TIER_NAMES[ev.mergedTier]}」${ev.count} 合 1 · +${ev.points} 分`
            : `「星辉」绽放 · +${ev.points} 分`;
      } else if (ev.type === 'shuffled') {
        chrome.toast('没有可连的组合 · 棋盘已自动整理', 1400);
      } else if (ev.type === 'won' || ev.type === 'over') {
        ended = true;
      }
    }
    if (ended) finish(events);
  }

  function onTile(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchTriple(state, { type: 'tap', r, c });
    if (res.events.length === 0) {
      const tier = state.board[r]?.[c] ?? 0;
      if (tier > 0) {
        const el = tileEls[r]?.[c];
        if (el) pulseClass(el, 'is-shake');
        sfx.play('bump');
      }
      return;
    }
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
    state = createStateTriple(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    lastPoints = 0;
    lastCells = '';
    lastTier = 0;
    lastMergedTier = 0;
    lastCount = 0;
    pendingPops = [];
    pendingFloats = [];
    buildBoard();
    render();
    chrome.toast(`${sizeLabel()} 棋盘 · ${TRIPLE_GOALS[state.goal].name} ${state.goal} 分 · ${state.maxMoves} 步`, 1600);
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

  newGame();
}