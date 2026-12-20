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
import {
  TANGRAM_PIECE_ORDER,
  createStateTangram,
  dispatchTangram,
  normalizeConfigTangram,
  tangramPiecePolygon,
  tangramSilhouetteHull,
  type StateTangram,
  type TangramConfig,
  type TangramGuide,
  type TangramPieceId,
  type TangramShape,
} from '@games/kernel-tangram';

export interface GameTangramOptions {
  shape?: TangramShape;
  guide?: TangramGuide;
}

export interface BootTangramConfig {
  brand: BrandConfig;
  game?: GameTangramOptions;
}

const RESULT_PAUSE_MS = 440;
const SVG_NS = 'http://www.w3.org/2000/svg';
const STATUS_DEFAULT = '拖动拼块到上方剪影内，用旋转 / 翻转调整方向';
const PIECE_NAMES: Record<TangramPieceId, string> = {
  L1: '大三角 A',
  L2: '大三角 B',
  M: '中三角',
  Q: '正方形',
  S1: '小三角 A',
  S2: '小三角 B',
  P: '平行四边形',
};
const SHAPE_NAMES: Record<TangramShape, string> = {
  square: '经典方阵',
  triangle: '大三角',
  slant: '斜方板',
};

export function bootTangram({ brand, game }: BootTangramConfig): void {
  const cfg: TangramConfig = normalizeConfigTangram(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `tangram:best:${cfg.shape}:${cfg.guide}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const svg = $<SVGSVGElement>('#board');
  const statusEl = $('#status');
  const placedEl = $('#placed');
  const hintsEl = $('#hints');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const rotateBtn = $<HTMLButtonElement>('#btn-rotate');
  const flipBtn = $<HTMLButtonElement>('#btn-flip');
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

  let state: StateTangram = createStateTangram(newSeed(), cfg);
  let selectedId: TangramPieceId | null = 'L1';
  let hullEl: SVGPolygonElement | null = null;
  const pieceEls = new Map<TangramPieceId, SVGGElement>();
  const shapeEls = new Map<TangramPieceId, SVGPolygonElement>();
  let drag: { id: TangramPieceId; pointerId: number; dx: number; dy: number; moved: boolean } | null = null;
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

  function pointsAttr(pts: Array<{ x: number; y: number }>): string {
    return pts.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
  }

  function buildScene(): void {
    svg.innerHTML = '';
    pieceEls.clear();
    shapeEls.clear();

    hullEl = svgEl('polygon', { id: 'silhouette', class: 'gtg-silhouette' });
    svg.appendChild(hullEl);

    const guides = svgEl('g', { id: 'guides', class: 'gtg-guides', 'aria-hidden': 'true' });
    if (state.guide === 'on') {
      for (const id of TANGRAM_PIECE_ORDER) {
        const poly = svgEl('polygon', {
          class: 'gtg-guide',
          points: pointsAttr(state.targets[id]),
          'data-target': id,
        });
        guides.appendChild(poly);
      }
    }
    svg.appendChild(guides);

    const trayLine = svgEl('line', {
      class: 'gtg-tray-line',
      x1: '0.6',
      y1: '5.75',
      x2: '9.4',
      y2: '5.75',
    });
    svg.appendChild(trayLine);
    const trayLabel = svgEl('text', { class: 'gtg-tray-label', x: '0.8', y: '6.25' });
    trayLabel.textContent = '拼块区';
    svg.appendChild(trayLabel);

    for (const id of TANGRAM_PIECE_ORDER) {
      const g = svgEl('g', {
        class: `gtg-piece gtg-piece--${id}`,
        'data-piece': id,
        role: 'img',
        tabindex: '0',
      });
      const poly = svgEl('polygon', { class: 'gtg-piece__shape' });
      g.appendChild(poly);
      svg.appendChild(g);
      pieceEls.set(id, g);
      shapeEls.set(id, poly);
    }
  }

  function pieceById(id: TangramPieceId) {
    return state.pieces.find((p) => p.id === id);
  }

  function firstUnlockedId(): TangramPieceId | null {
    const p = state.pieces.find((it) => !it.locked);
    return p ? p.id : null;
  }

  function activePieceId(): TangramPieceId | null {
    if (selectedId) {
      const p = pieceById(selectedId);
      if (p && !p.locked) return selectedId;
    }
    return firstUnlockedId();
  }

  function formatPoses(): string {
    return state.pieces
      .map((p) => `${p.id}@${p.x.toFixed(2)},${p.y.toFixed(2)},${p.rot},${p.flip ? 1 : 0}`)
      .join('|');
  }

  function render(): void {
    const activeSel = activePieceId();
    setText(placedEl, `${state.placed}/7`);
    setText(hintsEl, String(state.hints));
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(statusEl, statusText);

    if (hullEl) hullEl.setAttribute('points', pointsAttr(tangramSilhouetteHull(state)));
    const guides = svg.querySelector('#guides');
    if (guides) (guides as SVGGElement).style.display = state.guide === 'on' ? '' : 'none';

    for (const piece of state.pieces) {
      const g = pieceEls.get(piece.id);
      const poly = shapeEls.get(piece.id);
      if (!g || !poly) continue;
      poly.setAttribute('points', pointsAttr(tangramPiecePolygon(piece)));
      const selected = piece.id === activeSel;
      g.setAttribute(
        'class',
        `gtg-piece gtg-piece--${piece.id}${selected ? ' is-selected' : ''}${piece.locked ? ' is-locked' : ''}`,
      );
      g.dataset.locked = piece.locked ? '1' : '0';
      g.dataset.selected = selected ? '1' : '0';
      g.dataset.rot = String(piece.rot);
      g.dataset.flip = piece.flip ? '1' : '0';
      g.setAttribute('tabindex', piece.locked ? '-1' : '0');
      g.setAttribute(
        'aria-label',
        piece.locked
          ? `${PIECE_NAMES[piece.id]}，已拼好`
          : `${PIECE_NAMES[piece.id]}${selected ? '，已选中' : ''}，旋转 ${piece.rot} 度${piece.flip ? '，已翻转' : ''}，可拖动或用箭头键微调`,
      );
      g.removeAttribute('aria-pressed');
    }

    stageEl.dataset.status = state.status;
    stageEl.dataset.shape = state.shape;
    stageEl.dataset.guide = state.guide;
    stageEl.dataset.placed = String(state.placed);
    stageEl.dataset.total = '7';
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.best = String(best);
    stageEl.dataset.selected = activeSel ?? '';
    stageEl.dataset.locked = state.pieces
      .filter((p) => p.locked)
      .map((p) => p.id)
      .join(',');
    stageEl.dataset.done = state.status === 'done' ? '1' : '0';
    stageEl.dataset.won = state.status === 'done' ? '1' : '0';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPiece = state.lastPiece ?? '';
    stageEl.dataset.lastVia = state.lastVia ?? '';
    stageEl.dataset.piecePos = formatPoses();
  }

  function finish(): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
    }
    sfx.play('win');
    hapticCue('success');
    if (record) sfx.play('record', { delay: 0.24 });
    lastEvent = 'win';
    statusText = `拼图完成！得分 ${state.score}`;
    render();

    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'SHAPE COMPLETE');
      setText(modalTitle, '拼图完成！');
      setText(
        modalText,
        `${SHAPE_NAMES[state.shape]} · 已放置 7/7 块 · 提示 ${state.hints} 次 · ${state.guide === 'on' ? '显示分割导引' : '仅外轮廓'}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleResult(res: ReturnType<typeof dispatchTangram>): void {
    const events = res.events;
    const has = (ev: string) => events.includes(ev);
    if (has('move')) {
      state = res.state;
      lastEvent = 'move';
      render();
      return;
    }
    state = res.state;
    if (has('blocked')) {
      lastEvent = 'blocked';
      sfx.play('bump');
      statusText = '这块板暂时不能这样操作';
      render();
      return;
    }
    if (has('drop')) {
      lastEvent = 'drop';
      sfx.play('bump');
      statusText = '再靠近剪影里的目标位置一点，方向一致会自动吸附';
      render();
      return;
    }
    lastEvent = events[events.length - 1] ?? '';
    if (has('win')) {
      render();
      finish();
      return;
    }
    const pid = state.lastPiece;
    if (has('snap') || has('hint')) {
      sfx.play('merge');
      hapticCue('tap');
      selectedId = firstUnlockedId();
      const name = pid ? PIECE_NAMES[pid] : '拼块';
      statusText = has('hint')
        ? `提示：已放好「${name}」 · 已放置 ${state.placed}/7`
        : `已吸附「${name}」 · 已放置 ${state.placed}/7`;
    } else if (has('rotate')) {
      sfx.play('click');
      const cur = pid ? pieceById(pid) : null;
      statusText = pid ? `已旋转「${PIECE_NAMES[pid]}」 · 当前朝向 ${cur?.rot ?? 0}°` : '已旋转拼块';
    } else if (has('flip')) {
      sfx.play('flip');
      statusText = pid ? `已翻转「${PIECE_NAMES[pid]}」` : '已翻转拼块';
    } else if (has('reset')) {
      statusText = STATUS_DEFAULT;
    }
    render();
  }

  function toSvgPoint(clientX: number, clientY: number): { x: number; y: number } {
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: clientX, y: clientY };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const loc = pt.matrixTransform(ctm.inverse());
    return { x: loc.x, y: loc.y };
  }

  function onPointerDown(e: PointerEvent): void {
    if (dialog.isOpen || state.status !== 'playing' || e.button > 0) return;
    const target = e.target instanceof Element ? e.target.closest('.gtg-piece') : null;
    if (!target) return;
    const id = target.getAttribute('data-piece') as TangramPieceId | null;
    if (!id) return;
    const piece = pieceById(id);
    if (!piece || piece.locked) return;
    e.preventDefault();
    sfx.unlock();
    selectedId = id;
    const loc = toSvgPoint(e.clientX, e.clientY);
    drag = { id, pointerId: e.pointerId, dx: piece.x - loc.x, dy: piece.y - loc.y, moved: false };
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      /* 某些浏览器不支持在 svg 上捕获，不影响拖拽 */
    }
    if (target.parentNode === svg) svg.appendChild(target); // 置顶
    statusText = `已选中「${PIECE_NAMES[id]}」 · 拖动或使用按钮调整`;
    render();
  }

  function onPointerMove(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.pointerId || dialog.isOpen || state.status !== 'playing') return;
    const loc = toSvgPoint(e.clientX, e.clientY);
    const res = dispatchTangram(state, { type: 'move', id: drag.id, x: loc.x + drag.dx, y: loc.y + drag.dy });
    if (res.events.includes('move')) {
      drag.moved = true;
      state = res.state;
      lastEvent = 'move';
      render();
    }
  }

  function onPointerUp(e: PointerEvent, cancelled = false): void {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    try {
      if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (!d.moved || cancelled) {
      render();
      return;
    }
    handleResult(dispatchTangram(state, { type: 'drop', id: d.id }));
  }

  function withSelected(action: 'rotate' | 'flip' | 'hint'): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (action === 'hint') {
      handleResult(dispatchTangram(state, { type: 'hint' }));
      return;
    }
    const id = activePieceId();
    if (!id) return;
    selectedId = id;
    handleResult(dispatchTangram(state, { type: action, id }));
  }

  function nudgeSelected(dx: number, dy: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    const id = activePieceId();
    if (!id) return;
    selectedId = id;
    const piece = pieceById(id);
    if (!piece) return;
    state = dispatchTangram(state, { type: 'move', id, x: piece.x + dx, y: piece.y + dy }).state;
    handleResult(dispatchTangram(state, { type: 'drop', id }));
  }

  function updateSelection(id: TangramPieceId): void {
    selectedId = id;
    const piece = pieceById(id);
    if (piece && !piece.locked) statusText = `已选中「${PIECE_NAMES[id]}」 · 拖动或使用按钮调整`;
    render();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateTangram(newSeed(), cfg);
    selectedId = 'L1';
    statusText = STATUS_DEFAULT;
    lastEvent = '';
    drag = null;
    buildScene();
    render();
    chrome.toast(
      `${SHAPE_NAMES[state.shape]} · ${state.guide === 'on' ? '显示分割导引' : '仅外轮廓'} · 拖拽 / 旋转 / 翻转七块板`,
      1600,
    );
  }

  function resetRound(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = dispatchTangram(state, { type: 'reset' }).state;
    selectedId = 'L1';
    statusText = '已重开本局 · 拖动拼块到上方剪影内';
    lastEvent = 'reset';
    drag = null;
    buildScene();
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  svg.addEventListener('pointerdown', onPointerDown);
  svg.addEventListener('pointermove', onPointerMove);
  svg.addEventListener('pointerup', (e) => onPointerUp(e, false));
  svg.addEventListener('pointercancel', (e) => onPointerUp(e, true));
  svg.addEventListener('keydown', (e) => {
    const target = e.target instanceof Element ? e.target.closest('.gtg-piece') : null;
    const id = target?.getAttribute('data-piece') as TangramPieceId | null;
    if (e.key === 'Enter' || e.key === ' ') {
      if (id) {
        e.preventDefault();
        updateSelection(id);
      }
      return;
    }
    const step = e.shiftKey ? 0.5 : 0.25;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      nudgeSelected(-step, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nudgeSelected(step, 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nudgeSelected(0, -step);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      nudgeSelected(0, step);
    }
  });

  rotateBtn.addEventListener('click', () => withSelected('rotate'));
  flipBtn.addEventListener('click', () => withSelected('flip'));
  hintBtn.addEventListener('click', () => withSelected('hint'));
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

  newGame();
}