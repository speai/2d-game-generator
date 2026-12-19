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
  createStateRoguelikeGrid,
  dispatchRoguelikeGrid,
  normalizeConfigRoguelikeGrid,
  roguelikeGridScore,
  type ConfigRoguelikeGrid,
  type StateRoguelikeGrid,
} from '@games/kernel-roguelike-grid';

export type GameDungeonOptions = ConfigRoguelikeGrid;

export interface BootDungeonConfig {
  brand: BrandConfig;
  game?: GameDungeonOptions;
}

const DIRS: Record<string, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export function bootDungeon({ brand, game }: BootDungeonConfig): void {
  const cfg = normalizeConfigRoguelikeGrid(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'mystery' });
  const bestSlot = `roguelike-grid:best:${cfg.dungeon}:${cfg.enemies}`;
  let bestScore = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestScore) || bestScore < 0) bestScore = 0;

  const hpEl = $('#hp');
  const goldEl = $('#gold');
  const turnEl = $('#turn');
  const floorEl = $('#floor');
  const boardEl = $('#board');
  const logEl = $('#log');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateRoguelikeGrid = createStateRoguelikeGrid(cfg, newSeed());
  let cells: HTMLElement[] = [];
  let modalShown = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    const n = state.size;
    boardEl.style.setProperty('--n', String(n));
    boardEl.dataset.size = String(n);
    boardEl.innerHTML = '';
    cells = [];
    const frag = document.createDocumentFragment();
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const cell = document.createElement('div');
        cell.className = 'dcell';
        cell.dataset.i = String(y * n + x);
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-label', `第 ${y + 1} 行第 ${x + 1} 列`);
        frag.appendChild(cell);
        cells.push(cell);
      }
    }
    boardEl.appendChild(frag);
  }

  function renderBoard(): void {
    const n = state.size;
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i] as HTMLElement;
      el.className = 'dcell';
      el.textContent = '';
    }
    state.walls.forEach((wall, i) => {
      if (wall) {
        const el = cells[i];
        if (el) {
          el.classList.add('is-wall');
          el.textContent = '▦';
        }
      }
    });
    const exitIdx = state.exit.y * n + state.exit.x;
    if (cells[exitIdx]) {
      cells[exitIdx]!.classList.add('is-exit');
      cells[exitIdx]!.textContent = '🚪';
    }
    for (const p of state.pickups) {
      if (p.taken) continue;
      const el = cells[p.y * n + p.x];
      if (!el) continue;
      el.classList.add('is-pickup');
      el.textContent = p.kind === 'potion' ? '🧪' : '💎';
    }
    for (const e of state.enemies) {
      const el = cells[e.y * n + e.x];
      if (!el) continue;
      el.classList.add('is-enemy');
      el.textContent = '👹';
      el.dataset.hp = `${e.hp}/${e.maxHp}`;
    }
    const pIdx = state.player.y * n + state.player.x;
    if (cells[pIdx]) {
      cells[pIdx]!.classList.add('is-player');
      cells[pIdx]!.textContent = '🧙';
    }
  }

  function render(): void {
    setText(hpEl, `${Math.max(0, state.run.hp)}/${state.run.maxHp}`);
    setText(goldEl, String(state.run.gold));
    setText(turnEl, String(state.turn));
    setText(floorEl, `${state.run.floor}/${state.run.totalFloors}`);
    setText(logEl, state.log);
    renderBoard();
  }

  function finish(): void {
    if (modalShown) return;
    modalShown = true;
    const won = state.status === 'won';
    const score = roguelikeGridScore(state);
    let record = false;
    if (score > bestScore) {
      bestScore = score;
      store.save(bestSlot, bestScore);
      record = won;
    }
    render();
    sfx.play(won ? 'success' : 'fail');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue(won ? 'success' : 'fail');
    setText(modalEyebrow, won ? 'ESCAPED' : 'DEFEATED');
    setText(modalTitle, won ? '找到出口，地牢通关！' : '倒在了怪物爪下');
    setText(modalText, won ? `生命 ${state.run.hp}/${state.run.maxHp} · 金币 ${state.run.gold} · ${state.turn} 回合${record ? ' · 新纪录！' : ''}` : `坚持了 ${state.turn} 回合，试试绕开怪物或先拿药水。`);
    setText(modalScore, String(score));
    setText(modalBest, bestScore > 0 ? String(bestScore) : '—');
    pulseClass(modalScore, 'is-bumped');
    dialog.open();
  }

  function move(dir: string): void {
    if (state.status !== 'playing') return;
    const d = DIRS[dir];
    if (!d) return;
    sfx.unlock();
    const res = dispatchRoguelikeGrid(state, { type: 'move', dx: d.dx, dy: d.dy });
    if (res.events.length === 1 && res.events[0]?.type === 'blocked') {
      sfx.play('fail');
      hapticCue('warning');
      const p = boardEl.querySelector<HTMLElement>('.dcell.is-player');
      if (p) pulseClass(p, 'is-bumped');
      return;
    }
    state = res.state;
    sfx.play('step');
    hapticCue('step');
    for (const ev of res.events) {
      if (ev.type === 'attack') {
        sfx.play('hit');
        hapticCue('hit');
      } else if (ev.type === 'kill') {
        sfx.play('match');
      } else if (ev.type === 'hurt') {
        pulseClass(hpEl, 'is-bumped');
        hapticCue('fail');
      } else if (ev.type === 'pickup') {
        sfx.play('open');
        chrome.toast(ev.text, 1600);
      } else if (ev.type === 'won' || ev.type === 'lost') {
        finish();
      }
    }
    render();
  }

  function newGame(): void {
    dialog.close();
    modalShown = false;
    state = createStateRoguelikeGrid(cfg, newSeed());
    buildBoard();
    render();
    chrome.toast(`${cfg.dungeon === 'large' ? '8×8 大地牢' : '6×6 小地牢'} · ${state.enemies.length} 只怪物`, 1600);
  }

  boardEl.addEventListener('click', () => {
    if (state.status === 'playing') chrome.toast('使用方向键、WASD 或下方方向按钮移动', 1200);
  });
  document.querySelectorAll<HTMLButtonElement>('.dg-dpad .dpad__btn').forEach((btn) => {
    btn.addEventListener('click', () => move(btn.dataset.dir ?? ''));
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    const map: Record<string, string> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
    };
    const dir = map[e.key];
    if (!dir) return;
    if (document.querySelector('#modal.is-open')) return;
    e.preventDefault();
    move(dir);
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  newGame();
}