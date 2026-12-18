import { gameFrameHtml } from '@games/ui';

export const SHELL_BREAKOUT = gameFrameHtml(
  'gbrk',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高</span>
      <span class="stat__value" id="best">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value stat__value--hearts" id="lives">♥♥♥</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="打砖块游戏画面，拖动或方向键移动挡板，点击或按空格发球">
      <canvas id="canvas"></canvas>
      <div id="start-tip" class="start-tip">点击或按空格发球</div>
    </div>
  </main>`,
  { hint: '拖动或 ← → 移动挡板 · 点击 / 空格发球' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">球用完啦</h2>
    <p class="modal__text" id="modal-text">再来一局？</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;