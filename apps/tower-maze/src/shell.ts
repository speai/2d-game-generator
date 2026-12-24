import { gameFrameHtml } from '@games/ui';

export const SHELL_TOWER_MAZE =
  gameFrameHtml(
    'gtm',
    /* html */ `
  <section class="stats stats--4" aria-label="迷宫塔防战况">
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="lives">10</span>
    </div>
    <div class="stat">
      <span class="stat__label">波次</span>
      <span class="stat__value" id="wave">0/8</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
  </section>

  <div class="gtm-picks" role="group" aria-label="选择要建造的塔">
    <button id="tp-arrow" class="gtm-pick is-active" type="button" data-kind="arrow" aria-pressed="true" title="风弦塔：40 金 · 单体速射">
      <span class="gtm-pick__glyph">弦</span>
      <span class="gtm-pick__meta"><span class="gtm-pick__name">风弦塔</span><span class="gtm-pick__cost">40 金</span></span>
    </button>
    <button id="tp-frost" class="gtm-pick" type="button" data-kind="frost" aria-pressed="false" title="霜晶塔：55 金 · 命中的敌人减速">
      <span class="gtm-pick__glyph">霜</span>
      <span class="gtm-pick__meta"><span class="gtm-pick__name">霜晶塔</span><span class="gtm-pick__cost">55 金</span></span>
    </button>
    <button id="tp-cannon" class="gtm-pick" type="button" data-kind="cannon" aria-pressed="false" title="重炮塔：70 金 · 范围溅射">
      <span class="gtm-pick__glyph">炮</span>
      <span class="gtm-pick__meta"><span class="gtm-pick__name">重炮塔</span><span class="gtm-pick__cost">70 金</span></span>
    </button>
  </div>

  <main class="gtm-main">
    <div class="gtm-stage" id="stage" role="application" aria-label="迷宫棋盘：先选一种塔，再点空白格子建造，点已有塔升级">
      <div class="gtm-board" id="board">
        <div class="gtm-cells" id="cells"></div>
        <svg class="gtm-fx" id="fx" aria-hidden="true"></svg>
        <div class="gtm-foes" id="foes" aria-hidden="true"></div>
      </div>
    </div>
    <div class="gtm-controls">
      <button id="btn-wave" class="btn btn--primary btn--sm gtm-wave" type="button">开始第 1 波</button>
      <button id="btn-speed" class="btn btn--ghost btn--sm" type="button" title="切换模拟速度" aria-label="切换速度">1×</button>
      <button id="btn-hint" class="btn btn--ghost btn--sm" type="button" title="推荐一个建塔格">提示</button>
    </div>
  </main>`,
    { hint: '选塔 → 点空白格建造（会绕路，挡死会被拒绝）· 点已有塔花金币升到 2 级 · 点「开始第 N 波」迎敌 · S 是入口、E 是出口 · 右上角 ↻ 重开' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">MAZE DEFENDED</span>
    <h2 class="modal__title" id="modal-title">守住了！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本次得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳纪录</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">再来一局</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">换一张地图</button>
    </div>
  </div>
</div>`;