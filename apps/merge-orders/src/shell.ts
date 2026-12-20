import { gameFrameHtml } from '@games/ui';

export const SHELL_ORDERS = gameFrameHtml(
  'gorders',
  /* html */ `
  <section class="stats stats--4" aria-label="合成订单信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">订单</span>
      <span class="stat__value" id="orders">0/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="target">8</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">0:30</span>
    </div>
  </section>

  <p id="status" class="mo-status" role="status" aria-live="polite">点选数字块，再点相邻的相同数字合并翻倍</p>

  <main id="stage" class="mo-wrap" aria-label="合成订单操作区">
    <div id="ticket" class="mo-ticket">
      <div class="mo-ticket__row">
        <span class="mo-ticket__eyebrow" id="order-label">订单 1 / 3</span>
        <span class="mo-ticket__hint" id="order-hint">合成出 8 或更大即可交付</span>
      </div>
      <div id="timer-bar" class="mo-ticket__bar" role="progressbar" aria-label="订单剩余时间" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
        <span id="timer-fill" class="mo-ticket__fill"></span>
      </div>
    </div>
    <div id="board" class="mo-board" role="group" aria-label="合成订单棋盘"></div>
    <p class="mo-legend">相邻同数合并翻倍 · 达到订单数字自动交付 · 最大方块 <b id="max-tile">2</b></p>
  </main>`,
  { hint: '点选一个数字块，再点相邻的相同数字合并翻倍 · 达成当前订单数字（或更大）自动交付 · 订单倒计时归零即结束 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL ORDERS</span>
    <h2 class="modal__title" id="modal-title">订单全部完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一单</button>
    </div>
  </div>
</div>`;