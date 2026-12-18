import { gameFrameHtml } from '@games/ui';

export const SHELL_GOMOKU = gameFrameHtml(
  'ggomoku',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">你执</span>
      <span class="stat__value" id="side">黑棋</span>
    </div>
    <div class="stat">
      <span class="stat__label">手数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">胜场</span>
      <span class="stat__value" id="wins">0</span>
    </div>
  </section>

  <p id="status" class="go-status" role="status" aria-live="polite">轮到你落子</p>

  <main class="go-wrap">
    <div id="board" class="goboard" role="group" aria-label="五子棋棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">悔棋</button>
  </div>`,
  { hint: '点空位落子 · 先连成五子（横竖斜均可）获胜 · 悔棋会撤回你和电脑各一步' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FIVE IN A ROW</span>
    <h2 class="modal__title" id="modal-title">你赢了！</h2>
    <p class="modal__text" id="modal-text">五子连珠，漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">手数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">胜场</span>
        <span class="stat__value" id="modal-wins">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;