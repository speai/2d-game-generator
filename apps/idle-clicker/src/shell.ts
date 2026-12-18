import { gameFrameHtml } from '@games/ui';

export const SHELL_IDLE = gameFrameHtml(
  'gidle',
  /* html */ `
  <section class="stats" aria-label="产出信息">
    <div class="stat">
      <span class="stat__label">当前资源</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">每秒产出</span>
      <span class="stat__value" id="rate">+0/秒</span>
    </div>
    <div class="stat">
      <span class="stat__label">转生星级</span>
      <span class="stat__value" id="stars">0 ⭐</span>
    </div>
  </section>

  <main class="idle-main">
    <button id="tap" class="idle-tap" type="button" aria-label="点击产出">
      <span class="idle-tap__icon" id="tap-icon" aria-hidden="true">🥐</span>
      <span class="idle-tap__label" id="tap-label">揉一个面团</span>
      <span class="idle-tap__gain" id="tap-gain">+1 面包 / 次</span>
    </button>
    <section id="upgrades" class="idle-list" aria-label="升级商店"></section>
  </main>

  <div class="toolbar idle-toolbar">
    <button id="btn-prestige" class="btn btn--ghost btn--sm" type="button" disabled>转生 · 累计 2 万解锁</button>
  </div>`,
  { hint: '点击上方大按钮产出 · 购买升级提升每秒产量 · 累计 2 万后可转生，星级永久加成 +10%/颗 · 离线自动结算' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">PRESTIGE</span>
    <h2 class="modal__title" id="modal-title">转生成功！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">获得星级</span>
        <span class="stat__value" id="modal-gain">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">现有星级</span>
        <span class="stat__value" id="modal-stars">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">永久加成</span>
        <span class="stat__value" id="modal-bonus">+0%</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">继续经营</button>
    </div>
  </div>
</div>`;