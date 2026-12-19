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
import {
  CROPS,
  createStateFarm,
  cropDef,
  dispatchFarm,
  normalizeConfigFarm,
  seasonGrowMs,
  seasonReward,
  type ConfigFarm,
  type CropId,
  type Plot,
  type StateFarm,
} from '@games/kernel-farm';
import type { IdleState } from '@games/idle';

export type GameFarmOptions = ConfigFarm;

export interface BootFarmConfig {
  brand: BrandConfig;
  game?: GameFarmOptions;
}

interface FarmSave {
  plots: Plot[];
  coins: number;
  harvested: number;
  selected: CropId;
  stand: IdleState;
  standTotal: number;
}

export function bootFarm({ brand, game }: BootFarmConfig): void {
  ensureLiveRegion(document);
  const cfg = normalizeConfigFarm(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const saveSlot = `sim-farm:save:${cfg.size}:${cfg.season}`;

  const coinsEl = $('#coins');
  const harvestedEl = $('#harvested');
  const standEl = $('#stand');
  const plotsEl = $('#plots');
  const tipEl = $('#farm-tip');

  let state: StateFarm = createStateFarm(cfg, Date.now());
  let standTotal = 0;
  let plotButtons: HTMLButtonElement[] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => resetFarm() },
  });

  function validCrop(v: unknown): v is CropId {
    return v === 'carrot' || v === 'tomato' || v === 'pumpkin';
  }

  function loadFarm(now: number): { state: StateFarm; standTotal: number; restored: boolean; offline: number } {
    const fresh = createStateFarm(cfg, now);
    const saved = store.load<Partial<FarmSave> | null>(saveSlot, null);
    if (!saved || !Array.isArray(saved.plots) || saved.plots.length !== fresh.plots.length) {
      return { state: fresh, standTotal: 0, restored: false, offline: 0 };
    }
    const plots: Plot[] = saved.plots.map((p) => ({
      crop: validCrop(p?.crop) ? p.crop : null,
      progress: Math.max(0, Number(p?.progress) || 0),
    }));
    const idleRaw = saved.stand as Partial<IdleState> | undefined;
    const stand: IdleState = {
      level: 0,
      balance: Math.max(0, Number(idleRaw?.balance) || 0),
      totalEarned: Math.max(0, Number(idleRaw?.totalEarned) || 0),
      clicks: 0,
      lastAt: Math.min(now, Math.max(0, Number(idleRaw?.lastAt) || now)),
    };
    const loaded: StateFarm = {
      ...fresh,
      plots,
      coins: Math.max(0, Math.floor(Number(saved.coins) || 0)),
      harvested: Math.max(0, Math.floor(Number(saved.harvested) || 0)),
      selected: validCrop(saved.selected) ? saved.selected : 'carrot',
      stand,
      lastTickAt: now,
    };
    const pre = dispatchFarm(loaded, { type: 'tick', now });
    const standEv = pre.events.find((e) => e.type === 'stand');
    const offline = standEv && standEv.type === 'stand' ? standEv.earned : 0;
    const next = pre.state;
    const total = Math.max(0, Number(saved.standTotal) || 0) + offline;
    return { state: next, standTotal: Math.floor(total), restored: true, offline: Math.floor(offline) };
  }

  function save(): void {
    const payload: FarmSave = {
      plots: state.plots,
      coins: state.coins,
      harvested: state.harvested,
      selected: state.selected,
      stand: state.stand,
      standTotal,
    };
    store.save(saveSlot, payload);
  }

  function renderPlots(): void {
    for (const btn of plotButtons) {
      const idx = Number(btn.dataset.i);
      const plot = state.plots[idx] as Plot;
      const glyph = btn.querySelector<HTMLElement>('.plot__glyph');
      const fill = btn.querySelector<HTMLElement>('.plot__fill');
      const ripe = plot.crop ? plot.progress >= seasonGrowMs(state.cfg, cropDef(plot.crop)) : false;
      btn.classList.toggle('is-empty', plot.crop === null);
      btn.classList.toggle('is-growing', plot.crop !== null && !ripe);
      btn.classList.toggle('is-ripe', ripe);
      if (glyph) glyph.textContent = plot.crop ? cropDef(plot.crop).glyph : '＋';
      if (fill) {
        const pct = plot.crop ? Math.min(100, Math.round((plot.progress / seasonGrowMs(state.cfg, cropDef(plot.crop))) * 100)) : 0;
        fill.style.width = `${pct}%`;
      }
      const label = plot.crop ? `${cropDef(plot.crop).name}${ripe ? '已成熟，点击收获' : '生长中'}` : '空田块，点击播种';
      btn.setAttribute('aria-label', `第 ${idx + 1} 块田，${label}`);
    }
  }

  function render(): void {
    setText(coinsEl, String(Math.floor(state.coins)));
    setText(harvestedEl, String(state.harvested));
    setText(standEl, String(standTotal));
    for (const crop of CROPS) {
      const btn = document.getElementById(`crop-${crop.id}`) as HTMLButtonElement | null;
      if (!btn) continue;
      const on = state.selected === crop.id;
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-active', on);
      const reward = seasonReward(state.cfg, crop);
      btn.textContent = `${crop.glyph} ${crop.name} ${crop.cost} → ${reward}`;
      btn.disabled = state.coins < crop.cost;
    }
    renderPlots();
  }

  function onPlotClick(index: number): void {
    sfx.unlock();
    const plot = state.plots[index];
    if (!plot) return;
    if (plot.crop === null) {
      const res = dispatchFarm(state, { type: 'plant', index });
      if (res.events.some((e) => e.type === 'invalid')) {
        sfx.play('fail');
        chrome.toast('金币不足，换一种作物或先收获', 1600);
        return;
      }
      state = res.state;
      sfx.play('open');
      hapticCue('tap');
      tipEl.textContent = `已播种${cropDef(state.selected).name}，等进度条走满就能收获`;
      render();
      save();
      return;
    }
    const crop = cropDef(plot.crop);
    const required = seasonGrowMs(state.cfg, crop);
    if (plot.progress < required) {
      const left = Math.max(0, Math.ceil((required - plot.progress) / 1000));
      sfx.play('click');
      chrome.toast(`${crop.name}还需约 ${left} 秒成熟`, 1200);
      return;
    }
    const res = dispatchFarm(state, { type: 'harvest', index });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    const ev = res.events[0];
    const reward = ev && ev.type === 'harvested' ? ev.reward : 0;
    sfx.play('match');
    sfx.play('success', { delay: 0.1 });
    hapticCue('success');
    pulseClass(coinsEl, 'is-bumped');
    tipEl.textContent = `收获${crop.name}，金币 +${reward}`;
    render();
    save();
  }

  function buildPlots(): void {
    plotsEl.style.setProperty('--n', String(state.cfg.size));
    plotsEl.dataset.size = String(state.cfg.size);
    plotsEl.innerHTML = '';
    plotButtons = [];
    state.plots.forEach((_plot, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'plot';
      btn.dataset.i = String(index);
      btn.setAttribute('role', 'gridcell');
      btn.innerHTML = '<span class="plot__glyph"></span><i class="plot__bar"><b class="plot__fill"></b></i>';
      plotsEl.appendChild(btn);
      plotButtons.push(btn);
    });
  }

  function resetFarm(): void {
    state = createStateFarm(cfg, Date.now());
    standTotal = 0;
    buildPlots();
    render();
    save();
    tipEl.textContent = '新的农田 · 选择作物后点空田块播种';
    chrome.toast(`${cfg.season === 'autumn' ? '秋季' : '春季'} · ${cfg.size}×${cfg.size} 农田`, 1500);
  }

  function tick(): void {
    const now = Date.now();
    const beforeRipe = state.plots.map((p) => (p.crop ? p.progress >= seasonGrowMs(state.cfg, cropDef(p.crop)) : false));
    const res = dispatchFarm(state, { type: 'tick', now });
    if (res.state === state) return;
    state = res.state;
    const standEv = res.events.find((e) => e.type === 'stand');
    if (standEv && standEv.type === 'stand') {
      standTotal += standEv.earned;
      pulseClass(standEl, 'is-bumped');
    }
    if (res.events.some((e) => e.type === 'grown')) {
      sfx.play('select');
      tipEl.textContent = '有作物成熟了，点击田块收获！';
    }
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (p && p.crop && !beforeRipe[i] && p.progress >= seasonGrowMs(state.cfg, cropDef(p.crop))) {
        plotButtons[i]?.classList.add('is-pop');
      }
    }
    render();
  }

  plotsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.plot');
    if (!btn) return;
    onPlotClick(Number(btn.dataset.i));
  });
  for (const crop of CROPS) {
    document.getElementById(`crop-${crop.id}`)?.addEventListener('click', () => {
      sfx.unlock();
      const res = dispatchFarm(state, { type: 'select', crop: crop.id });
      state = res.state;
      sfx.play('click');
      tipEl.textContent = `已选择${crop.name}：成本 ${crop.cost}，成熟收获 ${seasonReward(state.cfg, crop)} 金币`;
      render();
      save();
    });
  }
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  const loaded = loadFarm(Date.now());
  state = loaded.state;
  standTotal = loaded.standTotal;
  buildPlots();
  render();
  if (loaded.restored && loaded.offline > 0) {
    chrome.toast(`离线摊位收益 +${loaded.offline} 金币`, 2200);
    tipEl.textContent = `欢迎回来 · 离线摊位收益 +${loaded.offline} 金币`;
  } else {
    chrome.toast(`${cfg.season === 'autumn' ? '秋季' : '春季'} · ${cfg.size}×${cfg.size} 农田`, 1500);
  }
  save();
  window.setInterval(tick, 250);
}