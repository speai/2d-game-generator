import { gameFrameHtml } from '@games/ui';

export const SHELL_CHECKERS = gameFrameHtml(
  'gcheckers',
  /* html */ `
  <section class="stats" aria-label="方格跳棋进度">
    <div class="stat">
      <span class="stat__label">黑子</span>
      <span class="stat__value" id="st-black">12</span>
    </div>
    <div class="stat">
      <span class="stat__label">白子</span>
      <span class="stat__value" id="st-white">12</span>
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

  <p id="status" class="go-status ck-status" role="status" aria-live="polite">你执黑先行 · 点选棋子再点落点</p>

  <main class="ck-wrap">
    <div id="board" class="ck-board" role="group" aria-label="方格跳棋 8×8 棋盘"></div>
  </main>

  <div class="toolbar ck-toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">悔一步</button>
    <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重开本局</button>
  </div>`,
  { hint: '你执黑棋（下方）先行：兵只能朝斜前方走一格，王四个斜向都能走 · 相邻敌子背后是空格时可跳过吃掉它，有吃必吃 · 走到对方底线升王' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">YOU WIN</span>
    <h2 class="modal__title" id="modal-title">黑棋获胜！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">黑子</span>
        <span class="stat__value" id="modal-black">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">白子</span>
        <span class="stat__value" id="modal-white">0</span>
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