import { gameFrameHtml } from '@games/ui';

export const SHELL_PEG = gameFrameHtml(
  'gpeg',
  /* html */ `
  <section class="stats" aria-label="棋局信息">
    <div class="stat">
      <span class="stat__label">剩余棋子</span>
      <span class="stat__value" id="st-pegs">32</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">—</span>
    </div>
  </section>

  <p id="status" class="go-status pg-status" role="status" aria-live="polite">点击棋子，再点落点跳过它</p>

  <main class="pg-wrap">
    <div id="board" class="pg-board" role="group" aria-label="孔明棋棋盘"></div>
  </main>

  <div class="toolbar pg-toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">悔棋</button>
    <button id="btn-hint" class="btn btn--primary btn--sm" type="button">必胜提示</button>
  </div>`,
  { hint: '点击棋子选中，再点隔邻的空位跳过去，被跳过的棋子随即取走 · 只剩一子获胜 · 提示由求解器给出，每用一次计入步数参考' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SOLVED</span>
    <h2 class="modal__title" id="modal-title">一子定局！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">剩余棋子</span>
        <span class="stat__value" id="modal-pegs">1</span>
      </div>
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;