import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  GUARD_WAVES,
  MAZE_ENEMIES,
  TOWER_MAZE_TOWERS,
  createStateTowerMaze,
  currentPath,
  dispatchTowerMaze,
  enemyPosition,
  normalizeConfigTowerMaze,
  stepTowerMaze,
  towerMazeMap,
  towerMazeSummary,
  type ConfigTowerMaze,
  type EventTowerMaze,
  type InvalidReason,
  type StateTowerMaze,
  type TowerMazeKind,
  type TowerMazeMapId,
  type TowerMazeRule,
} from '@games/kernel-tower-maze';

export type GameTowerMazeOptions = Partial<ConfigTowerMaze>;

export interface BootTowerMazeConfig {
  brand: BrandConfig;
  game?: GameTowerMazeOptions;
}

interface BestRecord {
  score: number;
  wave: number;
  lives: number;
  kills: number;
}

const MAP_ORDER: readonly TowerMazeMapId[] = ['meadow', 'dune', 'frost'];
const TOWER_ORDER: readonly TowerMazeKind[] = ['arrow', 'frost', 'cannon'];
const INVALID_TEXT: Record<InvalidReason, string> = {
  wall: '墙格不能建塔',
  occupied: '有敌人正经过这格，稍后再建',
  blocked: '这格挡住会让敌人无路可走',
  poor: '金币不够',
  'max-level': '这座塔已经升到 2 级了',
  'no-tower': '这里没有可以升级的塔',
  'no-wave': '本波还在进行中',
  'game-over': '对局已经结束',
  'bad-cell': '这里不能操作',
};

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  return { score: Math.round(o.score), wave: int(o.wave), lives: int(o.lives), kills: int(o.kills) };
}

