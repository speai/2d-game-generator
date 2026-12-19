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
  EMPTY,
  bestCheckersMove,
  checkersCounts,
  checkersLegalMoves,
  createStateCheckers,
  dispatchCheckers,
  isKing,
  isPlayableSquare,
  normalizeConfigCheckers,
  pieceSide,
  type CheckersEvent,
  type CheckersLevel,
  type CheckersMove,
  type StateCheckers,
} from '@games/kernel-checkers';
import { bindGridClicks, buildButtonGrid, setClasses } from '@games/grid-ui';

export interface GameCheckersOptions {
  level?: CheckersLevel;
}

export interface BootCheckersConfig {
  brand: BrandConfig;
  game?: GameCheckersOptions;
}

const LEVEL_LABEL: Record<CheckersLevel, string> = { easy: '简单', normal: '普通', hard: '困难' };
const AI_DELAY: Record<CheckersLevel, number> = { easy: 280, normal: 360, hard: 460 };

function pieceName(piece: number): string {
  const side = pieceSide(piece);
  if (side === null) return '';
  if (side === 0) return isKing(piece) ? '黑王' : '黑兵';
  return isKing(piece) ? '白王' : '白兵';
}

export function bootCheckers({ brand, game }: BootCheckersConfig): void {
  const cfg = normalizeConfigCheckers(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const winsSlot = `checkers:wins:${cfg.level}`;
  const loadedWins = store.load<unknown>(winsSlot, 0);
  let wins =
    typeof loadedWins === 'number' && Number.isFinite(loadedWins) && loadedWins >= 0 ? Math.floor(loadedWins) : 0;
  const levelName = LEVEL_LABEL[cfg.level];

  const boardEl = $('#board');
  const statusEl = $('#status');
  const blackEl = $('#st-black');
  const whiteEl = $('#st-white');
  const movesEl = $('#st-moves');
  const winsEl = $('#st-wins');
  const undoBtn = $<HTMLButtonElement>('#btn-undo');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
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

  let state: StateCheckers = createStateCheckers({ level: cfg.level });
  let history: StateCheckers[] = [];
  let selected: { r: number; c: number } | null = null;
  let aiTimer: number | undefined;
  let aiToken = 0;
  let thinking = false;
  let cells: HTMLButtonElement[][] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => resetGame() },
  });

  function buildBoard(): void {
    cells = buildButtonGrid(boardEl, 8, 8, {
      className: 'ck-cell',
      label: (r, c) => `第 ${r + 1} 行第 ${c + 1} 列`,
    });
  }

  function currentLegal(): CheckersMove[] {
    if (state.status !== 'playing' || state.turn !== 0 || thinking) return [];
    return checkersLegalMoves(state);
  }

  function render(): void {
    const allLegal = currentLegal();
    const selectedMoves = selected
      ? allLegal.filter((m) => m.from.r === selected!.r && m.from.c === selected!.c)
      : [];
    const targetByKey = new Map<string, CheckersMove>();
    for (const m of selectedMoves) targetByKey.set(`${m.to.r},${m.to.c}`, m);
    const last = state.lastMove;
    const lastFrom = last ? `${last.from.r},${last.from.c}` : '';
    const lastTo = last ? `${last.to.r},${last.to.c}` : '';
    const lastCap = last?.capture ? `${last.capture.r},${last.capture.c}` : '';
    for (const row of cells) {
      for (const el of row) {
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        const key = `${r},${c}`;
        const playable = isPlayableSquare(r, c);
        const piece = state.board[r]![c]!;
        const side = pieceSide(piece);
        const target = targetByKey.get(key);
        const isSelected = !!selected && selected.r === r && selected.c === c;
        setClasses(el, 'ck-cell', {
          'is-light': !playable,
          'is-playable': playable,
          'is-black': side === 0,
          'is-white': side === 1,
          'is-king': side !== null && isKing(piece),
          'is-selected': isSelected,
          'is-target': !!target,
          'is-capture': !!target?.capture,
          'is-last': key === lastFrom || key === lastTo,
          'is-captured': key === lastCap,
        });
        const symbol = side === null ? '' : isKing(piece) ? '♛' : '●';
        if (el.textContent !== symbol) el.textContent = symbol;
        el.disabled = !playable;
        el.tabIndex = playable ? 0 : -1;
        let label = `第 ${r + 1} 行第 ${c + 1} 列`;
        if (!playable) {
          label += '，浅色格';
        } else {
          const name = pieceName(piece);
          label += `，${name || '空格'}`;
          if (isSelected) label += '，已选中';
          if (target) label += target.capture ? '，可跳过吃子' : '，可落子';
          if (key === lastFrom || key === lastTo) label += '，上一步经过';
        }
        el.setAttribute('aria-label', label);
        el.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        el.setAttribute('aria-disabled', !playable || state.status !== 'playing' ? 'true' : 'false');
      }
    }
    boardEl.setAttribute(
      'aria-label',
      `方格跳棋 8×8 棋盘，黑棋 ${checkersCounts(state).black} 枚，白棋 ${checkersCounts(state).white} 枚`,
    );
    undoBtn.disabled = history.length === 0 || thinking || dialog.isOpen || state.status !== 'playing';
    undoBtn.setAttribute('aria-disabled', undoBtn.disabled ? 'true' : 'false');
  }

  function updateHud(): void {
    const counts = checkersCounts(state);
    setText(blackEl, String(counts.black));
    setText(whiteEl, String(counts.white));
    setText(movesEl, String(state.plies));
    setText(winsEl, String(wins));
  }

  function setStatus(): void {
    if (state.status !== 'playing') return;
    if (thinking || state.turn === 1) {
      setText(statusEl, '白棋思考中…');
    } else if (selected) {
      setText(statusEl, '已选中棋子 · 点选高亮落点完成这一步');
    } else {
      setText(statusEl, '你执黑先行 · 点选棋子再点落点（有吃必吃）');
    }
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
    const counts = checkersCounts(state);
    const won = state.status === 'won' && state.winner === 0;
    const draw = state.status === 'draw';
    if (won) {
      wins += 1;
      store.save(winsSlot, wins);
    }
    setText(modalEyebrow, won ? 'YOU WIN' : draw ? 'DRAW' : 'AI WINS');
    setText(modalTitle, won ? '黑棋获胜！' : draw ? '和棋' : '白棋获胜');
    setText(
      modalText,
      `${levelName} · 共 ${state.plies} 步 · 黑 ${counts.black} : 白 ${counts.white}${draw ? ' · 连续 80 步未吃子' : ''}`,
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

  function react(events: CheckersEvent[], byHuman: boolean): void {
    for (const ev of events) {
      if (ev.type !== 'moved') continue;
      if (byHuman) {
        sfx.play(ev.move.capture ? 'match' : 'place');
        hapticCue(ev.move.capture ? 'combo' : 'tap');
        if (ev.move.promoted) chrome.toast('兵升为王！', 1300);
      } else {
        sfx.play(ev.move.capture ? 'flip' : 'placeAi');
        hapticCue('select');
        if (ev.move.promoted) chrome.toast('对手的兵升为王', 1300);
      }
    }
  }

  function scheduleAi(delay = AI_DELAY[cfg.level]): void {
    if (state.status !== 'playing' || state.turn !== 1 || dialog.isOpen) {
      thinking = false;
      render();
      setStatus();
      return;
    }
    thinking = true;
    aiToken += 1;
    const token = aiToken;
    render();
    updateHud();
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
      const best = bestCheckersMove(state);
      if (!best.move) {
        thinking = false;
        render();
        setStatus();
        return;
      }
      const res = dispatchCheckers(state, { type: 'move', from: best.move.from, to: best.move.to });
      if (res.state === state) {
        thinking = false;
        render();
        setStatus();
        return;
      }
      state = res.state;
      thinking = false;
      react(res.events, false);
      render();
      updateHud();
      if (state.status !== 'playing') {
        showEndModal();
      } else {
        setStatus();
      }
    }, delay);
  }

  function doHumanMove(move: CheckersMove): void {
    sfx.unlock();
    const res = dispatchCheckers(state, { type: 'move', from: move.from, to: move.to });
    if (res.state === state) return;
    history = [...history.slice(-49), state];
    state = res.state;
    selected = null;
    react(res.events, true);
    render();
    updateHud();
    if (state.status !== 'playing') {
      showEndModal();
    } else if (state.turn === 1) {
      scheduleAi();
    } else {
      setStatus();
    }
  }

  function selectCell(r: number, c: number): void {
    if (thinking || dialog.isOpen || state.status !== 'playing' || state.turn !== 0) return;
    if (!isPlayableSquare(r, c)) return;
    sfx.unlock();
    if (selected && selected.r === r && selected.c === c) {
      selected = null;
      sfx.play('click');
      render();
      setStatus();
      return;
    }
    if (selected) {
      const move = checkersLegalMoves(state).find(
        (m) => m.from.r === selected!.r && m.from.c === selected!.c && m.to.r === r && m.to.c === c,
      );
      if (move) {
        doHumanMove(move);
        return;
      }
    }
    const piece = state.board[r]![c]!;
    if (piece === EMPTY || pieceSide(piece) !== 0) {
      if (selected) {
        selected = null;
        render();
        setStatus();
      }
      return;
    }
    const all = checkersLegalMoves(state);
    const moves = all.filter((m) => m.from.r === r && m.from.c === c);
    if (moves.length === 0) {
      sfx.play('fail');
      hapticCue('fail');
      chrome.toast(all.some((m) => m.capture) ? '有吃子可走时必须先吃子' : '这枚棋子当前无路可走', 1400);
      return;
    }
    selected = { r, c };
    sfx.play('select');
    hapticCue('tap');
    render();
    setStatus();
  }

  function undo(): void {
    if (thinking || dialog.isOpen || history.length === 0) return;
    clearAi();
    const prev = history[history.length - 1]!;
    history = history.slice(0, -1);
    state = prev;
    selected = null;
    sfx.play('click');
    hapticCue('tap');
    render();
    updateHud();
    setStatus();
  }

  function resetGame(): void {
    clearAi();
    dialog.close();
    history = [];
    selected = null;
    state = createStateCheckers({ level: cfg.level });
    render();
    updateHud();
    setStatus();
    chrome.toast(`${levelName} · 你执黑先行`, 1400);
  }

  buildBoard();
  bindGridClicks(boardEl, '.ck-cell', (hit) => selectCell(hit.r, hit.c));
  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('click');
    resetGame();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    resetGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  render();
  updateHud();
  setStatus();
  pulseClass(winsEl, 'is-bumped');
  chrome.toast(`${levelName} · 你执黑先行`, 1400);
}