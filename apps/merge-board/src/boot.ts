import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { burstFx, createFxState, popFx, shakeFx, stepFx, type FxState } from '@games/fx';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  FxDomRenderer,
  applyFxShake,
  announce,
  ensureLiveRegion,
  hapticCue,
  newSeed,
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import {
  MERGE_BOARD_PACES,
  MERGE_BOARD_PRODUCERS,
  MERGE_BOARD_SIZES,
  MERGE_BOARD_SPAWN_COST,
  createStateMergeBoard,
  dispatchMergeBoard,
  mergeBoardChain,
  mergeBoardCounts,
  mergeBoardUnlockCost,
  tickMergeBoard,
  type ConfigMergeBoard,
  type MergeBoardEvent,
  type MergeBoardPace,
  type MergeBoardProducer,
  type MergeBoardSize,
  type StateMergeBoard,
} from '@games/kernel-merge-board';
import {
  canMerge,
  isOrderComplete,
  orderProgress,
  tierAt,
  type MergeChain,
  type MergeTier,
} from '@games/merge';

export interface GameMergeBoardOptions {
  board?: MergeBoardSize;
  producer?: MergeBoardProducer;
  orders?: MergeBoardPace;
}

export interface BootMergeBoardConfig {
  brand: BrandConfig;
  game?: GameMergeBoardOptions;
}

interface BestRecord {
  score: number;
  ordersDone: number;
  maxTier: number;
}

const LOCK_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/><circle cx="12" cy="15.2" r="1.7" fill="var(--surface)"/><rect x="11.1" y="15.6" width="1.8" height="3" rx="0.9" fill="var(--surface)"/></svg>';

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.floor(o.score),
    ordersDone: typeof o.ordersDone === 'number' && Number.isFinite(o.ordersDone) ? Math.max(0, Math.floor(o.ordersDone)) : 0,
    maxTier: typeof o.maxTier === 'number' && Number.isFinite(o.maxTier) ? Math.max(0, Math.floor(o.maxTier)) : 0,
  };
}

