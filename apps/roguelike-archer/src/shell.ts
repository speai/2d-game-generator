import { gameFrameHtml } from '@games/ui';

export const SHELL_ROGUELIKE_ARCHER =
  gameFrameHtml(
    'gra',
    /* html */ `
  <section class="stats stats--4" aria-label="弓箭手肉鸽状态">
    <div class="stat">
      <span class="stat__label">波次</span>
      <span class="stat__value" id="wave">1/4</span>
    </div>
    <div class="stat">
      <span class="stat__label">击杀</span>
      <span class="stat__value" id="kills">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">等级</span>
      <span class="stat__value" id="level">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
  </section>

  <main class="gra-main">
    <div class="gra-stage-wrap">
      <div id="stage" class="gra-stage" data-phase="playing" data-hero="ranger" data-weapon="repeater" data-speed="1" role="application" aria-label="弓箭手肉鸽：WASD 或方向键移动，自动瞄准最近的敌人射击">
        <canvas id="canvas" aria-label="森林战场"></canvas>
        <div class="gra-hp" aria-hidden="true"><i id="hp-fill"></i><span id="hp-text">92/92</span></div>
        <div class="gra-xp" aria-hidden="true"><i id="xp-fill"></i></div>
        <div class="gra-banner" id="wave-banner" aria-hidden="true"></div>
        <div class="gra-coach" id="coach">WASD / 方向键移动 · 也可按住屏幕拖拽</div>
        <div class="gra-levelup" id="levelup" role="group" aria-label="升级三选一" hidden>
          <div class="gra-levelup__head"><span>升级三选一</span><b id="levelup-sub">Lv.2</b></div>
          <div class="gra-levelup__cards" id="levelup-cards"></div>
        </div>
      </div>
    </div>

    <div class="gra-bar">
      <span class="gra-hero"><b id="hero-glyph">风</b><span id="hero-name">疾风游侠</span></span>
      <span class="gra-build" id="build-text">连珠短弓</span>
      <button id="btn-speed" class="btn btn--ghost btn--sm gra-speed" type="button" aria-label="游戏速度 1 倍">1×</button>
    </div>
  </main>`,
    { hint: '自动瞄准，你只管走位 · WASD / 方向键或拖拽移动 · 吃宝石升级三选一 · 撑过三波再击败森林守卫 · 右下角切速度' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">VICTORY</span>
    <h2 class="modal__title" id="modal-title">森林守卫倒下了！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳纪录</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">再来一局</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">换个英雄</button>
    </div>
  </div>
</div>`;