import { gameFrameHtml } from '@games/ui';

export const SHELL_MERGE_BOARD = gameFrameHtml(
  'gmrb',
  /* html */ `
  <section class="stats stats--4" aria-label="小铺数据">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">订单</span>
      <span class="stat__value" id="orders">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高阶</span>
      <span class="stat__value" id="top-tier">种子</span>
    </div>
  </section>

  <section class="mrb-order" id="order-card" aria-label="当前订单">
    <div class="mrb-order__avatar" id="order-avatar" aria-hidden="true">果</div>
    <div class="mrb-order__main">
      <div class="mrb-order__head">
        <span class="mrb-order__eyebrow" id="order-eyebrow">订单 #1</span>
        <span class="mrb-order__reward" id="order-reward"><i class="mrb-coin" aria-hidden="true"></i>+20</span>
      </div>
      <div class="mrb-order__items" id="order-items"></div>
    </div>
    <button id="btn-deliver" class="btn btn--primary mrb-deliver" type="button" disabled>交付</button>
  </section>

  <main id="stage" class="mrb-main" aria-label="合成小铺游戏区">
    <div id="arena" class="mrb-arena">
      <div id="board" class="mrb-board" role="group" aria-label="合成棋盘"></div>
      <div id="fx-layer" class="mrb-fx" aria-hidden="true"></div>
    </div>
  </main>

  <section class="mrb-controls" aria-label="操作">
    <button id="btn-spawn" class="btn btn--primary mrb-spawn" type="button">
      <span class="mrb-spawn__glyph" id="spawn-glyph" aria-hidden="true">果</span>
      <span class="mrb-spawn__text">
        <strong id="spawn-label">采摘</strong>
        <small>消耗 1 能量</small>
      </span>
    </button>
    <div class="mrb-energy">
      <div class="mrb-energy__top">
        <span>能量</span>
        <strong id="energy-text">24/30</strong>
      </div>
      <div class="mrb-energy__bar" role="progressbar" aria-label="能量恢复进度" aria-valuemin="0" aria-valuemax="100" id="energy-bar">
        <span id="energy-fill"></span>
      </div>
      <span class="mrb-energy__hint" id="energy-hint">每 6.5 秒恢复 1 点</span>
    </div>
  </section>`,
  { hint: '点选两个相同物品合成 · 点锁格花金币开格 · 订单凑齐后点「交付」 · 快捷键 E 产出 / D 交付' },
);