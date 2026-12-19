import { SaveStore } from '@games/core';
import { collectIdle, formatIdle, type IdleState } from '@games/idle';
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
  CAFE_ENDLESS_MISS_LIMIT,
  CAFE_IDLE,
  CAFE_INGREDIENT_LABEL,
  cafePassiveRate,
  cafeRecipe,
  cafeUpgradeCost,
  createStateCafe,
  dispatchCafe,
  normalizeConfigCafe,
  tickCafe,
  type CafeEvent,
  type CafeIngredient,
  type CafeMode,
  type CafePace,
  type ConfigCafe,
  type StateCafe,
} from '@games/kernel-cafe';

export interface GameCafeOptions {
  pace?: CafePace;
  mode?: CafeMode;
}

export interface BootCafeConfig {
  brand: BrandConfig;
  game?: GameCafeOptions;
}

interface CafeBest {
  served: number;
  coins: number;
  bestCombo: number;
}

const PACE_LABEL: Record<CafePace, string> = { relaxed: '舒缓', rush: '高峰' };
const MODE_LABEL: Record<CafeMode, string> = { timed: '限时 60 秒', endless: '悠闲经营' };

function isValidIdle(v: unknown): v is IdleState {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return ['level', 'balance', 'totalEarned', 'clicks', 'lastAt'].every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]) && (o[k] as number) >= 0);
}

function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function rateText(rate: number): string {
  return rate < 10 ? rate.toFixed(1).replace(/\.0$/, '') : String(Math.floor(rate));
}

