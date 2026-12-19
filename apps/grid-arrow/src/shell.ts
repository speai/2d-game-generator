import { gameFrameHtml } from '@games/ui';

export const SHELL_ARROW = gameFrameHtml(
  'garrow',
  /* html */ `
  <section class="stats" aria-label="箭头消消进度">
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="st-left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="st-moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="st-time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">0</span>
    </div>
  </section>

  <p id="status" class="go-status ga-status" role="status" aria-live="polite">点按箭头让它沿方向滑出棋盘</p>

  <main class="ga-wrap">
    <div id="board" class="ga-board" role="group" aria-label="箭头消消棋盘"></div>
  </main>

  <div class="toolbar ga-toolbar">
    <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示</button>
    <button id="btn-reset" class="btn btn--ghost btn--sm" type="button">重来</button>
  </div>`,
  {
    hint: '点按箭头，让它沿箭头方向滑出棋盘；前方有箭头挡路就走不了 · 全部飞出去即过关 · 提示会标出一个当前能飞的箭头',
  },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL CLEAR</span>
    <h2 class="modal__title" id="modal-title">清场成功！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">换一题</button>
    </div>
  </div>
</div>`;