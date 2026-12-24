import { gameFrameHtml } from '@games/ui';

export const SHELL_CARDS_DUNGEON =
  gameFrameHtml(
    'gcd',
    /* html */ `
  <section class="stats stats--4" aria-label="卡牌闯关状态">
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hp">48/48</span>
    </div>
    <div class="stat">
      <span class="stat__label">护盾</span>
      <span class="stat__value" id="block">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">能量</span>
      <span class="stat__value" id="energy">3/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">层数</span>
      <span class="stat__value" id="floor">1/3</span>
    </div>
  </section>

  <main class="gcd-main" id="stage" role="application" aria-label="卡牌闯关牌桌：上方是敌人和意图，下方是手牌，点手牌出牌，点结束回合让敌人行动">
    <section class="gcd-foe" id="enemy" aria-label="当前敌人">
      <div class="gcd-foe__portrait" id="enemy-glyph" aria-hidden="true">苔</div>
      <div class="gcd-foe__body">
        <div class="gcd-foe__head">
          <span class="gcd-foe__name" id="enemy-name">青苔史莱姆</span>
          <span class="gcd-foe__badge" id="enemy-badge">守卫</span>
        </div>
        <div class="gcd-foe__hpbar" aria-hidden="true"><i id="enemy-hp-fill"></i></div>
        <div class="gcd-foe__meta">
          <span class="gcd-foe__hp" id="enemy-hp-text">30/30</span>
          <span class="gcd-chip gcd-chip--block" id="enemy-block" hidden>盾 0</span>
          <span class="gcd-chip gcd-chip--str" id="enemy-strength" hidden>力 0</span>
        </div>
        <div class="gcd-intent" id="intent" data-kind="attack">
          <span class="gcd-intent__icon" id="intent-icon" aria-hidden="true">攻</span>
          <span class="gcd-intent__label" id="intent-label">意图：攻击 5</span>
        </div>
      </div>
    </section>

    <div class="gcd-strip">
      <span class="gcd-strip__hero"><b id="hero-glyph">剑</b><span id="hero-name">剑侍</span></span>
      <span class="gcd-strip__piles" id="pile-text">抽 4 · 弃 3</span>
      <span class="gcd-strip__gold" id="gold">金币 0</span>
    </div>

    <div class="gcd-hand" id="hand" aria-label="手牌"></div>

    <div class="gcd-controls">
      <button id="btn-end" class="btn btn--primary btn--sm gcd-end" type="button">结束回合</button>
      <span class="gcd-log" id="log-text" aria-live="polite">选择一张手牌开始战斗</span>
    </div>
  </main>`,
    { hint: '点手牌出牌（点 1–5 也能出牌），能量用完或想收手就点「结束回合」· 看敌人意图决定格挡还是抢攻 · 击败后三选一加牌，逐层深入 · 右上角 ↻ 重开' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">DUNGEON CLEARED</span>
    <h2 class="modal__title" id="modal-title">通关成功！</h2>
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
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">换个卡组</button>
    </div>
  </div>
</div>`;