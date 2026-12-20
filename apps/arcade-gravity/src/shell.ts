import { gameFrameHtml } from '@games/ui';

export const SHELL_GRAVITY = gameFrameHtml(
  'ggrav',
  /* html */ `
  <section class="stats stats--4" aria-label="重力翻转信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">过门</span>
      <span class="stat__value" id="gates">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">护盾</span>
      <span class="stat__value" id="lives">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="重力翻转舞台，点按或按空格翻转重力，穿过障碍门">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">点按翻转重力 · 穿过开口</div>
    </div>
  </main>`,
  { hint: '点按屏幕、触屏或按空格翻转重力 · 光球会朝重力方向落到底，看准门的开口在哪一侧再翻' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">CORRIDOR ENDED</span>
    <h2 class="modal__title" id="modal-title">撞墙了！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再翻一次</button>
    </div>
  </div>
</div>`;