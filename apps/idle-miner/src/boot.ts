import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  ensureLiveRegion,
  GameChrome,
  AudioDirector,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import { formatIdle, type IdleState } from '@games/idle';
import {
  createStateIdleMiner,
  dispatchIdleMiner,
  defineMiner,
  minerCost,
  minerRate,
  minerScore,
  normalizeConfigMiner,
  type ConfigIdleMiner,
  type StateIdleMiner,
} from '@games/kernel-idle-miner';

export type GameMinerOptions = ConfigIdleMiner;

export interface BootMinerConfig {
  brand: BrandConfig;
  game?: GameMinerOptions;
}

interface MinerSave {
  idle: IdleState;
  depth: number;
}

const TOOL_NAMES = ['木柄镐', '铁镐', '钢镐', '合金钻', '激光钻', '脉冲钻'];

export function bootMiner({ brand, game }: BootMinerConfig): void {
  ensureLiveRegion(document);
  const cfg = normalizeConfigMiner(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const saveSlot = `idle-miner:save:${cfg.richness}:${cfg.mode}`;
  const def = defineMiner(cfg);

  const oreEl = $('#ore');
  const rateEl = $('#rate');
  const depthEl = $('#depth');
  const toolNameEl = $('#tool-name');
  const offlineEl = $('#offline');
  const mineBtn = $<HTMLButtonElement>('#btn-mine');
  const mineFx = $('#mine-fx');
  const depthBar = $('#depth-bar');
  const noteEl = $('#miner-note');
  const upgradeBtn = $<HTMLButtonElement>('#btn-upgrade');

  function fresh(now: number): StateIdleMiner {
    return createStateIdleMiner(cfg, now);
  }

  function loadState(now: number): { state: StateIdleMiner; restored: boolean } {
    const saved = store.load<Partial<MinerSave> | null>(saveSlot, null);
    if (saved && saved.idle && typeof saved.idle === 'object' && Number.isFinite(saved.idle.balance) && Number.isFinite(saved.idle.lastAt)) {
      const savedIdle = saved.idle as IdleState;
      const base = createStateIdleMiner(cfg, now);
      const idle: IdleState = {
        level: Math.max(0, Math.floor(Number(savedIdle.level) || 0)),
        balance: Math.max(0, Number(savedIdle.balance) || 0),
        totalEarned: Math.max(0, Number(savedIdle.totalEarned) || 0),
        clicks: Math.max(0, Math.floor(Number(savedIdle.clicks) || 0)),
        lastAt: Math.min(now, Math.max(0, Number(savedIdle.lastAt) || now)),
      };
      const depth = Math.max(1, Math.floor(Number(saved.depth) || 1));
      return { state: { ...base, idle, depth, offlineEarned: 0 }, restored: true };
    }
    return { state: fresh(now), restored: false };
  }

  let state: StateIdleMiner = fresh(Date.now());
  let lastSaveAt = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => resetRun() },
  });

  function save(): void {
    const payload: MinerSave = { idle: state.idle, depth: state.depth };
    store.save(saveSlot, payload);
  }

  function toolName(level: number): string {
    const idx = Math.min(TOOL_NAMES.length - 1, Math.floor(level / 3));
    return `${TOOL_NAMES[idx]} · Lv.${level}`;
  }

  function render(): void {
    setText(oreEl, formatIdle(state.idle.balance));
    const rate = minerRate(state);
    setText(rateEl, `+${formatIdle(rate)}/秒`);
    setText(depthEl, String(state.depth));
    setText(toolNameEl, toolName(state.idle.level));
    const cost = minerCost(state);
    const canBuy = state.idle.balance >= cost;
    upgradeBtn.disabled = !canBuy;
    upgradeBtn.textContent = canBuy ? `升级工具 · ${formatIdle(cost)} 矿石` : `需要 ${formatIdle(cost)} 矿石`;
    const clicksInDepth = state.idle.clicks % 8;
    depthBar.style.width = `${Math.max(4, Math.round((clicksInDepth / 8) * 100))}%`;
    const capH = Math.round((def.offlineCapMs ?? 8 * 3600 * 1000) / 3600000);
    setText(noteEl, `离线收益最多累计 ${capH} 小时 · 已累计产出 ${formatIdle(state.idle.totalEarned)} · 评分 ${minerScore(state)}`);
  }

  function spawnFloat(text: string): void {
    const span = document.createElement('span');
    span.className = 'miner-float';
    span.textContent = text;
    span.style.left = `${38 + Math.random() * 24}%`;
    mineFx.appendChild(span);
    window.setTimeout(() => span.remove(), 650);
  }

  function mine(): void {
    sfx.unlock();
    const prevDepth = state.depth;
    const res = dispatchIdleMiner(state, { type: 'mine' });
    state = res.state;
    const ev = res.events[0];
    const gained = ev && ev.type === 'mined' ? ev.gained : 0;
    spawnFloat(`+${formatIdle(gained)}`);
    sfx.play('click');
    hapticCue('tap');
    if (state.depth > prevDepth) {
      sfx.play('match');
      chrome.toast(`下探到第 ${state.depth} 层`, 1400);
    }
    render();
    save();
  }

  function upgrade(): void {
    sfx.unlock();
    const res = dispatchIdleMiner(state, { type: 'upgrade' });
    if (res.events.some((e) => e.type === 'invalid')) {
      sfx.play('fail');
      return;
    }
    state = res.state;
    sfx.play('success');
    hapticCue('success');
    pulseClass(toolNameEl, 'is-bumped');
    chrome.toast(`工具升级到 Lv.${state.idle.level}`, 1400);
    render();
    save();
  }

  function resetRun(): void {
    const now = Date.now();
    state = fresh(now);
    store.save(saveSlot, { idle: state.idle, depth: state.depth });
    setText(offlineEl, '新的矿脉，从头开采');
    render();
    chrome.toast('已重置矿场进度', 1500);
  }

  function tick(now: number): void {
    const res = dispatchIdleMiner(state, { type: 'tick', now });
    state = res.state;
    const ev = res.events[0];
    if (ev && ev.type === 'ticked' && ev.earned > 0) {
      setText(offlineEl, `自动产出 +${formatIdle(ev.earned)}`);
    }
    render();
    if (now - lastSaveAt > 1500) {
      lastSaveAt = now;
      save();
    }
  }

  mineBtn.addEventListener('click', () => mine());
  upgradeBtn.addEventListener('click', () => upgrade());
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  const now = Date.now();
  const loaded = loadState(now);
  state = loaded.state;
  const pre = dispatchIdleMiner(state, { type: 'tick', now });
  const preEv = pre.events[0];
  const offlineGain = preEv && preEv.type === 'ticked' ? preEv.earned : 0;
  state = pre.state;
  if (loaded.restored && offlineGain > 0.01) {
    setText(offlineEl, `离线收益 +${formatIdle(offlineGain)}`);
    chrome.toast(`欢迎回来 · 离线收益 +${formatIdle(offlineGain)} 矿石`, 2200);
  } else if (loaded.restored) {
    setText(offlineEl, '进度已恢复');
  } else {
    setText(offlineEl, '离线收益待结算');
  }
  render();
  save();
  window.setInterval(() => tick(Date.now()), 500);
}