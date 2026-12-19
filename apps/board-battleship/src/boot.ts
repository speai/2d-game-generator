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
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  BATTLESHIP_SIZE,
  createStateBattleship,
  dispatchBattleship,
  normalizeConfigBattleship,
  fleetRemaining,
  fleetHits,
  shipAt,
  type BattleshipEvent,
  type BattleshipFleet,
  type BattleshipLevel,
  type StateBattleship,
} from '@games/kernel-battleship';

export interface GameBattleshipOptions {
  level?: BattleshipLevel;
  fleet?: BattleshipFleet;
}

export interface BootBattleshipConfig {
  brand: BrandConfig;
  game?: GameBattleshipOptions;
}

const LEVEL_LABEL: Record<BattleshipLevel, string> = { easy: '简单', normal: '普通', hard: '困难' };
const FLEET_LABEL: Record<BattleshipFleet, string> = { light: '轻型舰队', full: '完整舰队' };
const CELL_COUNT = BATTLESHIP_SIZE * BATTLESHIP_SIZE;

export function bootBattleship({ brand, game }: BootBattleshipConfig): void {
  const cfg = normalizeConfigBattleship(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const winsSlot = `battleship:wins:${cfg.level}:${cfg.fleet}`;
  const loadedWins = store.load<unknown>(winsSlot, 0);
  let wins = typeof loadedWins === 'number' && Number.isFinite(loadedWins) && loadedWins >= 0 ? Math.floor(loadedWins) : 0;
  const levelName = LEVEL_LABEL[cfg.level];
  const fleetName = FLEET_LABEL[cfg.fleet];

  const enemyGrid = $('#enemy-grid');
  const playerGrid = $('#player-grid');
  const statusEl = $('#status');
  const fleetEl = $('#st-fleet');
  const hitsEl = $('#st-hits');
  const shotsEl = $('#st-shots');
  const tabPlayer = $<HTMLButtonElement>('#tab-player');
  const tabEnemy = $<HTMLButtonElement>('#tab-enemy');
  const shuffleBtn = $<HTMLButtonElement>('#btn-shuffle');
  const startBtn = $<HTMLButtonElement>('#btn-start');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalHits = $('#modal-hits');
  const modalShots = $('#modal-shots');
  const modalWins = $('#modal-wins');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateBattleship = createStateBattleship(newSeed(), cfg);
  let view: 'player' | 'enemy' = 'player';
  let enemyTimer: number | undefined;
  let enemyToken = 0;
  let busy = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildGrid(grid: HTMLElement, side: 'enemy' | 'player'): void {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < CELL_COUNT; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bs-cell';
      b.dataset.i = String(i);
      b.dataset.side = side;
      frag.append(b);
    }
    grid.replaceChildren(frag);
  }

  buildGrid(enemyGrid, 'enemy');
  buildGrid(playerGrid, 'player');

  function coordLabel(i: number): string {
    const r = Math.floor(i / BATTLESHIP_SIZE);
    const c = i % BATTLESHIP_SIZE;
    return `第 ${r + 1} 行第 ${c + 1} 列`;
  }

  function render(): void {
    const showEnemy = view === 'enemy';
    enemyGrid.hidden = !showEnemy;
    playerGrid.hidden = showEnemy;
    tabEnemy.classList.toggle('is-active', showEnemy);
    tabPlayer.classList.toggle('is-active', !showEnemy);
    tabEnemy.setAttribute('aria-pressed', showEnemy ? 'true' : 'false');
    tabPlayer.setAttribute('aria-pressed', showEnemy ? 'false' : 'true');

    const canFire = state.phase === 'playing' && state.turn === 'player' && !busy && !dialog.isOpen;
    for (const el of enemyGrid.querySelectorAll<HTMLButtonElement>('.bs-cell')) {
      const i = Number(el.dataset.i);
      const mark = state.shotsOnEnemy[i] ?? 0;
      const cls = ['bs-cell'];
      if (mark === 1) cls.push('is-miss');
      else if (mark === 2) cls.push('is-hit');
      else if (mark === 3) cls.push('is-sunk');
      if (state.lastPlayerShot === i) cls.push('is-last');
      el.className = cls.join(' ');
      const markText = mark === 1 ? '未命中' : mark === 2 ? '命中' : mark === 3 ? '击沉' : '未探索';
      el.setAttribute('aria-label', `敌方${coordLabel(i)}，${markText}`);
      const blocked = !(canFire && mark === 0);
      el.disabled = blocked;
      el.setAttribute('aria-disabled', blocked ? 'true' : 'false');
    }

    for (const el of playerGrid.querySelectorAll<HTMLButtonElement>('.bs-cell')) {
      const i = Number(el.dataset.i);
      const r = Math.floor(i / BATTLESHIP_SIZE);
      const c = i % BATTLESHIP_SIZE;
      const mark = state.shotsOnPlayer[i] ?? 0;
      const ship = shipAt(state.playerShips, r, c);
      const cls = ['bs-cell'];
      if (ship) cls.push('is-ship');
      if (mark === 1) cls.push('is-miss');
      else if (mark === 2) cls.push('is-hit');
      else if (mark === 3) cls.push('is-sunk');
      if (state.lastEnemyShot === i) cls.push('is-last');
      el.className = cls.join(' ');
      const markText = mark === 1 ? '敌弹未命中' : mark === 2 ? '中弹' : mark === 3 ? '被击沉' : ship ? '我方舰船' : '我方海域';
      el.setAttribute('aria-label', `我方${coordLabel(i)}，${markText}`);
      el.disabled = true;
      el.setAttribute('aria-disabled', 'true');
    }

    const placing = state.phase === 'placing';
    shuffleBtn.disabled = !placing;
    startBtn.disabled = !placing;
    shuffleBtn.setAttribute('aria-disabled', placing ? 'false' : 'true');
    startBtn.setAttribute('aria-disabled', placing ? 'false' : 'true');
    shuffleBtn.hidden = !placing;
    startBtn.hidden = !placing;
  }

  function updateHud(): void {
    setText(fleetEl, String(fleetRemaining(state.enemyShips)));
    setText(hitsEl, String(fleetHits(state.enemyShips)));
    setText(shotsEl, String(state.playerShots));
  }

  function setStatus(): void {
    if (state.phase === 'placing') setText(statusEl, '换阵后点击「开始作战」');
    else if (state.phase === 'ended') setText(statusEl, state.winner === 'player' ? '敌舰全部击沉！' : '我方舰队覆没');
    else if (state.turn === 'enemy' || busy) setText(statusEl, '敌方开火中…');
    else setText(statusEl, '轮到你开火 · 点击敌方海域');
  }

  function clearEnemyTimer(): void {
    enemyToken += 1;
    if (enemyTimer !== undefined) {
      window.clearTimeout(enemyTimer);
      enemyTimer = undefined;
    }
    busy = false;
  }

  function showEndModal(): void {
    const won = state.winner === 'player';
    if (won) {
      wins += 1;
      store.save(winsSlot, wins);
    }
    const hits = fleetHits(state.enemyShips);
    setText(modalEyebrow, won ? 'VICTORY' : 'DEFEAT');
    setText(modalTitle, won ? '舰队胜利！' : '舰队失利');
    setText(
      modalText,
      `${levelName} · ${fleetName} · 你开火 ${state.playerShots} 次命中 ${hits} 次，敌方开火 ${state.enemyShots} 次`,
    );
    setText(modalHits, String(hits));
    setText(modalShots, String(state.playerShots));
    setText(modalWins, String(wins));
    updateHud();
    dialog.open();
    if (won) {
      sfx.play('record');
      hapticCue('success');
    } else {
      sfx.play('fail');
      hapticCue('fail');
    }
  }

  function react(events: BattleshipEvent[], byEnemy = false): void {
    for (const ev of events) {
      if (ev.type === 'shuffled') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'started') {
        sfx.play('spawn');
      } else if (ev.type === 'fired') {
        if (ev.by === 'player') {
          if (ev.result === 'miss') {
            sfx.play('mismatch');
            hapticCue('tap');
            chrome.toast('未命中', 900);
          } else if (ev.result === 'hit') {
            sfx.play('match');
            hapticCue('hit');
            chrome.toast('命中！', 1000);
          } else {
            sfx.play('success');
            hapticCue('combo');
            chrome.toast('击沉一艘敌舰！', 1300);
          }
        } else if (byEnemy) {
          if (ev.result === 'miss') {
            sfx.play('placeAi');
            chrome.toast('敌方未命中', 900);
          } else if (ev.result === 'hit') {
            sfx.play('fail');
            hapticCue('fail');
            chrome.toast('我方舰船被命中！', 1200);
          } else {
            sfx.play('fail');
            hapticCue('warning');
            chrome.toast('我方一艘舰船被击沉！', 1400);
          }
        }
      }
    }
  }

  function scheduleEnemy(delay = 430): void {
    if (state.phase !== 'playing' || state.turn !== 'enemy' || dialog.isOpen) {
      busy = false;
      render();
      setStatus();
      return;
    }
    busy = true;
    enemyToken += 1;
    const token = enemyToken;
    render();
    setStatus();
    if (enemyTimer !== undefined) window.clearTimeout(enemyTimer);
    enemyTimer = window.setTimeout(() => {
      enemyTimer = undefined;
      if (token !== enemyToken) return;
      if (dialog.isOpen || state.phase !== 'playing' || state.turn !== 'enemy') return;
      const res = dispatchBattleship(state, { type: 'enemy-fire' });
      state = res.state;
      busy = false;
      let hitPlayer = false;
      for (const ev of res.events) if (ev.type === 'fired' && ev.result !== 'miss') hitPlayer = true;
      react(res.events, true);
      if (hitPlayer) view = 'player';
      render();
      updateHud();
      if (state.phase === 'ended') {
        showEndModal();
      } else {
        setStatus();
      }
    }, delay);
  }

  function fireAt(i: number): void {
    if (dialog.isOpen || busy || state.phase !== 'playing' || state.turn !== 'player') return;
    const r = Math.floor(i / BATTLESHIP_SIZE);
    const c = i % BATTLESHIP_SIZE;
    if (state.shotsOnEnemy[i] !== 0) return;
    sfx.unlock();
    const res = dispatchBattleship(state, { type: 'fire', r, c });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    if (state.phase === 'ended') {
      showEndModal();
    } else {
      scheduleEnemy();
    }
  }

  function shuffleFleet(): void {
    if (dialog.isOpen || state.phase !== 'placing') return;
    sfx.unlock();
    const res = dispatchBattleship(state, { type: 'shuffle' });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    chrome.toast('已重新排阵', 1000);
  }

  function startBattle(): void {
    if (dialog.isOpen || state.phase !== 'placing') return;
    sfx.unlock();
    const res = dispatchBattleship(state, { type: 'start' });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    view = 'enemy';
    render();
    updateHud();
    setStatus();
    chrome.toast(`${levelName} · ${fleetName} · 开火！`, 1500);
  }

  function setView(next: 'player' | 'enemy'): void {
    if (view === next) return;
    view = next;
    sfx.play('click');
    render();
  }

  function newGame(): void {
    clearEnemyTimer();
    dialog.close();
    state = createStateBattleship(newSeed(), cfg);
    view = 'player';
    busy = false;
    render();
    updateHud();
    setStatus();
    chrome.toast(`${levelName} · ${fleetName}`, 1500);
  }

  tabPlayer.addEventListener('click', () => setView('player'));
  tabEnemy.addEventListener('click', () => setView('enemy'));
  shuffleBtn.addEventListener('click', shuffleFleet);
  startBtn.addEventListener('click', startBattle);
  enemyGrid.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.bs-cell');
    if (!target || !enemyGrid.contains(target)) return;
    fireAt(Number(target.dataset.i));
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  render();
  updateHud();
  setStatus();
  pulseClass(shotsEl, 'is-bumped');
  chrome.toast(`${levelName} · ${fleetName}`, 1500);
}