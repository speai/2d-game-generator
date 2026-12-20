import { gameFrameHtml } from '@games/ui';

export const SHELL_ORGANIZE = gameFrameHtml(
  'gorg',
  /* html */ `
  <section class="stats stats--4" aria-label="收纳整理信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="og-status" role="status" aria-live="polite">先点一件物品，再点对应的收纳格</p>

  <main id="stage" class="og-wrap" aria-label="收纳整理操作区">
    <div id="shelf" class="og-shelf" role="group" aria-label="待收纳物品"></div>
    <div id="bins" class="og-bins" role="group" aria-label="收纳格"></div>
  </main>`,
  { hint: '先点一件物品，再点它该去的收纳格 · 放对 +100 分（每 3 连击有加分）· 放错 -20 分并 -3 秒' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL TIDY</span>
    <h2 class="modal__title" id="modal-title">全部收纳完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再收一次</button>
    </div>
  </div>
</div>`;