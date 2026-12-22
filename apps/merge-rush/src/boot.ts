import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { burstFx, createFxState, popFx, stepFx, type FxState } from '@games/fx';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  FxDomRenderer,
  applyFxShake,
  hapticCue,
  newSeed,
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import {
  MERGE_RUSH_CHAIN_ID,
  MERGE_RUSH_COLS,
  MERGE_RUSH_DIFFICULTIES,
  MERGE_RUSH_DURATIONS,
  MERGE_RUSH_ROWS,
  createStateMergeRush,
  dispatchMergeRush,
  mergeRushCounts,
  tickMergeRush,
  type ConfigMergeRush,
  type MergeRushDifficulty,
  type MergeRushDuration,
  type MergeRushEvent,
  type StateMergeRush,
} from '@games/kernel-merge-rush';
import {
  MERGE_CHAINS,
  canMerge,
  isOrderComplete,
  orderProgress,
  tierAt,
  type MergeChain,
} from '@games/merge';

export interface GameMergeRushOptions {
  duration?: MergeRushDuration;
  difficulty?: MergeRushDifficulty;
}

export interface BootMergeRushConfig {
  brand: BrandConfig;
  game?: GameMergeRushOptions;
}

interface BestRecord {
  score: number;
  ordersDone: number;
  maxStreak: number;
  maxTier: number;
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.floor(o.score),
    ordersDone: typeof o.ordersDone === 'number' && Number.isFinite(o.ordersDone) ? Math.max(0, Math.floor(o.ordersDone)) : 0,
    maxStreak: typeof o.maxStreak === 'number' && Number.isFinite(o.maxStreak) ? Math.max(0, Math.floor(o.maxStreak)) : 0,
    maxTier: typeof o.maxTier === 'number' && Number.isFinite(o.maxTier) ? Math.max(0, Math.floor(o.maxTier)) : 0,
  };
}

function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtSeconds(ms: number): string {
  const sec = ms / 1000;
  return Number.isInteger(sec) ? String(sec) : sec.toFixed(1);
}