export function bootCafe({ brand, game }: BootCafeConfig): void {
  const cfg: ConfigCafe = normalizeConfigCafe(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const walletSlot = 'sim-cafe:wallet';
  const bestSlot = `sim-cafe:best:${cfg.pace}:${cfg.mode}`;

  const loadedBest = store.load<unknown>(bestSlot, null);
  let best: CafeBest = { served: 0, coins: 0, bestCombo: 0 };
  if (loadedBest && typeof loadedBest === 'object') {
    const b = loadedBest as Record<string, unknown>;
    best = {
      served: typeof b.served === 'number' && Number.isFinite(b.served) ? Math.max(0, Math.floor(b.served)) : 0,
      coins: typeof b.coins === 'number' && Number.isFinite(b.coins) ? Math.max(0, b.coins) : 0,
      bestCombo: typeof b.bestCombo === 'number' && Number.isFinite(b.bestCombo) ? Math.max(0, Math.floor(b.bestCombo)) : 0,
    };
  }
  // Wallet + offline take-away income come from @games/idle.
  const bootNow = Date.now();
  const rawWallet = store.load<unknown>(walletSlot, null);
  let restoredWallet: IdleState | null = null;
  let offlineEarned = 0;
  let offlineCapped = false;
  if (isValidIdle(rawWallet)) {
    const collected = collectIdle(rawWallet, CAFE_IDLE, bootNow);
    restoredWallet = collected.state;
    offlineEarned = collected.earned;
    offlineCapped = collected.capped;
  }

  let state: StateCafe = createStateCafe(newSeed(), cfg, restoredWallet, bootNow);

  const orderCard = $('#order-card');
  const orderAvatar = $('#order-avatar');
  const orderName = $('#order-name');
  const orderSteps = $('#order-steps');
  const orderQueueTag = $('#order-queue-tag');
  const queueList = $('#queue-list');
  const ingredientsEl = $('#ingredients');
  const idleRateEl = $('#idle-rate');
  const upgradeBtn = $<HTMLButtonElement>('#btn-upgrade');
  const patienceEl = $('#patience');
  const patienceBar = $('#patience-bar');
  const statCoinsEl = $('#st-coins');
  const statServedEl = $('#st-served');
  const statComboEl = $('#st-combo');
  const statTimeEl = $('#st-time');
  const statClockLabelEl = $('#st-clock-label');
  const statusEl = $('#cafe-status');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalServed = $('#modal-served');
  const modalCoins = $('#modal-coins');
  const modalCombo = $('#modal-combo');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let rafId: number | null = null;
  let lastFrame = 0;
  let overTimer: number | undefined;
  let overToken = 0;
  let flashTimer: number | undefined;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onVisibility: (visible) => {
        if (!visible) {
          persistWallet();
        } else {
          resumeIdle();
          lastFrame = 0;
          schedule();
        }
      },
      onResume: () => {
        resumeIdle();
        lastFrame = 0;
        schedule();
      },
    },
  });

  function persistWallet(): void {
    const t = Date.now();
    state = { ...state, idle: { ...state.idle, lastAt: t } };
    store.save(walletSlot, state.idle);
  }

  function resumeIdle(): void {
    if (state.status !== 'playing') return;
    const now = Date.now();
    const collected = collectIdle(state.idle, CAFE_IDLE, now);
    state = { ...state, idle: collected.state };
    if (collected.earned >= 1) {
      chrome.toast(`外带窗口攒了 ${formatIdle(collected.earned)} 金币${collected.capped ? '（已达离线上限）' : ''}`, 2000);
      renderOrder();
      updateHud();
    }
  }

  function updatePatience(): void {
    if (!state.active) {
      patienceBar.style.width = '0%';
      patienceEl.setAttribute('aria-valuenow', '0');
      patienceEl.classList.remove('is-low');
      return;
    }
    const ratio = Math.max(0, Math.min(1, state.active.order.patienceMs / state.active.order.maxPatienceMs));
    patienceBar.style.width = `${(ratio * 100).toFixed(1)}%`;
    patienceEl.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    patienceEl.classList.toggle('is-low', ratio < 0.3);
  }

  function renderQueue(): void {
    queueList.replaceChildren();
    if (state.queue.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'queue-empty';
      empty.textContent = '暂无';
      queueList.append(empty);
      return;
    }
    for (const order of state.queue) {
      const chip = document.createElement('span');
      chip.className = 'queue-chip';
      chip.textContent = `#${order.id} ${cafeRecipe(order.recipe).name}`;
      queueList.append(chip);
    }
  }

  function renderUpgrade(): void {
    const cost = cafeUpgradeCost(state);
    setText(idleRateEl, `Lv.${state.idle.level} · +${rateText(cafePassiveRate(state))}/秒`);
    upgradeBtn.textContent = `升级咖啡机 · ${cost}`;
    upgradeBtn.disabled = state.status !== 'playing' || state.idle.balance < cost;
  }

  function renderOrder(): void {
    const active = state.active;
    orderCard.classList.toggle('is-idle', !active);
    ingredientsEl.classList.toggle('is-waiting', !active);
    if (!active) {
      orderCard.dataset.recipe = '';
      setText(orderAvatar, '…');
      setText(orderName, '等待客人…');
      orderSteps.replaceChildren();
      setText(orderQueueTag, '');
      renderQueue();
      renderUpgrade();
      updatePatience();
      return;
    }
    const recipe = cafeRecipe(active.order.recipe);
    orderCard.dataset.recipe = recipe.id;
    setText(orderAvatar, Array.from(recipe.name)[0] ?? '客');
    setText(orderName, `${recipe.name} · 客人订单`);
    setText(orderQueueTag, state.queue.length > 0 ? `+${state.queue.length} 位等候` : '');
    orderSteps.replaceChildren();
    recipe.steps.forEach((ing, i) => {
      const span = document.createElement('span');
      span.className = `step${i < active.step ? ' is-done' : i === active.step ? ' is-next' : ''}`;
      span.dataset.step = String(i);
      span.dataset.ingredient = ing;
      span.textContent = CAFE_INGREDIENT_LABEL[ing];
      orderSteps.append(span);
    });
    renderQueue();
    renderUpgrade();
    updatePatience();
  }

  function updateHud(): void {
    setText(statCoinsEl, formatIdle(state.idle.balance));
    setText(statServedEl, String(state.served));
    setText(statComboEl, `×${state.combo}`);
    if (cfg.mode === 'timed') {
      setText(statClockLabelEl, '时间');
      setText(statTimeEl, formatTime(state.timeLeftMs));
    } else {
      setText(statClockLabelEl, '失误');
      setText(statTimeEl, `${state.missed}/${CAFE_ENDLESS_MISS_LIMIT}`);
    }
  }

  function flashCard(cls: string): void {
    orderCard.classList.remove('is-served', 'is-wrong');
    void orderCard.offsetWidth;
    orderCard.classList.add(cls);
    if (flashTimer !== undefined) window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      flashTimer = undefined;
      orderCard.classList.remove('is-served', 'is-wrong');
    }, 460);
  }

  function showOverModal(ev: Extract<CafeEvent, { type: 'over' }>, record: boolean): void {
    setText(modalEyebrow, cfg.mode === 'timed' ? 'CLOSING TIME' : 'SHIFT OVER');
    setText(modalTitle, record ? '新纪录 · 打烊啦' : '打烊啦');
    setText(
      modalText,
      `${PACE_LABEL[cfg.pace]}节奏 · ${MODE_LABEL[cfg.mode]} · 出餐 ${ev.served} 杯${ev.reason === 'missed' ? ' · 失误满 3 次' : ''}${record ? ' · 新纪录！' : ''}`,
    );
    setText(modalServed, String(ev.served));
    setText(modalCoins, formatIdle(ev.coins));
    setText(modalCombo, `×${ev.bestCombo}`);
    dialog.open();
    sfx.play(record ? 'record' : 'success');
    hapticCue(record ? 'combo' : 'success');
  }

  function handleOver(ev: Extract<CafeEvent, { type: 'over' }>): void {
    persistWallet();
    const record =
      ev.served > best.served || (ev.served === best.served && (ev.coins > best.coins || (ev.coins === best.coins && ev.bestCombo > best.bestCombo)));
    if (ev.served > best.served || ev.coins > best.coins || ev.bestCombo > best.bestCombo) {
      best = {
        served: Math.max(best.served, ev.served),
        coins: Math.max(best.coins, Math.round(ev.coins * 100) / 100),
        bestCombo: Math.max(best.bestCombo, ev.bestCombo),
      };
      store.save(bestSlot, best);
    }
    overToken += 1;
    const token = overToken;
    if (overTimer !== undefined) window.clearTimeout(overTimer);
    overTimer = window.setTimeout(() => {
      overTimer = undefined;
      if (token !== overToken) return;
      showOverModal(ev, record);
    }, 560);
  }

  function handleEvents(events: CafeEvent[]): void {
    if (events.length === 0) return;
    let needOrder = false;
    let overSeen = false;
    for (const ev of events) {
      if (ev.type === 'spawn') {
        sfx.play('spawn');
        setText(statusEl, '新客人进店了');
        needOrder = true;
      } else if (ev.type === 'step') {
        sfx.play('pour');
        hapticCue('tap');
        setText(statusEl, `调入${CAFE_INGREDIENT_LABEL[ev.ingredient]}（${ev.step}/${ev.steps}）`);
        needOrder = true;
      } else if (ev.type === 'served') {
        const recipe = cafeRecipe(ev.recipe);
        sfx.play('success');
        hapticCue(ev.combo >= 3 ? 'combo' : 'success');
        pulseClass(statCoinsEl, 'is-bumped');
        flashCard('is-served');
        chrome.toast(`+${ev.tip} 金币 · ${recipe.name}${ev.combo > 1 ? ` · 连击 ×${ev.combo}` : ''}`, 1300);
        setText(statusEl, `出餐：${recipe.name} +${ev.tip} 金币`);
        needOrder = true;
      } else if (ev.type === 'wrong') {
        sfx.play('mismatch');
        hapticCue('fail');
        flashCard('is-wrong');
        setText(statusEl, `原料不对：应该先放${CAFE_INGREDIENT_LABEL[ev.expected]}`);
        needOrder = true;
      } else if (ev.type === 'missed') {
        sfx.play('fail');
        setText(statusEl, '客人等不及走了…');
        needOrder = true;
      } else if (ev.type === 'upgraded') {
        sfx.play('gold');
        hapticCue('success');
        chrome.toast(`咖啡机升到 Lv.${ev.level} · 外带 +${rateText(cafePassiveRate(state))}/秒`, 1600);
        setText(statusEl, `咖啡机升级 Lv.${ev.level}`);
        needOrder = true;
      } else if (ev.type === 'over') {
        overSeen = true;
        handleOver(ev);
        needOrder = true;
      }
    }
    if (needOrder) renderOrder();
    updateHud();
    updatePatience();
    if (!overSeen) persistWallet();
  }

  function schedule(): void {
    if (rafId !== null || dialog.isOpen || state.status !== 'playing') return;
    rafId = window.requestAnimationFrame(frame);
  }

  function frame(ts: number): void {
    rafId = null;
    if (dialog.isOpen || state.status !== 'playing') return;
    // Always measure with the rAF timestamp: mixing it with performance.now() loses time
    // whenever ts - lastFrame lands just under a frame interval (the sim used to run slow).
    if (lastFrame === 0) lastFrame = ts;
    const dt = Math.max(0, Math.min(400, ts - lastFrame));
    lastFrame = ts;
    if (dt > 0) {
      const res = tickCafe(state, dt);
      state = res.state;
      if (res.events.length > 0) handleEvents(res.events);
      else {
        updateHud();
        updatePatience();
      }
      if (state.status !== 'playing') return;
    }
    schedule();
  }

  function onIngredient(ingredient: CafeIngredient): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (!state.active) {
      setText(statusEl, '等待下一位客人…');
      return;
    }
    const res = dispatchCafe(state, { type: 'add', ingredient });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
  }

  function onUpgrade(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const cost = cafeUpgradeCost(state);
    if (state.idle.balance < cost) {
      sfx.play('bump');
      setText(statusEl, `金币不足：还差 ${Math.ceil(cost - state.idle.balance)}`);
      return;
    }
    const res = dispatchCafe(state, { type: 'upgrade' });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    overToken += 1;
    if (overTimer !== undefined) {
      window.clearTimeout(overTimer);
      overTimer = undefined;
    }
    if (flashTimer !== undefined) {
      window.clearTimeout(flashTimer);
      flashTimer = undefined;
    }
    dialog.close();
    const now = Date.now();
    const keepIdle: IdleState = { ...state.idle, lastAt: now };
    state = createStateCafe(newSeed(), cfg, keepIdle, now);
    orderCard.classList.remove('is-served', 'is-wrong');
    renderOrder();
    updateHud();
    updatePatience();
    setText(statusEl, '按配方顺序点原料');
    chrome.toast(`${PACE_LABEL[cfg.pace]}节奏 · ${MODE_LABEL[cfg.mode]} · Lv.${state.idle.level} 咖啡机`, 1700);
    lastFrame = 0;
    schedule();
  }

  for (const btn of Array.from(ingredientsEl.querySelectorAll<HTMLButtonElement>('.ingredient'))) {
    btn.addEventListener('click', () => onIngredient(btn.dataset.ingredient as CafeIngredient));
  }
  upgradeBtn.addEventListener('click', onUpgrade);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('pagehide', () => persistWallet());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) persistWallet();
  });

  renderOrder();
  updateHud();
  updatePatience();
  setText(statusEl, '按配方顺序点原料');
  if (offlineEarned >= 1) {
    chrome.toast(`外带窗口在你离开时赚了 ${formatIdle(offlineEarned)} 金币${offlineCapped ? '（已达上限）' : ''}`, 2200);
  } else {
    chrome.toast(`${PACE_LABEL[cfg.pace]}节奏 · ${MODE_LABEL[cfg.mode]}`, 1800);
  }
  schedule();
}