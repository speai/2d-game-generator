import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  createStateReversi,
  dispatchReversi,
  normalizeConfigReversi,
  reversiCounts,
  reversiLegalMoves,
  bestReversiMove,
  type ReversiEvent,
  type ReversiLevel,
  type StateReversi,
} from '@games/kernel-reversi';

export interface GameReversiOptions {
  size?: number;
  level?: ReversiLevel;
}

export interface BootReversiConfig {
  brand: BrandConfig;
  game?: GameReversiOptions;
}

const LEVEL_LABEL: Record<ReversiLevel, string> = { easy: '简单', normal: '普通', hard: '困难' };

export function bootReversi({ brand, game }: BootReversiConfig): void {
  const cfg = normalizeConfigReversi(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const winsSlot = `reversi:wins:${cfg.size}:${cfg.level}`;
  const loadedWins = store.load<unknown>(winsSlot, 0);
  let wins = typeof loadedWins === 'number' && Number.isFinite(loadedWins) && loadedWins >= 0 ? Math.floor(loadedWins) : 0;
  const levelName = LEVEL_LABEL[cfg.level];

  const boardEl = $('#board');
  const statusEl = $('#status');
  const blackEl = $('#st-black');
  const whiteEl = $('#st-white');
  const movesEl = $('#st-moves');
  const winsEl = $('#st-wins');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalBlack = $('#modal-black');
  const modalWhite = $('#modal-white');
  const modalWins = $('#modal-wins');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateReversi = createStateReversi(cfg);
  let history: StateReversi[] = [];
  let aiTimer: number | undefined;
  let aiToken = 0;
  let thinking = false;
  let builtSize = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildBoard(): void {
    if (builtSize === state.size) return;
    builtSize = state.size;
    boardEl.style.setProperty('--n', String(state.size));
    boardEl.replaceChildren();
    const frag = document.createDocumentFragment();
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rv-cell';
        b.dataset.r = String(r);
        b.dataset.c = String(c);
        frag.append(b);
      }
    }
    boardEl.append(frag);
  }

  function render(): void {
    buildBoard();
    const legal = state.status === 'playing' && state.turn === 0 && !thinking ? reversiLegalMoves(state.board, 0) : [];
    const legalKeys = new Set(legal.map((m) => `${m.r},${m.c}`));
    const flipKeys = new Set(state.lastFlips.map((f) => `${f.r},${f.c}`));
    const lastKey = state.lastMove ? `${state.lastMove.r},${state.lastMove.c}` : '';
    for (const el of boardEl.querySelectorAll<HTMLButtonElement>('.rv-cell')) {
      const r = Number(el.dataset.r);
      const c = Number(el.dataset.c);
      const v = state.board[r]![c];
      const key = `${r},${c}`;
      const cls = ['rv-cell'];
      if (v === 1) cls.push('is-black');
      else if (v === 2) cls.push('is-white');
      if (legalKeys.has(key)) cls.push('is-legal');
      if (key === lastKey) cls.push('is-last');
      if (flipKeys.has(key)) cls.push('is-flipped');
      el.className = cls.join(' ');
      const disc = v === 1 ? '黑子' : v === 2 ? '白子' : '空位';
      el.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${disc}${legalKeys.has(key) ? '，可落子' : ''}`);
      el.setAttribute('aria-disabled', legalKeys.has(key) ? 'false' : 'true');
    }
    undoBtn.disabled = history.length === 0 || thinking;
    undoBtn.setAttribute('aria-disabled', undoBtn.disabled ? 'true' : 'false');
  }

  function updateHud(): void {
    const counts = reversiCounts(state.board);
    setText(blackEl, String(counts.black));
    setText(whiteEl, String(counts.white));
    setText(movesEl, String(state.moves));
    setText(winsEl, String(wins));
  }

  function setStatus(): void {
    if (state.status === 'ended') return;
    if (thinking || state.turn === 1) setText(statusEl, '白棋思考中…');
    else setText(statusEl, '轮到你落子（执黑）');
  }

  function clearAi(): void {
    aiToken += 1;
    if (aiTimer !== undefined) {
      window.clearTimeout(aiTimer);
      aiTimer = undefined;
    }
    thinking = false;
  }

  function showEndModal(): void {
    const counts = reversiCounts(state.board);
    const won = state.winner === 0;
    const draw = state.winner === 'draw';
    if (won) {
      wins += 1;
      store.save(winsSlot, wins);
    }
    setText(modalEyebrow, won ? 'YOU WIN' : draw ? 'DRAW' : 'AI WINS');
    setText(modalTitle, won ? '你赢了！' : draw ? '势均力敌' : '白棋获胜');
    setText(
      modalText,
      `${cfg.size}×${cfg.size} · ${levelName} · 共 ${state.moves} 步 · 黑 ${counts.black} : 白 ${counts.white}`,
    );
    setText(modalBlack, String(counts.black));
    setText(modalWhite, String(counts.white));
    setText(modalWins, String(wins));
    updateHud();
    dialog.open();
    if (won) {
      sfx.play('record');
      hapticCue('success');
    } else if (draw) {
      sfx.play('success');
      hapticCue('tap');
    } else {
      sfx.play('fail');
      hapticCue('fail');
    }
  }

  function react(events: ReversiEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'placed') {
        if (ev.player === 0) {
          sfx.play(ev.flips.length >= 3 ? 'combo' : 'place');
          hapticCue(ev.flips.length >= 3 ? 'combo' : 'tap');
        } else {
          sfx.play(ev.flips.length >= 3 ? 'flip' : 'placeAi');
          hapticCue('select');
        }
      } else if (ev.type === 'passed') {
        chrome.toast(ev.player === 1 ? '白棋无处可落，自动跳过' : '黑棋无处可落，自动跳过', 1400);
        setText(statusEl, ev.player === 1 ? '白棋无子可落 · 你继续落子' : '你无子可落 · 白棋继续');
      } else if (ev.type === 'ended') {
        sfx.play('success');
      }
    }
  }

  function scheduleAi(delay = 280): void {
    if (state.status !== 'playing' || state.turn !== 1 || dialog.isOpen) {
      thinking = false;
      setStatus();
      render();
      return;
    }
    thinking = true;
    aiToken += 1;
    const token = aiToken;
    render();
    setStatus();
    if (aiTimer !== undefined) window.clearTimeout(aiTimer);
    aiTimer = window.setTimeout(() => {
      aiTimer = undefined;
      if (token !== aiToken) return;
      if (dialog.isOpen || state.status !== 'playing' || state.turn !== 1) {
        thinking = false;
        render();
        setStatus();
        return;
      }
      const move = bestReversiMove(state, cfg.level);
      if (!move) {
        thinking = false;
        render();
        setStatus();
        return;
      }
      const res = dispatchReversi(state, { type: 'place', r: move.r, c: move.c });
      state = res.state;
      thinking = false;
      react(res.events);
      render();
      updateHud();
      if (state.status === 'ended') {
        showEndModal();
      } else if (state.turn === 1) {
        scheduleAi(240);
      } else {
        setStatus();
      }
    }, delay);
  }

  function humanPlace(r: number, c: number): void {
    if (thinking || dialog.isOpen || state.status !== 'playing' || state.turn !== 0) return;
    const legal = reversiLegalMoves(state.board, 0).some((m) => m.r === r && m.c === c);
    if (!legal) return;
    sfx.unlock();
    history = [...history.slice(-49), state];
    const res = dispatchReversi(state, { type: 'place', r, c });
    if (res.state === state) return;
    state = res.state;
    react(res.events);
    render();
    updateHud();
    if (state.status === 'ended') {
      showEndModal();
    } else if (state.turn === 1) {
      scheduleAi();
    } else {
      setStatus();
      render();
    }
  }

  function undo(): void {
    if (thinking || dialog.isOpen || history.length === 0) return;
    clearAi();
    sfx.play('click');
    hapticCue('tap');
    state = history[history.length - 1]!;
    history = history.slice(0, -1);
    setText(statusEl, '已悔棋 · 轮到你落子（执黑）');
    render();
    updateHud();
  }

  function newGame(): void {
    clearAi();
    dialog.close();
    history = [];
    state = createStateReversi(cfg);
    setText(statusEl, '轮到你落子（执黑）');
    render();
    updateHud();
    chrome.toast(`${cfg.size}×${cfg.size} · ${levelName}`, 1500);
  }

  boardEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.rv-cell');
    if (!target || !boardEl.contains(target)) return;
    humanPlace(Number(target.dataset.r), Number(target.dataset.c));
  });
  undoBtn.addEventListener('click', undo);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  render();
  updateHud();
  setText(statusEl, '轮到你落子（执黑）');
  pulseClass(movesEl, 'is-bumped');
  chrome.toast(`${cfg.size}×${cfg.size} · ${levelName}`, 1500);
}