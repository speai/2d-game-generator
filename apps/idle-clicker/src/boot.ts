import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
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
  IDLE_PACES,
  IDLE_THEMES,
  IDLE_UPGRADE_IDS,
  PRESTIGE_MIN_RUN_EARNED,
  STAR_BONUS,
  createIdleState,
  idleStats,
  kernelIdle,
  normalizeConfigIdle,
  upgradeCost,
  upgradeDef,
  type ConfigIdle,
  type IdleUpgradeId,
  type StateIdle,
} from '@games/kernel-idle';

export type GameIdleOptions = ConfigIdle;

export interface BootIdleConfig {
  brand: BrandConfig;
  game?: GameIdleOptions;
}

interface SavedIdle {
  v: 1;
  state: StateIdle;
  lastSeen: number;
}

interface BuyUi {
  id: IdleUpgradeId;
  btn: HTMLButtonElement;
  name: HTMLElement;
  desc: HTMLElement;
  cost: HTMLElement;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n < 10000) return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (n < 1e8) {
    const v = n / 1e4;
    return `${v >= 100 ? v.toFixed(0) : v.toFixed(2)}万`;
  }
  const v = n / 1e8;
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(2)}亿`;
}

function fmtRate(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n < 10) return n.toFixed(1).replace(/\.0$/, '');
  return fmtNum(n);
}

function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `${total} 秒`;
  const m = Math.floor(total / 60);
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm > 0 ? `${h} 小时 ${mm} 分钟` : `${h} 小时`;
}

function writeIfChanged(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function bootIdle({ brand, game }: BootIdleConfig): void {
  const cfg = normalizeConfigIdle(game);
  const theme = IDLE_THEMES[cfg.theme];
  const pace = IDLE_PACES[cfg.pace];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const saveSlot = `idle:save:${cfg.theme}:${cfg.pace}`;

  const coinsEl = $('#coins');
  const rateEl = $('#rate');
  const starsEl = $('#stars');
  const tapBtn = $<HTMLButtonElement>('#tap');
  const tapIcon = $('#tap-icon');
  const tapLabel = $('#tap-label');
  const tapGain = $('#tap-gain');
  const upgradesEl = $('#upgrades');
  const prestigeBtn = $<HTMLButtonElement>('#btn-prestige');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalGain = $('#modal-gain');
  const modalStars = $('#modal-stars');
  const modalBonus = $('#modal-bonus');
  const modalContinue = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  // ---------- persistence ----------

  function sanitizeSaved(raw: unknown): SavedIdle | null {
    if (!raw || typeof raw !== 'object') return null;
    const rec = raw as { v?: unknown; state?: unknown; lastSeen?: unknown };
    if (rec.v !== 1 || typeof rec.lastSeen !== 'number' || !Number.isFinite(rec.lastSeen)) return null;
    const s = rec.state as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') return null;
    if (s.theme !== cfg.theme || s.pace !== cfg.pace) return null;
    for (const k of ['coins', 'totalEarned', 'runEarned', 'clicks', 'buys', 'stars', 'prestiges'] as const) {
      const v = s[k];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
    }
    const lv = s.levels as Record<string, unknown> | null;
    if (!lv || typeof lv !== 'object') return null;
    const levels = { click: 0, gen1: 0, gen2: 0, gen3: 0 } as Record<IdleUpgradeId, number>;
    for (const id of IDLE_UPGRADE_IDS) {
      const v = lv[id];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
      levels[id] = Math.floor(v);
    }
    const state: StateIdle = {
      theme: cfg.theme,
      pace: cfg.pace,
      coins: s.coins as number,
      totalEarned: s.totalEarned as number,
      runEarned: s.runEarned as number,
      clicks: Math.floor(s.clicks as number),
      buys: Math.floor(s.buys as number),
      levels,
      stars: Math.floor(s.stars as number),
      prestiges: Math.floor(s.prestiges as number),
      status: 'playing',
    };
    return { v: 1, state, lastSeen: rec.lastSeen };
  }

  function saveNow(): void {
    const payload: SavedIdle = { v: 1, state, lastSeen: Date.now() };
    store.save(saveSlot, payload);
  }

  // ---------- state ----------

  let state: StateIdle = createIdleState(cfg);
  let hiddenAt: number | null = null;
  const buyUis: BuyUi[] = [];

  function buildUpgrades(): void {
    upgradesEl.innerHTML = '';
    buyUis.length = 0;
    for (const id of IDLE_UPGRADE_IDS) {
      const def = upgradeDef(cfg.theme, id);
      const icon = id === 'click' ? '👆' : id === 'gen1' ? '⚙️' : id === 'gen2' ? '🏭' : '🏰';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'idle-buy';
      btn.dataset.id = id;
      const ic = document.createElement('span');
      ic.className = 'idle-buy__icon';
      ic.setAttribute('aria-hidden', 'true');
      ic.textContent = icon;
      const mid = document.createElement('span');
      mid.className = 'idle-buy__mid';
      const name = document.createElement('span');
      name.className = 'idle-buy__name';
      const desc = document.createElement('span');
      desc.className = 'idle-buy__desc';
      desc.textContent = def.desc;
      mid.append(name, desc);
      const cost = document.createElement('span');
      cost.className = 'idle-buy__cost';
      btn.append(ic, mid, cost);
      btn.addEventListener('click', () => buy(id));
      upgradesEl.appendChild(btn);
      buyUis.push({ id, btn, name, desc, cost });
    }
  }

  function syncUI(): void {
    const stats = idleStats(state);
    writeIfChanged(coinsEl, `${fmtNum(state.coins)} ${theme.unit}`);
    writeIfChanged(rateEl, `+${fmtRate(stats.perSec)}/秒`);
    writeIfChanged(starsEl, `${state.stars} ⭐`);
    writeIfChanged(tapIcon, theme.icon);
    writeIfChanged(tapLabel, theme.tapLabel);
    writeIfChanged(tapGain, `+${fmtRate(stats.clickPower)} ${theme.unit} / 次 · 已点 ${state.clicks}`);

    for (const ui of buyUis) {
      const def = upgradeDef(state.theme, ui.id);
      const level = state.levels[ui.id];
      const cost = upgradeCost(state, ui.id) as number;
      const afford = state.coins + 1e-9 >= cost;
      const label = `${def.name} Lv.${level}`;
      writeIfChanged(ui.name, label);
      const effect =
        ui.id === 'click'
          ? `每次点击 +${level}`
          : level > 0
            ? `当前 +${fmtRate((def.perSec ?? 0) * level * stats.mult)}/秒`
            : def.desc;
      writeIfChanged(ui.desc, effect);
      writeIfChanged(ui.cost, afford ? `${fmtNum(cost)} ${theme.unit}` : `需 ${fmtNum(cost)}`);
      ui.btn.disabled = !afford;
      ui.btn.classList.toggle('is-afford', afford);
    }

    if (stats.canPrestige) {
      writeIfChanged(prestigeBtn, `转生 · 获得 ${stats.prestigeGain} ⭐`);
      prestigeBtn.disabled = false;
      prestigeBtn.classList.add('is-ready');
    } else {
      const pct = Math.min(99, Math.floor((state.runEarned / PRESTIGE_MIN_RUN_EARNED) * 100));
      writeIfChanged(prestigeBtn, `转生 · 累计 ${pct}%（满 2 万解锁）`);
      prestigeBtn.disabled = true;
      prestigeBtn.classList.remove('is-ready');
    }
    prestigeBtn.setAttribute('aria-label', `当前合计加成 +${Math.round(state.stars * STAR_BONUS * 100)}%`);
  }

  function applyOffline(elapsedMs: number): void {
    const res = kernelIdle.dispatch(state, { type: 'collectOffline', elapsedMs });
    const ev = res.events[0];
    if (!ev || ev.type !== 'offline') return;
    state = res.state;
    if (ev.gained > 0) {
      sfx.play('gold');
      chrome.toast(
        `离线 ${fmtDuration(elapsedMs)}，收获 +${fmtNum(ev.gained)} ${theme.unit}${ev.capped ? `（已达 ${pace.label}节奏 ${Math.round(pace.offlineCapMs / 3600000)} 小时上限）` : ''}`,
        2800,
      );
      saveNow();
    }
  }

  // ---------- actions ----------

  function tap(): void {
    sfx.unlock();
    const res = kernelIdle.dispatch(state, { type: 'click' });
    const ev = res.events[0];
    state = res.state;
    if (ev?.type === 'click') {
      sfx.play('click');
      hapticCue('tap');
      pulseClass(tapBtn, 'is-tap');
      pulseClass(tapGain, 'is-pop');
      writeIfChanged(tapGain, `+${fmtRate(ev.gained)} ${theme.unit} / 次 · 已点 ${state.clicks}`);
    }
    syncUI();
  }

  function buy(id: IdleUpgradeId): void {
    sfx.unlock();
    const res = kernelIdle.dispatch(state, { type: 'buy', id });
    const ev = res.events[0];
    if (!ev || ev.type === 'invalid') {
      sfx.play('bump');
      const ui = buyUis.find((u) => u.id === id);
      if (ui) pulseClass(ui.btn, 'is-shake');
      return;
    }
    state = res.state;
    sfx.play('gold');
    hapticCue('hit');
    const ui = buyUis.find((u) => u.id === id);
    if (ui) pulseClass(ui.btn, 'is-pop');
    syncUI();
  }

  function prestige(): void {
    sfx.unlock();
    const res = kernelIdle.dispatch(state, { type: 'prestige' });
    const ev = res.events[0];
    if (!ev || ev.type !== 'prestige') {
      sfx.play('bump');
      pulseClass(prestigeBtn, 'is-shake');
      chrome.toast(`累计产出达到 ${fmtNum(PRESTIGE_MIN_RUN_EARNED)} 后才能转生（当前 ${fmtNum(state.runEarned)}）`, 1800);
      return;
    }
    state = res.state;
    sfx.play('score');
    sfx.play('record', { delay: 0.2 });
    hapticCue('record');
    writeIfChanged(modalTitle, '转生成功！');
    writeIfChanged(modalText, `本轮产出兑换为 ${ev.gained} 颗星，资源与升级已重置，星级加成永久生效。`);
    writeIfChanged(modalGain, `+${ev.gained} ⭐`);
    writeIfChanged(modalStars, `${ev.stars} ⭐`);
    writeIfChanged(modalBonus, `+${Math.round(ev.stars * STAR_BONUS * 100)}%`);
    saveNow();
    syncUI();
    dialog.open();
  }

  function newGame(): void {
    dialog.close();
    hiddenAt = null;
    state = createIdleState(cfg);
    saveNow();
    syncUI();
    sfx.play('click');
    chrome.toast('已重新开始', 1200);
  }

  // ---------- loop & lifecycle ----------

  const loop = new GameLoop({
    update: (dtMs) => {
      const tick = kernelIdle.tick;
      if (!tick) return;
      const res = tick(state, dtMs);
      if (res.state !== state) state = res.state;
    },
    render: () => {
      syncUI();
    },
    onError: (error) => console.error('[idle] loop error', error),
  });

  bindVisibilityPause(loop, undefined, {
    onHide: () => {
      saveNow();
      hiddenAt = Date.now();
    },
    onShow: () => {
      if (hiddenAt === null) return;
      const elapsed = Date.now() - hiddenAt;
      hiddenAt = null;
      if (elapsed > 3000) applyOffline(elapsed);
      syncUI();
    },
  });

  // ---------- bindings ----------

  tapBtn.addEventListener('click', tap);
  prestigeBtn.addEventListener('click', prestige);
  modalContinue.addEventListener('click', () => {
    sfx.play('click');
    dialog.close();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  const saved = sanitizeSaved(store.load<unknown>(saveSlot, null));
  const seed = newSeed();
  if (saved) {
    state = saved.state;
    const elapsed = Date.now() - saved.lastSeen;
    buildUpgrades();
    syncUI();
    if (elapsed > 3000) applyOffline(elapsed);
  } else {
    state = kernelIdle.createInitialState(seed, cfg);
    buildUpgrades();
    syncUI();
    saveNow();
  }
  chrome.toast(`${theme.label} · ${pace.label}节奏 · ${theme.icon} ${theme.unit}`, 1600);
  loop.start();
  window.setInterval(saveNow, 5000);
}