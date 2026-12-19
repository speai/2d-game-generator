import { gameFrameHtml } from '@games/ui';

export const SHELL_REVERSI = gameFrameHtml(
  'greversi',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">黑棋</span>
      <span class="stat__value" id="st-black">2</span>
    </div>
    <div class="stat">
      <span class="stat__label">白棋</span>
      <span class="stat__value" id="st-white">2</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">胜场</span>
      <span class="stat__value" id="st-wins">0</span>
    </div>
  </section>

  <p id="status" class="go-status rv-status" role="status" aria-live="polite">轮到你落子（执黑）</p>

  <main class="rv-wrap">
    <div id="board" class="rv-board" role="group" aria-label="黑白棋棋盘"></div>
  </main>

  <div class="toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">悔棋</button>
  </div>`,
  { hint: '你执黑先行 · 在空位落子，横竖斜夹住的白棋都会翻成黑棋 · 无处可落自动跳过，终局子多者胜' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">你赢了！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">黑棋</span>
        <span class="stat__value" id="modal-black">2</span>
      </div>
      <div class="stat">
        <span class="stat__label">白棋</span>
        <span class="stat__value" id="modal-white">2</span>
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