export function bootTowerMaze({ brand, game }: BootTowerMazeConfig): void {
  let config: ConfigTowerMaze = normalizeConfigTowerMaze(game);
  let state: StateTowerMaze = createStateTowerMaze(config);
  let selectedKind: TowerMazeKind = 'arrow';
  let speedMult = 1;
  let hintCell: string | null = null;
  let isNewBest = false;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector();

  function bestSlotFor(cfg: ConfigTowerMaze): string {
    return `tower-maze:best:${cfg.map ?? 'meadow'}:${cfg.rule ?? 'guard'}`;
  }
  let best: BestRecord | null = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));

  const stageEl = $('#stage');
  const boardEl = $('#board');
  const cellsEl = $('#cells');
  const fxEl = $<SVGSVGElement>('#fx');
  const foesEl = $('#foes');
  const coinsEl = $('#coins');
  const livesEl = $('#lives');
  const waveEl = $('#wave');
  const scoreEl = $('#score');
  const btnWave = $<HTMLButtonElement>('#btn-wave');
  const btnSpeed = $<HTMLButtonElement>('#btn-speed');
  const btnHint = $<HTMLButtonElement>('#btn-hint');
  const pickButtons: Record<TowerMazeKind, HTMLButtonElement> = {
    arrow: $<HTMLButtonElement>('#tp-arrow'),
    frost: $<HTMLButtonElement>('#tp-frost'),
    cannon: $<HTMLButtonElement>('#tp-cannon'),
  };
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let lastHud = '';
  let lastDataset = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        newGame();
        return true;
      },
      onTheme: () => {},
    },
  });

  function ruleLabel(rule: TowerMazeRule): string {
    return rule === 'guard' ? '守卫 8 波' : '无尽挑战';
  }

  // ---------- HUD / dataset ----------

  function updateHud(force = false): void {
    const summary = towerMazeSummary(state);
    const waveText = state.rule === 'guard' ? `${Math.min(state.wave, state.totalWaves)}/${state.totalWaves}` : `${state.wave}`;
    let waveBtn = `开始第 ${state.wave + 1} 波`;
    if (state.status !== 'playing') waveBtn = '对局已结束';
    else if (state.waveActive) waveBtn = `第 ${Math.max(1, state.wave)} 波进行中…`;
    const hudKey = `${state.coins}|${state.lives}|${waveText}|${summary.score}|${waveBtn}|${selectedKind}|${speedMult}|${state.rule}|${state.totalWaves}`;
    if (!force && hudKey === lastHud) return;
    lastHud = hudKey;
    setText(coinsEl, String(state.coins));
    setText(livesEl, String(state.lives));
    setText(waveEl, waveText);
    setText(scoreEl, String(summary.score));
    setText(btnWave, waveBtn);
    btnWave.disabled = state.waveActive || state.status !== 'playing';
    setText(btnSpeed, `${speedMult}×`);
    for (const kind of TOWER_ORDER) {
      const b = pickButtons[kind];
      const active = kind === selectedKind;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.classList.toggle('is-short', state.coins < TOWER_MAZE_TOWERS[kind].cost);
    }
    syncDataset();
  }

  function syncDataset(): void {
    const summary = towerMazeSummary(state);
    const key = [
      state.status,
      state.mapId,
      state.rule,
      state.coins,
      state.lives,
      state.wave,
      state.waveActive ? 1 : 0,
      selectedKind,
      speedMult,
      dialog.isOpen ? 1 : 0,
      state.enemies.length,
      state.towers.length,
      state.kills,
      summary.score,
      summary.pathCells,
      hintCell ?? '',
    ].join('|');
    if (key === lastDataset) return;
    lastDataset = key;
    stageEl.dataset.phase = state.status;
    stageEl.dataset.map = state.mapId;
    stageEl.dataset.rule = state.rule;
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.lives = String(state.lives);
    stageEl.dataset.wave = String(state.wave);
    stageEl.dataset.waveActive = state.waveActive ? '1' : '0';
    stageEl.dataset.selected = selectedKind;
    stageEl.dataset.speed = String(speedMult);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.enemies = String(state.enemies.length);
    stageEl.dataset.towers = String(state.towers.length);
    stageEl.dataset.kills = String(state.kills);
    stageEl.dataset.score = String(summary.score);
    stageEl.dataset.pathCells = String(summary.pathCells);
    stageEl.dataset.hintCell = hintCell ?? '';
  }

  // ---------- board rendering ----------

  function towerGlyph(kind: TowerMazeKind): string {
    return TOWER_MAZE_TOWERS[kind].glyph;
  }

  function renderBoard(): void {
    const def = towerMazeMap(state.mapId);
    boardEl.style.setProperty('--cols', String(def.cols));
    boardEl.style.setProperty('--rows', String(def.rows));
    fxEl.setAttribute('viewBox', `0 0 ${def.cols} ${def.rows}`);
    fxEl.setAttribute('preserveAspectRatio', 'none');
    const pathSet = new Set<string>(currentPath(state).map((c) => `${c.r}-${c.c}`));
    const towerMap = new Map<string, (typeof state.towers)[number]>(state.towers.map((t) => [`${t.r}-${t.c}`, t]));
    const interactive = state.status === 'playing';
    let html = '';
    for (let r = 0; r < def.rows; r += 1) {
      const row = def.grid[r] ?? '';
      for (let c = 0; c < def.cols; c += 1) {
        const ch = row[c] ?? '#';
        const key = `${r}-${c}`;
        const cls = ['gtm-cell'];
        let inner = '';
        let disabled = true;
        let kind = 'empty';
        let aria = `第 ${r + 1} 行第 ${c + 1} 列`;
        let extra = '';
        if (ch === '#') {
          cls.push('is-wall');
          kind = 'wall';
          inner = '<span class="gtm-cell__wall" aria-hidden="true"></span>';
          aria += ' 墙';
        } else if (ch === 'S') {
          cls.push('is-start');
          kind = 'start';
          inner = '<span class="gtm-cell__end">入</span>';
          aria += ' 入口';
        } else if (ch === 'E') {
          cls.push('is-end');
          kind = 'end';
          inner = '<span class="gtm-cell__end">出</span>';
          aria += ' 出口';
        } else {
          const onPath = pathSet.has(key);
          if (onPath) cls.push('is-path');
          const tower = towerMap.get(key);
          if (tower) {
            kind = 'tower';
            cls.push('is-tower', `is-t-${tower.kind}`, `is-lv${tower.level}`);
            disabled = !interactive;
            if (interactive) cls.push('is-clickable');
            extra = ` data-tower="${tower.kind}" data-level="${tower.level}"`;
            inner = `<span class="gtm-tower" aria-hidden="true"><span class="gtm-tower__glyph">${towerGlyph(tower.kind)}</span><span class="gtm-tower__lv">${tower.level === 2 ? 'Ⅱ' : 'Ⅰ'}</span></span>`;
            aria += ` ${TOWER_MAZE_TOWERS[tower.kind].name} ${tower.level} 级`;
          } else {
            disabled = !interactive;
            if (interactive) cls.push('is-clickable');
            if (onPath) {
              kind = 'path';
              inner = '<span class="gtm-cell__dot" aria-hidden="true"></span>';
              aria += ' 路径';
            } else {
              aria += ' 空地';
            }
            if (interactive) aria += '，点击建塔';
          }
        }
        if (hintCell === key && interactive && !towerMap.has(key)) cls.push('is-hint');
        html += `<button type="button" class="${cls.join(' ')}" data-cell="${key}" data-r="${r}" data-c="${c}" data-kind="${kind}"${extra} ${disabled ? 'disabled' : ''} tabindex="-1" aria-label="${aria}">${inner}</button>`;
      }
    }
    cellsEl.innerHTML = html;
  }

  function updateHintCell(): void {
    hintCell = null;
    if (state.status !== 'playing') return;
    if (state.coins < TOWER_MAZE_TOWERS.arrow.cost) return;
    const def = towerMazeMap(state.mapId);
    const path = currentPath(state);
    const towerKeys = new Set(state.towers.map((t) => `${t.r}-${t.c}`));
    const enemyCells = new Set(state.enemies.map((e) => `${e.cell.r}-${e.cell.c}`));
    let bestCell: string | null = null;
    let bestScore = -1;
    const seen = new Set<string>();
    for (const cell of path) {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const r = cell.r + dr;
          const c = cell.c + dc;
          if (r < 0 || c < 0 || r >= def.rows || c >= def.cols) continue;
          const key = `${r}-${c}`;
          if (seen.has(key) || towerKeys.has(key) || enemyCells.has(key)) continue;
          if ((def.grid[r]?.[c] ?? '#') !== '.') continue;
          seen.add(key);
          let score = 0;
          for (const pc of path) {
            const dist = Math.max(Math.abs(pc.r - r), Math.abs(pc.c - c));
            if (dist <= 2) score += 3 - dist;
          }
          if (score > bestScore) {
            bestScore = score;
            bestCell = key;
          }
        }
      }
    }
    hintCell = bestCell;
  }

  function renderFoes(): void {
    const def = towerMazeMap(state.mapId);
    const alive = new Map<number, (typeof state.enemies)[number]>();
    for (const e of state.enemies) alive.set(e.id, e);
    for (const node of Array.from(foesEl.querySelectorAll<HTMLElement>('[data-foe-id]'))) {
      const id = Number(node.dataset.foeId);
      if (!alive.has(id)) node.remove();
    }
    for (const e of state.enemies) {
      let node = foesEl.querySelector<HTMLElement>(`[data-foe-id="${e.id}"]`);
      if (!node) {
        node = document.createElement('span');
        node.dataset.foeId = String(e.id);
        node.className = `gtm-foe gtm-foe--${e.kind}`;
        const spec = MAZE_ENEMIES[e.kind];
        node.innerHTML = `<span class="gtm-foe__glyph">${spec.glyph}</span><i class="gtm-foe__hp"><b></b></i>`;
        node.title = spec.name;
        foesEl.appendChild(node);
      }
      const pos = enemyPosition(e);
      node.style.left = `${(pos.x / def.cols) * 100}%`;
      node.style.top = `${(pos.y / def.rows) * 100}%`;
      node.classList.toggle('is-slow', e.slowLeftMs > 0);
      node.classList.toggle('is-boss', e.kind === 'boss');
      const bar = node.querySelector<HTMLElement>('.gtm-foe__hp b');
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100))}%`;
    }
  }

  function fxShot(ev: Extract<EventTowerMaze, { type: 'shot' }>): void {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', String(ev.from.x));
    line.setAttribute('y1', String(ev.from.y));
    line.setAttribute('x2', String(ev.to.x));
    line.setAttribute('y2', String(ev.to.y));
    line.setAttribute('class', `gtm-shot gtm-shot--${ev.kind}`);
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    fxEl.appendChild(line);
    window.setTimeout(() => line.remove(), 170);
  }

  function fxKillAt(x: number, y: number, text: string, kind: 'gold' | 'burst' | 'hit'): void {
    const def = towerMazeMap(state.mapId);
    const el = document.createElement('span');
    el.className = `gtm-pop gtm-pop--${kind}`;
    el.textContent = text;
    el.style.left = `${(x / def.cols) * 100}%`;
    el.style.top = `${(y / def.rows) * 100}%`;
    foesEl.appendChild(el);
    window.setTimeout(() => el.remove(), 720);
  }

  function handleEvents(events: readonly EventTowerMaze[]): void {
    for (const ev of events) {
      if (ev.type === 'built') {
        sfx.play('place');
        fxKillAt(ev.c + 0.5, ev.r + 0.5, '-', 'hit');
      } else if (ev.type === 'upgraded') {
        sfx.play('merge');
        fxKillAt(ev.c + 0.5, ev.r + 0.5, 'MAX', 'hit');
        pulseClass(coinsEl, 'is-bumped');
      } else if (ev.type === 'invalid') {
        sfx.play('bump');
        chrome.toast(INVALID_TEXT[ev.reason], 1500);
      } else if (ev.type === 'wave-start') {
        sfx.play('open');
        chrome.toast(`第 ${ev.wave} 波来袭${ev.wave === GUARD_WAVES && state.rule === 'guard' ? ' · 巨像压阵' : ''}`, 1600);
      } else if (ev.type === 'shot') {
        fxShot(ev);
      } else if (ev.type === 'kill') {
        sfx.play('gold');
        fxKillAt(ev.x, ev.y, `+${ev.bounty}`, 'gold');
        fxKillAt(ev.x, ev.y, '✦', 'burst');
      } else if (ev.type === 'leak') {
        sfx.play('warn');
        hapticCue('fail');
        stageEl.classList.add('is-shake');
        window.setTimeout(() => stageEl.classList.remove('is-shake'), 260);
        fxKillAt(defEndPos().x, defEndPos().y, `-${ev.leak}♥`, 'hit');
        chrome.toast(`漏怪！生命 -${ev.leak}`, 1400);
      } else if (ev.type === 'wave-clear') {
        sfx.play('success');
        chrome.toast(`第 ${ev.wave} 波清空，奖励 +${ev.bonus} 金币`, 1800);
      } else if (ev.type === 'won' || ev.type === 'lost') {
        commitBest();
        if (ev.type === 'won') {
          sfx.play(isNewBest ? 'record' : 'win');
          hapticCue(isNewBest ? 'record' : 'success');
        } else {
          sfx.play('over');
          hapticCue('fail');
        }
        showResultModal(ev.type === 'won');
      }
    }
  }

  function defEndPos(): { x: number; y: number } {
    const def = towerMazeMap(state.mapId);
    return { x: def.end.c + 0.5, y: def.end.r + 0.5 };
  }

  // ---------- flow ----------

  function commitBest(): void {
    const summary = towerMazeSummary(state);
    if (!best || summary.score > best.score) {
      best = { score: summary.score, wave: summary.wave, lives: summary.lives, kills: summary.kills };
      store.save(bestSlotFor(config), best);
      isNewBest = true;
    }
  }

  function showResultModal(won: boolean): void {
    if (dialog.isOpen) return;
    const summary = towerMazeSummary(state);
    const def = towerMazeMap(state.mapId);
    setText(modalEyebrow, `${won ? 'MAZE DEFENDED' : 'MAZE BREACHED'}${isNewBest ? ' · NEW BEST' : ''}`);
    setText(modalTitle, won ? `守住了！${state.rule === 'guard' ? ` · ${GUARD_WAVES} 波` : ''}` : '迷宫失守');
    setText(
      modalText,
      `${def.name} · ${ruleLabel(state.rule)}｜清波 ${summary.wave} 波 · 击杀 ${summary.kills} · 漏怪 ${summary.leaks} · 存活 ${summary.lives}/${state.maxLives} 生命｜路径 ${summary.pathCells} 格 · ${summary.towers} 座塔`,
    );
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? `${best.score} · 第 ${best.wave} 波` : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '换一张地图');
    stageEl.dataset.modalOpen = '1';
    dialog.open();
  }

  function newGame(override?: Partial<ConfigTowerMaze>): void {
    config = normalizeConfigTowerMaze({ ...config, ...(override ?? {}) });
    state = createStateTowerMaze(config);
    best = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
    isNewBest = false;
    speedMult = 1;
    hintCell = null;
    lastHud = '';
    lastDataset = '';
    dialog.close();
    fxEl.innerHTML = '';
    foesEl.innerHTML = '';
    stageEl.classList.remove('is-shake');
    stageEl.dataset.modalOpen = '0';
    renderBoard();
    updateHintCell();
    renderBoard();
    updateHud(true);
    renderFoes();
    const def = towerMazeMap(state.mapId);
    chrome.toast(`${def.name} · ${ruleLabel(state.rule)} — ${def.tagline}`, 2400);
  }

  function selectKind(kind: TowerMazeKind): void {
    if (selectedKind === kind) return;
    selectedKind = kind;
    sfx.play('select');
    updateHud(true);
  }

  function buildAt(r: number, c: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    const tower = state.towers.find((t) => t.r === r && t.c === c);
    const res = tower
      ? dispatchTowerMaze(state, { type: 'upgrade', r, c })
      : dispatchTowerMaze(state, { type: 'build', r, c, kind: selectedKind });
    state = res.state;
    handleEvents(res.events);
    hintCell = null;
    if (res.events.some((e) => e.type === 'built' || e.type === 'upgraded')) updateHintCell();
    renderBoard();
    updateHud(true);
    renderFoes();
  }

  function startWave(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.waveActive) return;
    const res = dispatchTowerMaze(state, { type: 'startWave' });
    state = res.state;
    handleEvents(res.events);
    renderBoard();
    updateHud(true);
  }

  function showHint(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.play('click');
    updateHintCell();
    renderBoard();
    if (hintCell) {
      const [r, c] = hintCell.split('-').map(Number) as [number, number];
      chrome.toast(`推荐在闪光格（第 ${r + 1} 行第 ${c + 1} 列）建塔，可覆盖更多弯道`, 2200);
    } else {
      chrome.toast(state.coins < TOWER_MAZE_TOWERS.arrow.cost ? `金币不足 ${TOWER_MAZE_TOWERS.arrow.cost}，先清掉来敌攒金币` : '暂时没有合适的建塔格', 1800);
    }
    updateHud(true);
  }

  function cycleSpeed(): void {
    speedMult = speedMult === 1 ? 2 : speedMult === 2 ? 3 : 1;
    sfx.play('click');
    updateHud(true);
  }

  // ---------- event wiring ----------

  cellsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-cell]');
    if (!btn || btn.disabled) return;
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);
    if (Number.isFinite(r) && Number.isFinite(c)) buildAt(r, c);
  });

  for (const kind of TOWER_ORDER) {
    pickButtons[kind].addEventListener('click', () => {
      sfx.unlock();
      selectKind(kind);
    });
  }
  btnWave.addEventListener('click', () => {
    sfx.unlock();
    startWave();
  });
  btnSpeed.addEventListener('click', cycleSpeed);
  btnHint.addEventListener('click', showHint);

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    const idx = MAP_ORDER.indexOf(config.map ?? 'meadow');
    const nextMap = MAP_ORDER[(idx + 1) % MAP_ORDER.length]!;
    newGame({ map: nextMap });
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === '1') selectKind('arrow');
    else if (k === '2') selectKind('frost');
    else if (k === '3') selectKind('cannon');
    else if (k === ' ' || k === 'enter') {
      if (document.activeElement instanceof HTMLElement && document.activeElement.closest('.modal')) return;
      e.preventDefault();
      startWave();
    } else if (k === 'h') showHint();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation loop ----------

  function stepSim(dtMs: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    if (!state.waveActive) return;
    const res = stepTowerMaze(state, dtMs * speedMult);
    state = res.state;
    handleEvents(res.events);
    if (res.events.length > 0) {
      const structural = res.events.some((e) => ['won', 'lost', 'wave-clear', 'wave-start'].includes(e.type));
      if (structural) {
        renderBoard();
        updateHud(true);
      }
    }
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        updateHud();
        renderFoes();
      },
      onError: (error) => console.error('[tower-maze] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}