export function bootMergeRush({ brand, game }: BootMergeRushConfig): void {
  const initial = createStateMergeRush(newSeed(), game);
  const cfg: ConfigMergeRush = initial.config;
  const chain: MergeChain = MERGE_CHAINS[MERGE_RUSH_CHAIN_ID];
  const durationSpec = MERGE_RUSH_DURATIONS[cfg.duration];
  const diffSpec = MERGE_RUSH_DIFFICULTIES[cfg.difficulty];
  const modeTag = `${durationSpec.name} · ${diffSpec.name}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `merge-rush:best:${cfg.duration}:${cfg.difficulty}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const arenaEl = $('#arena');
  const boardEl = $('#board');
  const fxLayer = $('#fx-layer');
  const scoreEl = $('#score');
  const timeEl = $('#time');
  const ordersEl = $('#orders');
  const streakEl = $('#streak');
  const clockFill = $('#clock-fill');
  const clockBar = clockFill.parentElement;
  const orderCard = $('#order-card');
  const orderEyebrow = $('#order-eyebrow');
  const orderReward = $('#order-reward');
  const orderItems = $('#order-items');
  const orderHint = $('#order-hint');
  const streakChip = $('#streak-chip');
  const spawnFill = $('#spawn-fill');
  const spawnBar = $('#spawn-bar');
  const spawnIntervalEl = $('#spawn-interval');
  const modeTagEl = $('#mode-tag');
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

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(17, reduced ? 0 : 1);
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        if (state.selected < 0) return false;
        deselect();
        return true;
      },
    },
  });

  let state: StateMergeRush = initial;
  let roundEnded = false;
  let roundToken = 0;
  let endTimer: number | undefined;
  let lastEvent = 'ready';
  let lastBoardSig = '';
  let lastOrderSig = '';
  let lastHudSig = '';
  let lastClock = '';
  let lastLiveSig = '';
  let maxStreak = 0;
  let popTimer: number | undefined;
  let newIndex = -1;
  let mergedIndex = -1;

  // ---------- static setup ----------

  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.difficulty = cfg.difficulty;
  stageEl.dataset.duration = String(cfg.duration);
  modeTagEl.textContent = modeTag;
  boardEl.style.setProperty('--cols', String(MERGE_RUSH_COLS));
  boardEl.style.setProperty('--rows', String(MERGE_RUSH_ROWS));
  boardEl.style.setProperty('--ratio', String(MERGE_RUSH_COLS / MERGE_RUSH_ROWS));
  boardEl.dataset.cols = String(MERGE_RUSH_COLS);
  boardEl.dataset.rows = String(MERGE_RUSH_ROWS);
  spawnIntervalEl.textContent = `每 ${(state.spawnMs / 1000).toFixed(2).replace(/0$/, '')} 秒 +1`;

  // ---------- helpers ----------

  function cellX(index: number): number {
    const col = index % state.cols;
    return ((col + 0.5) / state.cols) * 100;
  }

  function cellY(index: number): number {
    const row = Math.floor(index / state.cols);
    return ((row + 0.5) / state.rows) * 100;
  }

  // ---------- order ----------

  function renderOrder(counts: readonly number[]): void {
    const order = state.order;
    const prompts = orderProgress(order, counts);
    const complete = isOrderComplete(order, counts);
    const bonusMs = Math.round(order.bonusMs * diffSpec.bonusScale);
    const nextBonus = Math.min(50, state.streak * 10);
    const sig = `${order.id}:${order.reward}:${bonusMs}:${state.streak}:${prompts.map((p) => `${p.tier}-${p.have}-${p.need}`).join(',')}`;
    if (sig === lastOrderSig) return;
    lastOrderSig = sig;
    setText(orderEyebrow, `订单 #${order.id}`);
    orderReward.innerHTML = `<i class="mrz-coin" aria-hidden="true"></i>+${order.reward}<span class="mrz-order__bonus">+${fmtSeconds(bonusMs)} 秒</span>`;
    orderItems.textContent = '';
    for (const prompt of prompts) {
      const tier = tierAt(chain, prompt.tier);
      if (!tier) continue;
      const chip = document.createElement('div');
      chip.className = `mrz-chip${prompt.met ? ' is-met' : ''}`;
      chip.dataset.tier = String(prompt.tier);
      const glyph = document.createElement('span');
      glyph.className = 'mrz-chip__glyph';
      glyph.textContent = tier.glyph;
      glyph.style.setProperty('--tile', tier.color);
      glyph.style.setProperty('--tile-soft', tier.soft);
      glyph.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('span');
      meta.className = 'mrz-chip__meta';
      const name = document.createElement('b');
      name.textContent = tier.name;
      const prog = document.createElement('span');
      prog.textContent = `${prompt.have}/${prompt.need}`;
      meta.append(name, prog);
      chip.append(glyph, meta);
      orderItems.appendChild(chip);
    }
    orderCard.classList.toggle('is-ready', complete);
    setText(orderHint, state.streak >= 1 ? `下一单连击加成 +${nextBonus} 分` : '凑齐自动交付 · 连击越长加分越多');
    setText(streakChip, `连击 x${state.streak}`);
    streakChip.classList.toggle('is-hot', state.streak >= 2);
  }

  // ---------- board ----------

  function boardSignature(counts: readonly number[]): string {
    return `${state.cells.join('.')}|${state.selected}|${counts.join(',')}`;
  }

  function renderBoard(): void {
    const active = document.activeElement as HTMLElement | null;
    const focusIdx = active && boardEl.contains(active) ? active.dataset.index ?? null : null;
    const keepFocus = focusIdx !== null && active?.matches(':focus-visible') === true;
    const selectedTier = state.selected >= 0 ? state.cells[state.selected] ?? null : null;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < state.cells.length; i++) {
      const row = Math.floor(i / state.cols) + 1;
      const col = (i % state.cols) + 1;
      const tier = state.cells[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mrz-tile';
      btn.dataset.index = String(i);
      if (tier === null || tier === undefined) {
        btn.classList.add('mrz-tile--empty');
        btn.dataset.empty = '1';
        btn.setAttribute('aria-label', `第 ${row} 行第 ${col} 列，空格`);
        if (state.selected >= 0) btn.classList.add('is-open');
      } else {
        const spec = tierAt(chain, tier);
        const selected = state.selected === i;
        btn.classList.add('mrz-tile--item');
        btn.dataset.tier = String(tier);
        btn.style.setProperty('--tile', spec?.color ?? '#888888');
        btn.style.setProperty('--tile-soft', spec?.soft ?? '#eeeeee');
        btn.classList.toggle('is-selected', selected);
        if (selected) btn.setAttribute('aria-pressed', 'true');
        if (!selected && selectedTier !== null && selectedTier >= 0 && canMerge(chain, selectedTier, tier)) {
          btn.classList.add('is-match');
        }
        if (i === mergedIndex) btn.classList.add('is-merged');
        if (i === newIndex) btn.classList.add('is-new');
        btn.setAttribute('aria-label', `第 ${row} 行第 ${col} 列，${spec?.name ?? '原料'}，第 ${tier + 1} 阶`);
        const glyph = document.createElement('span');
        glyph.className = 'mrz-tile__glyph';
        glyph.textContent = spec?.glyph ?? '?';
        glyph.setAttribute('aria-hidden', 'true');
        const name = document.createElement('span');
        name.className = 'mrz-tile__name';
        name.textContent = spec?.name ?? '';
        btn.append(glyph, name);
      }
      frag.appendChild(btn);
    }
    boardEl.textContent = '';
    boardEl.appendChild(frag);
    const counts = mergeRushCounts(state);
    lastBoardSig = boardSignature(counts);
    if (keepFocus && focusIdx !== null) {
      const again = boardEl.querySelector<HTMLElement>(`[data-index="${focusIdx}"]`);
      again?.focus({ preventScroll: true });
    }
  }

  // ---------- HUD / live ----------

  function syncLive(): void {
    const ratio = Math.max(0, Math.min(1, state.timeLeftMs / state.durationMs));
    const clock = fmtClock(state.timeLeftMs);
    if (clock !== lastClock) {
      lastClock = clock;
      setText(timeEl, clock);
      timeEl.title = `${durationSpec.name} · 剩余 ${clock}`;
    }
    clockFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    clockBar?.classList.toggle('is-urgent', state.status === 'playing' && state.timeLeftMs <= 10000);
    clockBar?.classList.toggle('is-low', state.status === 'playing' && state.timeLeftMs <= 5000);
    const spawnPct = state.status === 'playing' ? Math.max(0, Math.min(100, (state.spawnProgressMs / state.spawnMs) * 100)) : 0;
    spawnFill.style.width = `${spawnPct.toFixed(1)}%`;
    spawnBar.setAttribute('aria-valuenow', String(Math.round(spawnPct)));
    stageEl.dataset.status = state.status;
    stageEl.dataset.timeLeftMs = String(Math.round(state.timeLeftMs));
    stageEl.dataset.spawnProgressMs = String(Math.round(state.spawnProgressMs));
    const sig = `${state.status}|${Math.round(state.timeLeftMs)}|${state.selected}|${state.spawnMs}`;
    if (sig !== lastLiveSig) {
      lastLiveSig = sig;
      boardEl.classList.toggle('has-selection', state.selected >= 0);
    }
  }

  function syncHud(): void {
    const counts = mergeRushCounts(state);
    const complete = isOrderComplete(state.order, counts);
    const top = tierAt(chain, state.maxTier);
    setText(scoreEl, String(state.score));
    setText(ordersEl, String(state.ordersDone));
    setText(streakEl, `x${state.streak}`);
    scoreEl.title = `历史最佳 ${best ? best.score : 0}`;
    const hudSig = `${state.score}|${state.ordersDone}|${state.streak}|${state.selected}|${complete}|${state.maxTier}|${lastEvent}|${lastClock}`;
    if (hudSig !== lastHudSig) {
      lastHudSig = hudSig;
      streakEl.classList.toggle('is-hot', state.streak >= 2);
    }
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.orders = String(state.ordersDone);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.merges = String(state.merges);
    stageEl.dataset.selected = String(state.selected);
    stageEl.dataset.maxTier = String(state.maxTier);
    stageEl.dataset.maxStreak = String(maxStreak);
    stageEl.dataset.order = String(state.order.id);
    stageEl.dataset.orderReady = complete ? '1' : '0';
    stageEl.dataset.topTier = top?.name ?? '';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.modeTag = modeTag;
    syncLive();
  }

  function renderAll(): void {
    const counts = mergeRushCounts(state);
    const bSig = boardSignature(counts);
    if (bSig !== lastBoardSig) renderBoard();
    renderOrder(counts);
    syncHud();
  }

  // ---------- fx ----------

  function burstAt(index: number, preset: 'spark' | 'merge' | 'coin' | 'twinkle' | 'confetti', count: number, colors: readonly string[], power = 1): void {
    fx = burstFx(fx, {
      x: cellX(index),
      y: cellY(index),
      preset,
      count: Math.max(1, count),
      colors,
      power,
    });
  }

  function popAt(x: number, y: number, text: string, tone: 'good' | 'bad' | 'info' | 'gold', lifeMs = 800): void {
    fx = popFx(fx, text, { x, y, tone, lifeMs });
  }

  // ---------- round end ----------

  function finishRound(ev: Extract<MergeRushEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    lastEvent = 'over';
    const prevBest = best ? best.score : 0;
    const record = ev.score > prevBest;
    if (record) {
      best = { score: ev.score, ordersDone: ev.ordersDone, maxStreak, maxTier: ev.maxTier };
      store.save(bestSlot, best);
    }
    const top = tierAt(chain, ev.maxTier);
    sfx.play('over', { delay: 0.12 });
    hapticCue(record ? 'record' : 'success');
    if (record) sfx.play('record', { delay: 0.4 });
    const token = ++roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, record ? 'NEW RECORD' : 'TIME UP');
      setText(
        modalTitle,
        record
          ? '刷新纪录！'
          : ev.ordersDone >= 10
            ? '订单狂潮！'
            : ev.ordersDone >= 4
              ? '手速不错！'
              : '时间到！',
      );
      setText(
        modalText,
        `交付 ${ev.ordersDone} 单 · 合成 ${ev.merges} 次 · 最高连击 x${maxStreak} · 最高阶「${top?.name ?? '—'}」${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best ? best.score : 0));
      syncHud();
      dialog.open();
      stageEl.dataset.modalOpen = '1';
    }, 560);
  }

  // ---------- events ----------

  function handleEvents(events: MergeRushEvent[]): void {
    let structural = false;
    for (const ev of events) {
      lastEvent = ev.type;
      if (ev.type === 'select') {
        sfx.play('select');
        hapticCue('tap');
        structural = true;
      } else if (ev.type === 'deselect') {
        sfx.play('click');
        structural = true;
      } else if (ev.type === 'move') {
        sfx.play('tick', { semitone: 2 });
        hapticCue('tap');
        const spec = tierAt(chain, ev.tier);
        burstAt(ev.to, 'twinkle', 4, [spec?.color ?? '#fff', '#ffffff'], 0.7);
        structural = true;
      } else if (ev.type === 'merge') {
        const spec = tierAt(chain, ev.newTier);
        const colors = [spec?.color ?? '#f59e0b', spec?.soft ?? '#ffffff', '#ffffff'];
        mergedIndex = ev.to;
        burstAt(ev.to, 'merge', 12, colors, 1.02);
        popAt(cellX(ev.to), cellY(ev.to) - 7, `+${ev.points}`, 'gold', 720);
        const topTier = ev.newTier >= chain.tiers.length - 1;
        sfx.play(topTier ? 'record' : 'match', { semitone: Math.min(8, ev.newTier) });
        hapticCue(topTier || ev.newTier >= 4 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        structural = true;
      } else if (ev.type === 'spawn') {
        newIndex = ev.index;
        const spec = tierAt(chain, ev.tier);
        burstAt(ev.index, 'twinkle', 4, [spec?.color ?? '#fff', '#ffffff'], 0.55);
        structural = true;
      } else if (ev.type === 'deliver') {
        maxStreak = Math.max(maxStreak, ev.streak);
        mergedIndex = -1;
        burstAt(Math.floor(state.cells.length / 2), 'confetti', 16, ['#f472b6', '#fbbf24', '#34d399', '#60a5fa', '#ffffff'], 1.08);
        popAt(42, 22, `+${ev.points}`, 'gold', 920);
        popAt(62, 36, `+${fmtSeconds(ev.bonusMs)} 秒`, 'good', 920);
        sfx.play('success');
        sfx.play('coin', { delay: 0.12, semitone: Math.min(8, ev.streak) });
        hapticCue(ev.streak >= 2 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        pulseClass(timeEl, 'is-bumped');
        orderCard.classList.remove('is-delivered');
        void orderCard.offsetWidth;
        orderCard.classList.add('is-delivered');
        chrome.toast(
          ev.streak >= 2
            ? `连击 x${ev.streak}！订单完成 +${ev.points} 分 · 加时 ${fmtSeconds(ev.bonusMs)} 秒`
            : `订单完成 +${ev.points} 分 · 加时 ${fmtSeconds(ev.bonusMs)} 秒`,
          1600,
        );
        structural = true;
      } else if (ev.type === 'over') {
        structural = true;
        finishRound(ev);
      }
    }
    if (mergedIndex >= 0 || newIndex >= 0) {
      if (popTimer !== undefined) window.clearTimeout(popTimer);
      popTimer = window.setTimeout(() => {
        popTimer = undefined;
        newIndex = -1;
        mergedIndex = -1;
      }, 320);
    }
    if (structural) renderAll();
  }

  // ---------- actions ----------

  function tapCell(index: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchMergeRush(state, { type: 'tap', index });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    if (res.events.length === 0) renderAll();
  }

  function deselect(): void {
    if (state.selected < 0) return;
    const res = dispatchMergeRush(state, { type: 'deselect' });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
  }

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('.mrz-tile');
    if (!target || !boardEl.contains(target)) return;
    const index = Number(target.dataset.index);
    if (!Number.isInteger(index)) return;
    tapCell(index);
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (k === 'Escape') deselect();
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- lifecycle ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    if (popTimer !== undefined) window.clearTimeout(popTimer);
    popTimer = undefined;
    newIndex = -1;
    mergedIndex = -1;
    dialog.close();
    state = createStateMergeRush(newSeed(), cfg);
    maxStreak = 0;
    lastEvent = 'ready';
    lastBoardSig = '';
    lastOrderSig = '';
    lastHudSig = '';
    lastClock = '';
    lastLiveSig = '';
    orderCard.classList.remove('is-delivered', 'is-ready');
    fx = createFxState(17, reduced ? 0 : 1);
    fxRenderer.clear();
    applyFxShake(arenaEl, fx);
    stageEl.dataset.modalOpen = '0';
    renderAll();
    chrome.toast(`${modeTag} · 凑单加时冲高分`, 1600);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status === 'playing' && !dialog.isOpen) {
          const res = tickMergeRush(state, dtMs);
          if (res.state !== state) {
            state = res.state;
            if (res.events.length > 0) handleEvents(res.events);
          }
        }
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(arenaEl, fx);
        syncLive();
      },
      render: () => {},
      onError: (error) => console.error('[merge-rush] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}