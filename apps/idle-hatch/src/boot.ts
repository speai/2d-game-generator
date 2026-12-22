import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  hapticCue,
  newSeed,
  platformStorage,
  ensureLiveRegion,
  type BrandConfig,
} from '@games/ui';
import {
  HATCH_CREATURES,
  HATCH_MODE_LABEL,
  HATCH_POOL_LABEL,
  HATCH_POOL_SHORT,
  HATCH_RARITY_LABEL,
  HATCH_UPGRADE_MAX,
  HATCH_WARMTH_MAX,
  createStateIdleHatch,
  dispatchIdleHatch,
  hatchRate,
  hatchTapPower,
  hatchUpgradeCost,
  normalizeConfigIdleHatch,
  restoreIdleHatch,
  serializeIdleHatch,
  type ActionIdleHatch,
  type CreatureRarity,
  type ResultIdleHatch,
  type StateIdleHatch,
} from '@games/kernel-idle-hatch';

export interface GameIdleHatchOptions {
  pool?: string;
  rarity?: string;
}

export interface BootIdleHatchConfig {
  brand: BrandConfig;
  game?: GameIdleHatchOptions;
}

interface SavedPayload {
  snap?: unknown;
  at?: number;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 100) return String(Math.floor(n));
  const r = Math.round(Math.max(0, n) * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function fmtAway(ms: number): string {
  const m = Math.floor(ms / 60000);
  if (m >= 60) return `${Math.floor(m / 60)} 小时 ${m % 60} 分钟`;
  if (m >= 1) return `${m} 分钟`;
  return `${Math.max(1, Math.round(ms / 1000))} 秒`;
}

export function bootIdleHatch({ brand, game }: BootIdleHatchConfig): void {
  // This template has no game-over dialog, so make sure the shared polite live region exists.
  ensureLiveRegion();
  const cfg = normalizeConfigIdleHatch(game);
  const pool = cfg.pool;
  const rarity = cfg.rarity;
  const creatures = HATCH_CREATURES[pool];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const saveSlot = `idle-hatch:save:${pool}:${rarity}`;

  // ---- restore saved progress (with offline earnings, capped at 8h) ----
  let bootStatus = '轻敲暖蛋，攒满温暖就破壳';
  let restored = false;
  let bootCollected = false;
  let state: StateIdleHatch;
  {
    const raw = store.load<SavedPayload | null>(saveSlot, null);
    let snapOk = false;
    if (raw && typeof raw === 'object' && raw.snap) {
      const probe = restoreIdleHatch({ pool, rarity }, raw.snap, 1);
      snapOk = probe.taps > 0 || probe.hatches > 0 || probe.coins > 0 || probe.incubator > 0;
    }
    if (raw && typeof raw === 'object' && raw.snap && snapOk) {
      state = restoreIdleHatch({ pool, rarity }, raw.snap, newSeed());
      restored = true;
      const at = typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : Date.now();
      const away = Math.max(0, Date.now() - at);
      if (away > 4000) {
        const res = dispatchIdleHatch(state, { type: 'collect', ms: away });
        state = { ...res.state, lastEvent: '' };
        if (res.state.lastGain > 0) {
          bootCollected = true;
          const capped = res.state.lastCapped ? '（已达 8 小时上限）' : '';
          bootStatus = `离线收益 +${fmtNum(res.state.lastGain)} 金币${capped} · 离开 ${fmtAway(res.state.lastCollectMs)}`;
        }
      }
    } else {
      state = createStateIdleHatch(cfg, newSeed());
    }
  }
  let revealVisible = false;
  let lastSaveAt = 0;

  // ---- DOM refs ----
  const stageEl = $('#stage');
  const coinsEl = $('#coins');
  const rateEl = $('#rate');
  const powerEl = $('#power');
  const hatchesEl = $('#hatches');
  const statusEl = $('#status');
  const modeTagEl = $('#mode-tag');
  const eggEl = $('#egg');
  const revealEl = $('#reveal');
  const revealRarity = $('#reveal-rarity');
  const revealName = $('#reveal-name');
  const revealGain = $('#reveal-gain');
  const warmthBar = $('#warmth-bar');
  const warmthFill = $('#warmth-fill');
  const warmthText = $('#warmth-text');
  const warmBtn = $<HTMLButtonElement>('#btn-warm');
  const upgradeBtn = $<HTMLButtonElement>('#btn-upgrade');
  const upgradeTitle = $('#upgrade-title');
  const upgradeSub = $('#upgrade-sub');
  const bookPool = $('#book-pool');
  const bookCount = $('#book-count');
  const bookGrid = $('#book-grid');

  eggEl.classList.add(`hch-egg--${pool}`);
  modeTagEl.textContent = `${HATCH_POOL_LABEL[pool]} · ${HATCH_MODE_LABEL[rarity]}`;
  bookPool.textContent = `${HATCH_POOL_LABEL[pool]} · ${HATCH_POOL_SHORT[pool]}`;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  // ---- collection book (4 original creatures of this pool) ----
  const bookCells = new Map<string, { cell: HTMLDivElement; num: HTMLSpanElement }>();
  function buildBook(): void {
    bookGrid.replaceChildren();
    bookCells.clear();
    creatures.forEach((c, i) => {
      const cell = document.createElement('div');
      cell.className = 'hch-book__cell';
      cell.dataset.creature = c.id;
      const avatar = document.createElement('span');
      avatar.className = `hch-book__avatar hch-book__avatar--${i}`;
      avatar.textContent = c.name.slice(0, 1);
      const name = document.createElement('span');
      name.className = 'hch-book__name';
      name.textContent = c.name;
      const num = document.createElement('span');
      num.className = 'hch-book__num';
      num.textContent = '未发现';
      cell.append(avatar, name, num);
      bookGrid.appendChild(cell);
      bookCells.set(c.id, { cell, num });
    });
  }
  buildBook();

  function tapsLeft(): number {
    const power = hatchTapPower(state.incubator);
    return Math.max(1, Math.ceil((HATCH_WARMTH_MAX - state.warmth) / power));
  }

  function statusOf(): string {
    if (state.lastEvent === 'hatch') {
      const rar = state.lastRarity ? HATCH_RARITY_LABEL[state.lastRarity] : '';
      return `破壳！${rar}·${state.lastCreatureName}${state.lastIsNew ? '（新发现）' : ''} +${fmtNum(state.lastGain)} 金币`;
    }
    if (state.lastEvent === 'warm') return `温暖 +${hatchTapPower(state.incubator)} · 再敲 ${tapsLeft()} 下破壳`;
    if (state.lastEvent === 'upgrade') {
      return `孵化器升到 Lv.${state.incubator} · 每敲 +${hatchTapPower(state.incubator)} 温暖 · 每秒 +${hatchRate(state).toFixed(1)} 金币`;
    }
    if (state.lastEvent === 'refuse') {
      if (state.lastRefused === 'max') return '孵化器已经满级啦';
      const cost = hatchUpgradeCost(state.incubator);
      return `金币不足 · 还差 ${fmtNum(Math.max(0, cost - state.coins))} 金币`;
    }
    if (state.lastEvent === 'collect') {
      return `离线收益 +${fmtNum(state.lastGain)} 金币${state.lastCapped ? '（已达 8 小时上限）' : ''} · 离开 ${fmtAway(state.lastCollectMs)}`;
    }
    if (state.lastEvent === 'reset') return '已重开一池';
    return bootStatus;
  }

  function syncBook(): void {
    let owned = 0;
    for (const c of creatures) {
      const entry = bookCells.get(c.id);
      if (!entry) continue;
      const count = state.hatched[c.id] ?? 0;
      if (count > 0) owned += 1;
      entry.cell.classList.toggle('is-owned', count > 0);
      entry.cell.dataset.count = String(count);
      setText(entry.num, count > 0 ? `×${count}` : '未发现');
    }
    setText(bookCount, `${owned} / ${creatures.length}`);
  }

  function syncAll(): void {
    const tapPower = hatchTapPower(state.incubator);
    const rate = hatchRate(state);
    const cost = hatchUpgradeCost(state.incubator);
    const maxed = state.incubator >= HATCH_UPGRADE_MAX;

    setText(coinsEl, fmtNum(state.coins));
    setText(rateEl, `+${rate.toFixed(1)}`);
    setText(powerEl, String(state.collectionPower));
    setText(hatchesEl, String(state.hatches));
    setText(statusEl, statusOf());

    // warmth meter + egg cracks
    const pct = Math.max(0, Math.min(100, state.warmth));
    warmthFill.style.width = `${pct}%`;
    warmthBar.setAttribute('aria-valuenow', String(Math.round(state.warmth)));
    eggEl.classList.toggle('is-warm', state.warmth >= 50);
    eggEl.classList.toggle('is-hot', state.warmth >= 85);
    setText(warmthText, `温暖 ${Math.round(state.warmth)} / 100 · 再敲 ${tapsLeft()} 下破壳`);

    // buttons
    setText(warmBtn, `轻敲暖蛋 +${tapPower}`);
    if (maxed) {
      setText(upgradeTitle, '孵化器已满级');
      setText(upgradeSub, `Lv.${state.incubator} · +${tapPower} 温暖`);
      upgradeBtn.disabled = true;
      upgradeBtn.classList.add('is-max');
      upgradeBtn.classList.remove('is-poor');
    } else {
      setText(upgradeTitle, '升级孵化器');
      setText(upgradeSub, `${fmtNum(cost)} 金币`);
      upgradeBtn.disabled = false;
      upgradeBtn.classList.remove('is-max');
      upgradeBtn.classList.toggle('is-poor', state.coins + 1e-9 < cost);
    }

    // reveal card
    if (revealVisible && state.lastRarity) {
      const rar: CreatureRarity = state.lastRarity;
      setText(revealRarity, HATCH_RARITY_LABEL[rar]);
      revealRarity.className = `hch-reveal__rarity hch-reveal__rarity--${rar}`;
      setText(revealName, `${state.lastCreatureName}${state.lastIsNew ? ' · 新发现' : ''}`);
      setText(revealGain, `+${fmtNum(state.lastGain)}`);
    }
    revealEl.classList.toggle('is-show', revealVisible);
    revealEl.setAttribute('aria-hidden', revealVisible ? 'false' : 'true');

    syncBook();

    stageEl.dataset.pool = pool;
    stageEl.dataset.rarity = rarity;
    stageEl.dataset.warmth = String(state.warmth);
    stageEl.dataset.incubator = String(state.incubator);
    stageEl.dataset.coins = String(Math.round(state.coins * 100) / 100);
    stageEl.dataset.totalCoins = String(Math.round(state.totalCoins * 100) / 100);
    stageEl.dataset.collectionPower = String(state.collectionPower);
    stageEl.dataset.hatches = String(state.hatches);
    stageEl.dataset.taps = String(state.taps);
    stageEl.dataset.upgrades = String(state.upgrades);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastGain = String(state.lastGain);
    stageEl.dataset.lastCreature = state.lastCreature;
    stageEl.dataset.lastCreatureName = state.lastCreatureName;
    stageEl.dataset.lastRarity = state.lastRarity;
    stageEl.dataset.lastIsNew = state.lastIsNew ? '1' : '0';
    stageEl.dataset.lastRefused = state.lastRefused;
    stageEl.dataset.lastCapped = state.lastCapped ? '1' : '0';
    stageEl.dataset.lastCollectMs = String(Math.round(state.lastCollectMs));
    stageEl.dataset.rate = rate.toFixed(1);
    stageEl.dataset.tapPower = String(tapPower);
    stageEl.dataset.upgradeCost = String(cost);
    stageEl.dataset.owned = bookCount.textContent ?? '';
    stageEl.dataset.reveal = revealVisible ? '1' : '0';
    stageEl.dataset.book = JSON.stringify(state.hatched);
  }

  function syncTicker(): void {
    setText(coinsEl, fmtNum(state.coins));
    stageEl.dataset.coins = String(Math.round(state.coins * 100) / 100);
    stageEl.dataset.totalCoins = String(Math.round(state.totalCoins * 100) / 100);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
  }

  function persist(): void {
    lastSaveAt = Date.now();
    try {
      store.save(saveSlot, { snap: serializeIdleHatch(state), at: lastSaveAt });
    } catch (error) {
      console.warn('[idle-hatch] save failed', error);
    }
  }

  function handleResult(res: ResultIdleHatch): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('hatch')) {
      revealVisible = true;
      sfx.play('gold');
      hapticCue('record');
      pulseClass(eggEl, 'is-hatch');
      pulseClass(coinsEl, 'is-bumped');
      persist();
    } else if (ev.includes('warm')) {
      revealVisible = false;
      sfx.play('tick', { semitone: Math.min(10, Math.floor(state.warmth / 10)) });
      hapticCue('tap');
      pulseClass(eggEl, 'is-tap');
    } else if (ev.includes('upgrade')) {
      revealVisible = false;
      sfx.play('success');
      hapticCue('success');
      pulseClass(upgradeBtn, 'is-bumped');
      pulseClass(eggEl, 'is-tap');
      persist();
    } else if (ev.includes('refuse')) {
      sfx.play('bump');
      hapticCue('fail');
      pulseClass(upgradeBtn, 'is-shake');
      persist();
    } else if (ev.includes('collect')) {
      sfx.play('gold');
      hapticCue('success');
      pulseClass(coinsEl, 'is-bumped');
      persist();
    } else if (ev.includes('reset')) {
      sfx.play('click');
      persist();
    }
    syncAll();
  }

  function act(action: ActionIdleHatch): void {
    sfx.unlock();
    const res = dispatchIdleHatch(state, action);
    if (res.state === state) return;
    handleResult(res);
  }

  function newGame(): void {
    state = createStateIdleHatch(cfg, newSeed());
    revealVisible = false;
    bootStatus = '轻敲暖蛋，攒满温暖就破壳';
    persist();
    syncAll();
    chrome.toast(`${HATCH_POOL_LABEL[pool]} · ${HATCH_MODE_LABEL[rarity]} · 新开一池`, 1500);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        const res = dispatchIdleHatch(state, { type: 'tick', ms: dtMs });
        if (res.state !== state) state = res.state;
      },
      render: () => {
        syncTicker();
        if (Date.now() - lastSaveAt > 4000) persist();
      },
      onError: (error) => console.error('[idle-hatch] loop error', error),
    },
    { fixedStepMs: 1000 / 6, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  warmBtn.addEventListener('click', () => act({ type: 'warm' }));
  upgradeBtn.addEventListener('click', () => act({ type: 'upgrade' }));

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
    } else if (k === 'w' || k === 'W') {
      e.preventDefault();
      act({ type: 'warm' });
    } else if (k === 'u' || k === 'U') {
      e.preventDefault();
      act({ type: 'upgrade' });
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      persist();
      return;
    }
    if (hiddenAt > 0) {
      const away = Date.now() - hiddenAt;
      hiddenAt = 0;
      if (away > 3000) {
        const res = dispatchIdleHatch(state, { type: 'collect', ms: away });
        if (res.events.length) handleResult(res);
      }
    }
  });
  window.addEventListener('pagehide', () => persist());

  if (restored) {
    // refresh "saved at" so the same offline window is never granted twice
    persist();
  }
  syncAll();
  if (restored) {
    chrome.toast(
      bootCollected ? bootStatus : `欢迎回来 · ${HATCH_POOL_LABEL[pool]} · 已开 ${state.hatches} 个`,
      1800,
    );
  } else {
    chrome.toast(`${HATCH_POOL_LABEL[pool]} · ${HATCH_MODE_LABEL[rarity]} · 轻敲暖蛋破壳`, 1800);
  }
  loop.start();
  bindVisibilityPause(loop);
}