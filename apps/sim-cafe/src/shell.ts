import { gameFrameHtml } from '@games/ui';

export const SHELL_CAFE = gameFrameHtml(
  'gcafe',
  /* html */ `
  <section class="stats" aria-label="咖啡馆经营数据">
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="st-coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">出餐</span>
      <span class="stat__value" id="st-served">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="st-combo">×0</span>
    </div>
    <div class="stat">
      <span class="stat__label" id="st-clock-label">时间</span>
      <span class="stat__value" id="st-time">01:00</span>
    </div>
  </section>

  <main class="cafe-wrap">
    <div class="cafe-idle">
      <div class="cafe-idle__info">
        <span class="cafe-idle__title">外带窗口</span>
        <span class="cafe-idle__sub" id="idle-rate">Lv.0 · +1/秒</span>
      </div>
      <button id="btn-upgrade" class="btn btn--ghost cafe-upgrade" type="button">升级咖啡机 · 30</button>
    </div>

    <section class="order-card" id="order-card" aria-live="polite" aria-label="当前订单">
      <div class="order-main">
        <span class="order-avatar" id="order-avatar" aria-hidden="true">客</span>
        <div class="order-info">
          <div class="order-head">
            <span class="order-name" id="order-name">等待客人…</span>
            <span class="order-queue-tag" id="order-queue-tag"></span>
          </div>
          <div class="order-steps" id="order-steps" aria-label="配方步骤"></div>
        </div>
      </div>
      <div class="patience" id="patience" role="progressbar" aria-label="客人耐心" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
        <span class="patience__fill" id="patience-bar"></span>
      </div>
    </section>

    <div class="queue-row">
      <span class="queue-label">排队</span>
      <div id="queue-list" class="queue-list"><span class="queue-empty">暂无</span></div>
    </div>

    <section class="ingredients" id="ingredients" aria-label="原料按钮">
      <button class="ingredient" type="button" data-ingredient="espresso"><span class="ingredient__dot ingredient__dot--espresso" aria-hidden="true"></span>浓缩</button>
      <button class="ingredient" type="button" data-ingredient="water"><span class="ingredient__dot ingredient__dot--water" aria-hidden="true"></span>热水</button>
      <button class="ingredient" type="button" data-ingredient="milk"><span class="ingredient__dot ingredient__dot--milk" aria-hidden="true"></span>牛奶</button>
      <button class="ingredient" type="button" data-ingredient="foam"><span class="ingredient__dot ingredient__dot--foam" aria-hidden="true"></span>奶泡</button>
      <button class="ingredient" type="button" data-ingredient="cocoa"><span class="ingredient__dot ingredient__dot--cocoa" aria-hidden="true"></span>可可粉</button>
      <button class="ingredient" type="button" data-ingredient="marshmallow"><span class="ingredient__dot ingredient__dot--marshmallow" aria-hidden="true"></span>棉花糖</button>
    </section>
  </main>

  <div class="toolbar">
    <div id="cafe-status" class="cafe-status" role="status">按配方顺序点原料</div>
  </div>`,
  { hint: '按订单上的配方顺序点原料 · 点错会扣耐心并清空连击 · 外带窗口自动攒金币，升级咖啡机提高收入' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">CLOSING TIME</span>
    <h2 class="modal__title" id="modal-title">打烊啦</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">出餐</span>
        <span class="stat__value" id="modal-served">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">金币</span>
        <span class="stat__value" id="modal-coins">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳连击</span>
        <span class="stat__value" id="modal-combo">×0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再开一班</button>
    </div>
  </div>
</div>`;