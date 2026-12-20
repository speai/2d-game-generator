import { gameFrameHtml } from '@games/ui';

export const SHELL_LOOP = gameFrameHtml(
  'glp',
  /* html */ `
  <section class="stats stats--4" aria-label="数字搭桥信息">
    <div class="stat">
      <span class="stat__label">剩余桥数</span>
      <span class="stat__value" id="remaining">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连通小岛</span>
      <span class="stat__value" id="linked">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="hints">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="glp-status" role="status" aria-live="polite">点选两座同行或同列的小岛，在它们之间搭桥</p>

  <main id="stage" class="glp-wrap" aria-label="数字搭桥操作区">
    <div id="board" class="glp-board" role="group" aria-label="数字搭桥棋盘"></div>
    <div class="glp-actions">
      <button id="btn-hint" class="btn btn--ghost glp-action" type="button">提示</button>
      <button id="btn-reset" class="btn btn--ghost glp-action" type="button">重来</button>
    </div>
    <p class="glp-legend">每座岛上的桥数要正好等于数字 · 同一对岛最多搭 2 座桥 · 横桥与竖桥不能交叉 · 所有小岛连成一片即过关。</p>
  </main>`,
  { hint: '点选两座同行/同列小岛搭桥，重复点按 1 座 → 2 座 → 拆掉 · 每岛桥数等于数字 · 桥不交叉且全连通即过关 · R 重开' },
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">下一题</button>
    </div>
  </div>
</div>`;