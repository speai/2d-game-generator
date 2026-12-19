import { gameFrameHtml } from '@games/ui';

export const SHELL_POP = gameFrameHtml(
  'gpop',
  /* html */ `
  <section class="stats" aria-label="同色点消进度">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="st-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="st-goal">1000</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">0</span>
    </div>
  </section>

  <p id="status" class="go-status pop-status" role="status" aria-live="polite">点按 2 个以上相连的同色块</p>

  <main class="pop-wrap">
    <div id="board" class="pop-board" role="group" aria-label="同色点消棋盘"></div>
  </main>

  <div class="toolbar pop-toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示</button>
    <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重开</button>
  </div>`,
  {
    hint: '点按 2 个及以上上下左右相连的同色色块，整组一起消掉 · 上方色块下落、空列左移 · 达到目标分过关，无处可消则本局结束',
  },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GOAL CLEARED</span>
    <h2 class="modal__title" id="modal-title">达标过关！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;