export function bootMergeBoard({ brand, game }: BootMergeBoardConfig): void {
  const initial = createStateMergeBoard(newSeed(), game);
  const cfg: ConfigMergeBoard = initial.config;
  const chain0: MergeChain = mergeBoardChain(initial);
  const boardSpec = MERGE_BOARD_SIZES[cfg.board];
  const paceSpec = MERGE_BOARD_PACES[cfg.orders];
  const producerSpec = MERGE_BOARD_PRODUCERS[cfg.producer];
  const modeTag = `${paceSpec.name} · ${boardSpec.name}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `merge-board:best:${cfg.board}:${cfg.producer}:${cfg.orders}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));
  let bestAtStart = best ? best.score : 0;
  let announcedRecord = false;

  const stageEl = $('#stage');
  const arenaEl = $('#arena');
  const boardEl = $('#board');
  const fxLayer = $('#fx-layer');
  const scoreEl = $('#score');
  const coinsEl = $('#coins');
  const ordersEl = $('#orders');
  const topTierEl = $('#top-tier');
  const orderCard = $('#order-card');
  const orderAvatar = $('#order-avatar');
  const orderEyebrow = $('#order-eyebrow');
  const orderReward = $('#order-reward');
  const orderItems = $('#order-items');
  const btnDeliver = $<HTMLButtonElement>('#btn-deliver');
  const btnSpawn = $<HTMLButtonElement>('#btn-spawn');
  const spawnGlyph = $('#spawn-glyph');
  const spawnLabel = $('#spawn-label');
  const energyText = $('#energy-text');
  const energyBar = $('#energy-bar');
  const energyFill = $('#energy-fill');
  const energyHint = $('#energy-hint');

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (state.selected < 0) return false;
        deselect();
        return true;
      },
    },
  });

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(11, reduced ? 0 : 1);
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  let state: StateMergeBoard = initial;
  let chain: MergeChain = chain0;
  let lastEvent = 'ready';
  let lastBoardSig = '';
  let lastOrderSig = '';
  let lastHint = '';
  let lastLiveSig = '';
  let popTimer: number | undefined;
  let newIndex = -1;
  let mergedIndex = -1;

  // ---------- helpers ----------

  function cellX(index: number): number {
    const col = index % state.cols;
    return ((col + 0.5) / state.cols) * 100;
  }

  function cellY(index: number): number {
    const row = Math.floor(index / state.cols);
    return ((row + 0.5) / state.rows) * 100;
  }

  function fullTier(tier: number): MergeTier | null {
    return tierAt(chain, tier);
  }

  // ---------- static setup ----------

  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.producer = producerSpec.name;
  stageEl.dataset.board = cfg.board;
  stageEl.dataset.orders = cfg.orders;
  boardEl.style.setProperty('--cols', String(state.cols));
  boardEl.style.setProperty('--rows', String(state.rows));
  boardEl.style.setProperty('--ratio', String(state.cols / state.rows));
  boardEl.dataset.cols = String(state.cols);
  boardEl.dataset.rows = String(state.rows);
  spawnLabel.textContent = chain.producer;
  spawnGlyph.textContent = chain.producerGlyph;
  orderAvatar.textContent = chain.producerGlyph;
  orderAvatar.title = `${producerSpec.name} · ${chain.producer}`;
  energyText.parentElement?.setAttribute('aria-label', '能量');

  // ---------- order ----------

  function renderOrder(counts: readonly number[]): void {
    const order = state.order;
    const prompts = orderProgress(order, counts);
    const complete = isOrderComplete(order, counts);
    const sig = `${order.id}:${order.reward}:${prompts.map((p) => `${p.tier}-${p.have}-${p.need}`).join(',')}`;
    if (sig === lastOrderSig) return;
    lastOrderSig = sig;
    setText(orderEyebrow, `订单 #${order.id}`);
    orderReward.innerHTML = `<i class="mrb-coin" aria-hidden="true"></i>+${order.reward}`;
    orderItems.textContent = '';
    for (const prompt of prompts) {
      const tier = fullTier(prompt.tier);
      if (!tier) continue;
      const chip = document.createElement('div');
      chip.className = `mrb-chip${prompt.met ? ' is-met' : ''}`;
      chip.dataset.tier = String(prompt.tier);
      const glyph = document.createElement('span');
      glyph.className = 'mrb-chip__glyph';
      glyph.textContent = tier.glyph;
      glyph.style.setProperty('--tile', tier.color);
      glyph.style.setProperty('--tile-soft', tier.soft);
      glyph.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('span');
      meta.className = 'mrb-chip__meta';
      const name = document.createElement('b');
      name.textContent = tier.name;
      const prog = document.createElement('span');
      prog.textContent = `${prompt.have}/${prompt.need}`;
      meta.append(name, prog);
      chip.append(glyph, meta);
      orderItems.appendChild(chip);
    }
    orderCard.classList.toggle('is-ready', complete);
    btnDeliver.disabled = !complete;
    btnDeliver.textContent = complete ? `交付 +${order.reward}` : '待凑齐';
    btnDeliver.setAttribute('aria-label', complete ? `交付订单 ${order.id}，获得 ${order.reward} 金币` : '订单尚未凑齐');
  }

  // ---------- board ----------

  function renderBoard(): void {
    const active = document.activeElement as HTMLElement | null;
    const focusIdx = active && boardEl.contains(active) ? active.dataset.index ?? null : null;
    const keepFocus = focusIdx !== null && active?.matches(':focus-visible') === true;
    const counts = mergeBoardCounts(state);
    const selectedTier = state.selected >= 0 ? state.cells[state.selected] ?? null : null;
    const cost = mergeBoardUnlockCost(state);
    const frag = document.createDocumentFragment();

    for (let i = 0; i < state.cells.length; i++) {
      const row = Math.floor(i / state.cols) + 1;
      const col = (i % state.cols) + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mrb-tile';
      btn.dataset.index = String(i);
      if (state.locked[i]) {
        btn.classList.add('mrb-tile--locked');
        if (state.coins >= cost) btn.classList.add('is-affordable');
        btn.dataset.locked = '1';
        btn.dataset.cost = String(cost);
        btn.setAttribute('aria-label', `第 ${row} 行第 ${col} 列，未解锁，需要 ${cost} 金币`);
        const lock = document.createElement('span');
        lock.className = 'mrb-tile__lock';
        lock.innerHTML = LOCK_SVG;
        const price = document.createElement('span');
        price.className = 'mrb-tile__cost';
        price.innerHTML = `<i class="mrb-coin" aria-hidden="true"></i>${cost}`;
        btn.append(lock, price);
      } else {
        const tier = state.cells[i];
        if (tier === null || tier === undefined) {
          btn.classList.add('mrb-tile--empty');
          btn.dataset.empty = '1';
          btn.setAttribute('aria-label', `第 ${row} 行第 ${col} 列，空格`);
          if (state.selected >= 0) btn.classList.add('is-open');
        } else {
          const spec = fullTier(tier);
          const selected = state.selected === i;
          btn.classList.add('mrb-tile--item');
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
          btn.setAttribute('aria-label', `第 ${row} 行第 ${col} 列，${spec?.name ?? '物品'}，第 ${tier + 1} 阶`);
          const glyph = document.createElement('span');
          glyph.className = 'mrb-tile__glyph';
          glyph.textContent = spec?.glyph ?? '?';
          glyph.setAttribute('aria-hidden', 'true');
          const name = document.createElement('span');
          name.className = 'mrb-tile__name';
          name.textContent = spec?.name ?? '';
          btn.append(glyph, name);
        }
      }
      frag.appendChild(btn);
    }
    boardEl.textContent = '';
    boardEl.appendChild(frag);
    lastBoardSig = boardSignature(counts);
    if (keepFocus && focusIdx !== null) {
      const again = boardEl.querySelector<HTMLElement>(`[data-index="${focusIdx}"]`);
      again?.focus({ preventScroll: true });
    }
  }

  function boardSignature(counts?: readonly number[]): string {
    const c = counts ?? mergeBoardCounts(state);
    return `${state.cells.join('.')}|${state.locked.map((l) => (l ? 1 : 0)).join('')}|${state.selected}|${state.coins >= mergeBoardUnlockCost(state) ? 1 : 0}|${c.join(',')}`;
  }

  // ---------- HUD / live ----------

  function syncLive(): void {
    const pct = state.energy >= state.maxEnergy ? 100 : Math.max(0, Math.min(100, (state.energyProgressMs / state.energyRegenMs) * 100));
    const pctText = pct.toFixed(1);
    setText(energyText, `${state.energy}/${state.maxEnergy}`);
    energyFill.style.width = `${pctText}%`;
    energyBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    let hint: string;
    if (state.energy >= state.maxEnergy) {
      hint = '能量已满';
    } else {
      const sec = Math.max(0, Math.ceil((state.energyRegenMs - state.energyProgressMs) / 1000));
      hint = sec <= 1 ? '马上恢复 1 点' : `${sec} 秒后恢复 1 点`;
    }
    if (hint !== lastHint) {
      lastHint = hint;
      setText(energyHint, hint);
    }
    stageEl.dataset.energy = String(state.energy);
    stageEl.dataset.energyProgress = String(Math.round(state.energyProgressMs));
    const sig = `${state.energy}|${Math.floor(pct)}|${hint}|${state.coins}|${state.selected}`;
    if (sig !== lastLiveSig) {
      lastLiveSig = sig;
      btnSpawn.classList.toggle('is-dim', state.energy < MERGE_BOARD_SPAWN_COST);
      btnSpawn.setAttribute('aria-disabled', state.energy < MERGE_BOARD_SPAWN_COST ? 'true' : 'false');
      boardEl.classList.toggle('has-selection', state.selected >= 0);
    }
  }

  function syncHud(): void {
    const counts = mergeBoardCounts(state);
    const complete = isOrderComplete(state.order, counts);
    setText(scoreEl, String(state.score));
    setText(coinsEl, String(state.coins));
    setText(ordersEl, String(state.ordersDone));
    const top = fullTier(state.maxTier);
    setText(topTierEl, top ? top.name : '—');
    scoreEl.title = `历史最佳 ${best ? best.score : 0}`;
    stageEl.dataset.status = state.status;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.orders = String(state.ordersDone);
    stageEl.dataset.merges = String(state.merges);
    stageEl.dataset.selected = String(state.selected);
    stageEl.dataset.maxTier = String(state.maxTier);
    stageEl.dataset.order = String(state.order.id);
    stageEl.dataset.orderReady = complete ? '1' : '0';
    stageEl.dataset.unlockedExtra = String(state.unlockedExtra);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.modeTag = modeTag;
    syncLive();
  }

  function renderAll(): void {
    const counts = mergeBoardCounts(state);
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

  function popAt(x: number, y: number, text: string, tone: 'good' | 'bad' | 'info' | 'gold', lifeMs = 760): void {
    fx = popFx(fx, text, { x, y, tone, lifeMs });
  }

  // ---------- records ----------

  function maybeRecord(): void {
    const prev = best ? best.score : 0;
    if (state.score <= prev) return;
    best = { score: state.score, ordersDone: state.ordersDone, maxTier: state.maxTier };
    store.save(bestSlot, best);
    if (!announcedRecord && bestAtStart > 0 && state.score > bestAtStart) {
      announcedRecord = true;
      sfx.play('record');
      chrome.toast(`新纪录！${state.score} 分`, 1500);
    }
  }

  // ---------- events ----------

  function handleEvents(events: MergeBoardEvent[]): void {
    for (const ev of events) {
      lastEvent = ev.type;
      if (ev.type === 'select') {
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'deselect') {
        sfx.play('click');
      } else if (ev.type === 'move') {
        sfx.play('tick', { semitone: 2 });
        hapticCue('tap');
        const spec = fullTier(ev.tier);
        burstAt(ev.to, 'twinkle', 4, [spec?.color ?? '#fff', '#ffffff'], 0.7);
      } else if (ev.type === 'merge') {
        const spec = fullTier(ev.newTier);
        const colors = [spec?.color ?? '#f59e0b', spec?.soft ?? '#ffffff', '#ffffff'];
        mergedIndex = ev.to;
        burstAt(ev.to, 'merge', 13, colors, 1.05);
        popAt(cellX(ev.to), cellY(ev.to) - 7, `+${ev.points}`, 'gold');
        const topTier = ev.newTier >= chain.tiers.length - 1;
        sfx.play(topTier ? 'record' : 'match', { semitone: Math.min(8, ev.newTier) });
        hapticCue(topTier || ev.newTier >= 4 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        if (topTier) chrome.toast(`合出最高阶「${spec?.name ?? ''}」！`, 1800);
        announce(`合成 ${spec?.name ?? ''}，加 ${ev.points} 分`);
        maybeRecord();
      } else if (ev.type === 'spawn') {
        newIndex = ev.index;
        const spec = fullTier(ev.tier);
        burstAt(ev.index, 'twinkle', 5, [spec?.color ?? '#fff', '#ffffff'], 0.65);
        sfx.play('tick', { semitone: 5 });
        hapticCue('tap');
      } else if (ev.type === 'unlock') {
        burstAt(ev.index, 'coin', 14, ['#fbbf24', '#fde68a', '#ffffff'], 1.05);
        popAt(cellX(ev.index), cellY(ev.index) - 8, '开格！', 'gold');
        sfx.play('gold');
        hapticCue('success');
        pulseClass(coinsEl, 'is-bumped');
        fx = shakeFx(fx, 1.3, 130);
        chrome.toast(`已开启新格位，花费 ${ev.cost} 金币`, 1400);
      } else if (ev.type === 'deliver') {
        burstAt(Math.floor(state.cells.length / 2), 'confetti', 18, ['#fbbf24', chain.tiers[chain.tiers.length - 1]?.color ?? '#f472b6', '#34d399', '#60a5fa', '#ffffff'], 1.1);
        popAt(50, 38, `+${ev.reward} 金币`, 'gold', 900);
        sfx.play('success');
        sfx.play('coin', { delay: 0.12 });
        hapticCue('success');
        pulseClass(coinsEl, 'is-bumped');
        pulseClass(scoreEl, 'is-bumped');
        orderCard.classList.remove('is-delivered');
        void orderCard.offsetWidth;
        orderCard.classList.add('is-delivered');
        chrome.toast(`订单 #${ev.orderId} 完成！+${ev.reward} 金币 · 新订单来了`, 1700);
        announce(`订单 #${ev.orderId} 完成，加 ${ev.reward} 金币`);
        maybeRecord();
      } else if (ev.type === 'energy') {
        pulseClass(energyText, 'is-bumped');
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
  }

  // ---------- actions ----------

  function spawn(): void {
    if (state.status !== 'playing') return;
    if (state.energy < MERGE_BOARD_SPAWN_COST) {
      sfx.play('fail');
      hapticCue('fail');
      chrome.toast('能量不足，稍等几秒就会恢复', 1200);
      return;
    }
    const empty = state.cells.some((c, i) => c === null && !state.locked[i]);
    if (!empty) {
      sfx.play('fail');
      hapticCue('fail');
      fx = shakeFx(fx, 1.6, 140);
      chrome.toast('棋盘满了，先合成一对或开个新格吧', 1500);
      return;
    }
    sfx.unlock();
    const res = dispatchMergeBoard(state, { type: 'spawn' });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    renderAll();
  }

  function deliver(): void {
    if (state.status !== 'playing') return;
    const counts = mergeBoardCounts(state);
    if (!isOrderComplete(state.order, counts)) {
      sfx.play('fail');
      hapticCue('fail');
      fx = shakeFx(fx, 1.4, 130);
      chrome.toast('订单还没凑齐，看看缺哪一件', 1300);
      return;
    }
    sfx.unlock();
    const res = dispatchMergeBoard(state, { type: 'deliver' });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    renderAll();
  }

  function deselect(): void {
    if (state.selected < 0) return;
    const res = dispatchMergeBoard(state, { type: 'deselect' });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    renderAll();
  }

  function tapCell(index: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (state.locked[index]) {
      const cost = mergeBoardUnlockCost(state);
      if (state.coins < cost) {
        sfx.play('fail');
        hapticCue('fail');
        fx = shakeFx(fx, 1.5, 130);
        chrome.toast(`开格需要 ${cost} 金币，还差 ${cost - state.coins}`, 1400);
        return;
      }
      const res = dispatchMergeBoard(state, { type: 'unlock', index });
      if (res.state === state) return;
      state = res.state;
      handleEvents(res.events);
      renderAll();
      return;
    }
    const res = dispatchMergeBoard(state, { type: 'tap', index });
    if (res.state === state && res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
    renderAll();
  }

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('.mrb-tile');
    if (!target || !boardEl.contains(target)) return;
    const index = Number(target.dataset.index);
    if (!Number.isInteger(index)) return;
    tapCell(index);
  });

  btnSpawn.addEventListener('click', () => spawn());
  btnDeliver.addEventListener('click', () => deliver());

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (k === 'e' || k === 'E') {
      e.preventDefault();
      if (!e.repeat) spawn();
    } else if (k === 'd' || k === 'D') {
      e.preventDefault();
      if (!e.repeat) deliver();
    } else if (k === 'Escape') {
      deselect();
    }
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- lifecycle ----------

  function newGame(): void {
    if (popTimer !== undefined) window.clearTimeout(popTimer);
    popTimer = undefined;
    newIndex = -1;
    mergedIndex = -1;
    state = createStateMergeBoard(newSeed(), cfg);
    chain = mergeBoardChain(state);
    bestAtStart = best ? best.score : 0;
    announcedRecord = false;
    lastEvent = 'ready';
    lastBoardSig = '';
    lastOrderSig = '';
    lastLiveSig = '';
    lastHint = '';
    orderCard.classList.remove('is-delivered', 'is-ready');
    fx = createFxState(11, reduced ? 0 : 1);
    fxRenderer.clear();
    applyFxShake(arenaEl, fx);
    renderAll();
    chrome.toast(`${modeTag} · ${chain.name}工坊开局`, 1600);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status === 'playing') {
          const res = tickMergeBoard(state, dtMs);
          if (res.state !== state) {
            state = res.state;
            if (res.events.length > 0) {
              handleEvents(res.events);
              syncHud();
            }
          }
        }
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(arenaEl, fx);
        syncLive();
      },
      render: () => {},
      onError: (error) => console.error('[merge-board] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  ensureLiveRegion();
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}