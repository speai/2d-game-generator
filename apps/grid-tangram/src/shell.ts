import { gameFrameHtml } from '@games/ui';

export const SHELL_TANGRAM = gameFrameHtml(
  'gtg',
  /* html */ `
  <section class="stats stats--4" aria-label="七巧板拼图信息">
    <div class="stat">
      <span class="stat__label">已放置</span>
      <span class="stat__value" id="placed">0/7</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="hints">0</span>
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

  <p id="status" class="gtg-status" role="status" aria-live="polite">拖动拼块到上方剪影内，用旋转 / 翻转调整方向</p>

  <main id="stage" class="gtg-wrap" aria-label="七巧板拼图操作区">
    <div class="gtg-board-wrap">
      <svg id="board" class="gtg-svg" viewBox="0 0 10 11" role="group" aria-label="七巧板工作区"></svg>
    </div>
    <div class="gtg-actions" role="group" aria-label="拼块操作">
      <button id="btn-rotate" class="btn btn--primary gtg-action" type="button">旋转 45°</button>
      <button id="btn-flip" class="btn btn--ghost gtg-action" type="button">翻转</button>
      <button id="btn-hint" class="btn btn--ghost gtg-action" type="button">提示</button>
      <button id="btn-reset" class="btn btn--ghost gtg-action" type="button">重来</button>
    </div>
    <p class="gtg-legend">先点选一块板，再拖动到上方剪影；靠近目标格且方向一致会自动吸附。平行四边形可能需要翻转，箭头键可微调位置。</p>
  </main>`,
  { hint: '点选拼块并拖入剪影 · 旋转 45° / 翻转调整朝向 · 靠近目标格自动吸附 · 7 块全部放好过关 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SHAPE COMPLETE</span>
    <h2 class="modal__title" id="modal-title">拼图完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再拼一次</button>
    </div>
  </div>
</div>`;