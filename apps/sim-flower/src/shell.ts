import { gameFrameHtml } from '@games/ui';

export const SHELL_FLOWER = gameFrameHtml(
  'gflower',
  /* html */ `
  <section class="stats stats--4" aria-label="花束工坊信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">本束还差</span>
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

  <p id="status" class="fl-status" role="status" aria-live="polite">按订单顺序，依次点选下一枝花材</p>

  <main id="stage" class="fl-wrap" aria-label="花束工坊操作区">
    <div id="order-card" class="fl-order">
      <div class="fl-order__head">
        <strong class="fl-order__name" id="order-name">花束订单</strong>
        <span class="fl-order__idx" id="order-idx">1 / 4</span>
      </div>
      <div id="order-slots" class="fl-slots" role="group" aria-label="本束花的搭配顺序"></div>
    </div>
    <div id="rack" class="fl-rack" role="group" aria-label="花材架"></div>
  </main>`,
  { hint: '看清订单顺序，依次点选下一枝花材 · 点错 -10 分 / -2 秒 · 整束零失误完成有连击加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BOUQUETS DONE</span>
    <h2 class="modal__title" id="modal-title">花束全部完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再插一束</button>
    </div>
  </div>
</div>`;