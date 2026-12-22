import { gameFrameHtml } from '@games/ui';

export const SHELL_MERGE_RUSH =
  gameFrameHtml(
    'gmrz',
    /* html */ `
  <section class="stats stats--4" aria-label="冲刺数据">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">订单</span>
      <span class="stat__value" id="orders">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">x0</span>
    </div>
  </section>

  <main id="stage" class="mrz-main" aria-label="合成冲刺游戏区">
    <div class="mrz-clock" aria-hidden="true">
      <span id="clock-fill"></span>
    </div>

    <section class="mrz-order" id="order-card" aria-label="当前订单">
      <div class="mrz-order__top">
        <span class="mrz-order__eyebrow" id="order-eyebrow">订单 #1</span>
        <span class="mrz-order__reward" id="order-reward"><i class="mrz-coin" aria-hidden="true"></i>+22</span>
      </div>
      <div class="mrz-order__items" id="order-items"></div>
      <div class="mrz-order__meta">
        <span id="order-hint">凑齐自动交付 · 连击越长加分越多</span>
        <span class="mrz-streak" id="streak-chip">连击 x0</span>
      </div>
    </section>

    <div id="arena" class="mrz-arena">
      <div id="board" class="mrz-board" role="group" aria-label="合成棋盘"></div>
      <div id="fx-layer" class="mrz-fx" aria-hidden="true"></div>
    </div>

    <section class="mrz-foot" aria-label="自动补货进度">
      <div class="mrz-fill">
        <div class="mrz-fill__top">
          <span>自动补货</span>
          <span id="spawn-interval">每 1.2 秒 +1</span>
        </div>
        <div class="mrz-fill__bar" role="progressbar" aria-label="下一次补货进度" aria-valuemin="0" aria-valuemax="100" id="spawn-bar">
          <span id="spawn-fill"></span>
        </div>
      </div>
      <span class="mrz-mode" id="mode-tag">60 秒标准 · 标准</span>
    </section>
  </main>`,
    { hint: '点选两个相同原料合成，凑齐订单自动交付并加时 · 原料会自动补货 · 快捷键 Esc 取消选择 / R 重开' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TIME UP</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;