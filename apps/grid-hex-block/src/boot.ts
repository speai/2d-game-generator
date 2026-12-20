import { SaveStore } from '@games/core';
import {
  $,
  setText,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import { hexKey, hexToPixel, type Hex } from '@games/space';
import {
  createStateHexBlock,
  dispatchHexBlock,
  findHexPlacements,
  hexBlockCells,
  hexBlockCellCount,
  normalizeConfigHexBlock,
  type HexBlockResult,
  type HexConfig,
  type HexPiece,
  type HexShapePack,
  type HexSize,
  type StateHexBlock,
} from '@games/kernel-hex-block';

export interface GameHexBlockOptions {
  size?: HexSize;
  shapes?: HexShapePack;
}

export interface BootHexBlockConfig {
  brand: BrandConfig;
  game?: GameHexBlockOptions;
}

const RESULT_PAUSE_MS = 440;
const SVG_NS = 'http://www.w3.org/2000/svg';
const STATUS_DEFAULT = '从下方选择一块拼块，再点按棋盘上的高亮锚点';
const PIECE_NAMES: Record<string, string> = {
  dot: '单格',
  duo: '连二',
  line3: '直三',
  bend3: '弯三',
  rhomb4: '菱四',
  zig4: '折四',
  fork4: '叉四',
};
const COLOR_HEX: Record<number, string> = {
  1: '#fb7185',
  2: '#f59e0b',
  3: '#34d399',
  4: '#60a5fa',
  5: '#a78bfa',
  6: '#22d3ee',
};

function pieceName(shape: string): string {
  return PIECE_NAMES[shape] ?? shape;
}

export function bootHexBlock({ brand, game }: BootHexBlockConfig): void {
  const cfg: HexConfig = normalizeConfigHexBlock(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `hex:best:${cfg.size}:${cfg.shapes}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const svg = $<SVGSVGElement>('#hex-svg');
  const trayEl = $('#tray');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const linesEl = $('#lines');
  const chainEl = $('#chain');
  const bestEl = $('#best');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateHexBlock = createStateHexBlock(newSeed(), cfg);
  const boardCells = hexBlockCells(cfg.size);
  const cellEls = new Map<string, SVGPolygonElement>();
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let statusText = STATUS_DEFAULT;
  let lastEvent = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Record<string, string>): SVGElementTagNameMap[K] {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function hexCorners(cx: number, cy: number, size: number): string {
    const pts: string[] = [];
    for (let k = 0; k < 6; k++) {
      const ang = ((-90 + 60 * k) * Math.PI) / 180;
      pts.push(`${(cx + size * Math.cos(ang)).toFixed(3)},${(cy + size * Math.sin(ang)).toFixed(3)}`);
    }
    return pts.join(' ');
  }

  function buildBoard(): void {
    svg.innerHTML = '';
    cellEls.clear();
    const R = state.radius;
    const sqrt3 = Math.sqrt(3);
    const xMax = sqrt3 * R + sqrt3 / 2 + 0.25;
    const yMax = 1.5 * R + 1 + 0.25;
    svg.setAttribute('viewBox', `${(-xMax).toFixed(3)} ${(-yMax).toFixed(3)} ${(2 * xMax).toFixed(3)} ${(2 * yMax).toFixed(3)}`);

    for (const cell of boardCells) {
      const key = hexKey(cell.q, cell.r);
      const p = hexToPixel(cell, 1);
      const poly = svgEl('polygon', {
        class: 'ghb-cell',
        points: hexCorners(p.x, p.y, 0.955),
        'data-q': String(cell.q),
        'data-r': String(cell.r),
        'data-key': key,
        'data-color': '0',
      });
      svg.appendChild(poly);
      cellEls.set(key, poly);
    }
  }

  function makeMiniSvg(piece: HexPiece): SVGSVGElement {
    const mini = svgEl('svg', { class: 'ghb-piece__mini', 'aria-hidden': 'true' });
    const centers = piece.cells.map((o) => hexToPixel({ q: o.dq, r: o.dr }, 0.55));
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of centers) {
      minX = Math.min(minX, c.x - 0.55);
      maxX = Math.max(maxX, c.x + 0.55);
      minY = Math.min(minY, c.y - 0.55);
      maxY = Math.max(maxY, c.y + 0.55);
    }
    const pad = 0.08;
    mini.setAttribute('viewBox', `${(minX - pad).toFixed(2)} ${(minY - pad).toFixed(2)} ${(maxX - minX + pad * 2).toFixed(2)} ${(maxY - minY + pad * 2).toFixed(2)}`);
    mini.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    const fill = COLOR_HEX[piece.color] ?? '#fb7185';
    for (const c of centers) {
      mini.appendChild(svgEl('polygon', { points: hexCorners(c.x, c.y, 0.5), fill }));
    }
    return mini;
  }

  function buildTray(): void {
    trayEl.innerHTML = '';
    state.queue.forEach((piece, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ghb-piece ghb-piece--c${piece.color}${state.selected === index ? ' is-selected' : ''}`;
      btn.dataset.index = String(index);
      btn.dataset.shape = piece.shape;
      btn.setAttribute('aria-pressed', state.selected === index ? 'true' : 'false');
      btn.setAttribute(
        'aria-label',
        `拼块 ${index + 1}：${pieceName(piece.shape)}，${piece.cells.length} 格${state.selected === index ? '，已选中' : ''}`,
      );
      btn.disabled = state.status !== 'playing';
      btn.appendChild(makeMiniSvg(piece));
      const name = document.createElement('span');
      name.className = 'ghb-piece__name';
      name.textContent = `${pieceName(piece.shape)} · ${piece.cells.length}格`;
      btn.appendChild(name);
      trayEl.appendChild(btn);
    });
  }

  function formatCells(cells: Hex[]): string {
    return cells.map((c) => `${c.q},${c.r}`).join(';');
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(linesEl, String(state.lines));
    setText(chainEl, `x${state.chain}`);
    setText(bestEl, String(best));
    setText(statusEl, statusText);

    const anchorKeys = new Set<string>();
    if (state.status === 'playing' && state.selected >= 0) {
      for (const a of findHexPlacements(state, state.selected)) anchorKeys.add(hexKey(a.q, a.r));
    }

    let occupied = 0;
    for (const cell of boardCells) {
      const key = hexKey(cell.q, cell.r);
      const poly = cellEls.get(key);
      if (!poly) continue;
      const color = state.board[key] ?? 0;
      if (color > 0) occupied++;
      const isAnchor = anchorKeys.has(key);
      poly.setAttribute('data-color', String(color));
      poly.setAttribute('data-anchor', isAnchor ? '1' : '0');
      poly.setAttribute(
        'class',
        `ghb-cell${color > 0 ? ' is-filled' : ' is-empty'}${isAnchor ? ' is-anchor' : ''}`,
      );
      poly.setAttribute(
        'aria-label',
        color > 0
          ? `六边形格 ${cell.q},${cell.r}，已占用`
          : `六边形格 ${cell.q},${cell.r}，空位${isAnchor ? '，可放置锚点' : ''}`,
      );
    }

    buildTray();

    stageEl.dataset.status = state.status;
    stageEl.dataset.size = String(state.radius);
    stageEl.dataset.radius = String(state.radius);
    stageEl.dataset.cells = String(hexBlockCellCount(state.radius));
    stageEl.dataset.shapes = state.shapes;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.lines = String(state.lines);
    stageEl.dataset.cleared = String(state.cleared);
    stageEl.dataset.placements = String(state.placements);
    stageEl.dataset.chain = String(state.chain);
    stageEl.dataset.bestChain = String(state.bestChain);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.best = String(best);
    stageEl.dataset.selected = String(state.selected);
    stageEl.dataset.occupied = String(occupied);
    stageEl.dataset.queue = state.queue.map((p) => p.shape).join(',');
    stageEl.dataset.queueColors = state.queue.map((p) => String(p.color)).join(',');
    stageEl.dataset.anchors = Array.from(anchorKeys).join(';');
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.over = state.status === 'done' ? '1' : '0';
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastLines = String(state.lastLines);
    stageEl.dataset.lastCells = formatCells(state.lastCells);
    stageEl.dataset.lastPiece = state.lastPiece;
    stageEl.dataset.lastAnchor = state.lastAnchor ? `${state.lastAnchor.q},${state.lastAnchor.r}` : '';
    stageEl.dataset.lastVia = state.lastVia ?? '';
  }

  function finish(): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    sfx.play('over');
    hapticCue('warning');
    if (record) sfx.play('record', { delay: 0.24 });
    lastEvent = 'over';
    statusText = `拼盘结束 · 得分 ${state.score}`;
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'BOARD FULL');
      setText(modalTitle, '拼盘结束！');
      setText(
        modalText,
        `半径 ${state.radius} 棋盘（${hexBlockCellCount(state.radius)} 格） · ${state.shapes === 'full' ? '完整形状包' : '基础形状包'} · 落子 ${state.placements} 次 · 消除 ${state.lines} 条线 · 最高连击 x${state.bestChain}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleResult(res: HexBlockResult): void {
    const events = res.events;
    const has = (ev: string) => events.includes(ev);
    if (has('blocked')) {
      state = res.state;
      lastEvent = 'blocked';
      sfx.play('bump');
      statusText = state.selected >= 0 ? '这个位置放不下，换一个高亮锚点试试' : '先在下方点选一块拼块，再点棋盘高亮锚点';
      render();
      return;
    }
    state = res.state;
    if (has('over')) {
      if (has('clear')) sfx.play('merge');
      finish();
      return;
    }
    if (has('clear')) {
      lastEvent = 'clear';
      sfx.play(state.chain > 1 ? 'combo' : 'merge');
      hapticCue(state.chain > 1 ? 'combo' : 'tap');
      statusText = `消除 ${state.lastLines} 条线 · +${state.lastPoints} 分${state.chain > 1 ? ` · 连击 x${state.chain}` : ''}${has('hint') ? ' · 来自提示' : ''}`;
    } else if (has('hint')) {
      lastEvent = 'place';
      sfx.play('merge');
      hapticCue('tap');
      statusText = `提示：已放好「${pieceName(state.lastPiece)}」`;
    } else if (has('place')) {
      lastEvent = 'place';
      sfx.play('tap');
      hapticCue('tap');
      statusText = `已放置「${pieceName(state.lastPiece)}」 · 得分 ${state.score}`;
    } else if (has('select')) {
      lastEvent = 'select';
      sfx.play('click');
      const piece = state.queue[state.selected];
      statusText = piece
        ? `已选中「${pieceName(piece.shape)}」，点按棋盘高亮锚点放入`
        : '已选中拼块，点按棋盘高亮锚点放入';
    }
    render();
  }

  function selectPiece(index: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    handleResult(dispatchHexBlock(state, { type: 'select', index }));
  }

  function onBoardClick(e: MouseEvent): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const target = e.target instanceof Element ? e.target.closest('.ghb-cell') : null;
    if (!target) return;
    const q = Number(target.getAttribute('data-q'));
    const r = Number(target.getAttribute('data-r'));
    if (!Number.isInteger(q) || !Number.isInteger(r)) return;
    if (state.selected < 0) {
      sfx.play('bump');
      statusText = '先在下方点选一块拼块，再点棋盘高亮锚点';
      render();
      return;
    }
    handleResult(dispatchHexBlock(state, { type: 'place', index: state.selected, q, r }));
  }

  function hint(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    handleResult(dispatchHexBlock(state, { type: 'hint' }));
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateHexBlock(newSeed(), cfg);
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    buildBoard();
    render();
    chrome.toast(
      `半径 ${cfg.size} 棋盘（${hexBlockCellCount(cfg.size)} 格） · ${cfg.shapes === 'full' ? '完整形状包' : '基础形状包'}`,
      1600,
    );
  }

  function resetRound(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = dispatchHexBlock(state, { type: 'reset' }).state;
    statusText = '已重开本局 · 从下方选择一块拼块开始';
    lastEvent = '';
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  svg.addEventListener('click', onBoardClick);
  trayEl.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target.closest('.ghb-piece') : null;
    if (!target) return;
    const index = Number(target.getAttribute('data-index'));
    if (Number.isInteger(index)) selectPiece(index);
  });
  hintBtn.addEventListener('click', hint);
  resetBtn.addEventListener('click', () => {
    if (dialog.isOpen) return;
    sfx.unlock();
    resetRound();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    } else if (e.key === 'h' || e.key === 'H') {
      if (!e.repeat) hintBtn.click();
    }
  });

  buildBoard();
  newGame();
}