import { gameFrameHtml } from '@games/ui';

export const SHELL_DOTS = gameFrameHtml(
  'gd',
  /* html */ `
  <section class="stats stats--4" aria-label="划线消除信息">
    <div class="stat">
      <span class="stat__label">已连</span>
      <span class="stat__value" id="pairs">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余步数</span>
      <span class="stat__value" id="moves">4</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="gd-status" role="status" aria-live="polite">从圆点起笔，连接同色圆点并铺满棋盘</p>

  <main id="stage" class="gd-wrap" aria-label="划线消除操作区">
    <div id="board" class="gd-board" role="group" aria-label="划线棋盘"></div>
    <div class="gd-actions">
      <button id="btn-hint" class="btn btn--ghost gd-action" type="button">提示</button>
      <button id="btn-reset" class="btn btn--ghost gd-action" type="button">重来</button>
    </div>
    <p class="gd-legend">拖拽或逐格点按：经过空白格，把同色圆点连起来；每起笔一次消耗 1 步，所有路径填满棋盘过关。</p>
  </main>`,
  { hint: '点圆点起笔，逐格点按或拖拽经过空白格，到同色圆点闭合 · 所有路径铺满棋盘过关 · 步数用完即结束 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL LINKED</span>
    <h2 class="modal__title" id="modal-title">全部连通！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;