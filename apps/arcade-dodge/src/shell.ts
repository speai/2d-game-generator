import { gameFrameHtml } from '@games/ui';

export const SHELL_DODGE = gameFrameHtml(
  'gdodge',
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
      <span class="stat__label">难度</span>
      <span class="stat__value stat__value--text" id="diff">标准</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="穿越缝隙游戏画面，点击或按空格起飞">
      <canvas id="canvas"></canvas>
      <div id="start-tip" class="start-tip">点一下起飞</div>
    </div>
  </main>`,
  { hint: '点屏幕或按空格拍翼 · 穿过缝隙 +1' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">撞到啦！</h2>
    <p class="modal__text" id="modal-text">这次飞过了几道缝？</p>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再飞一次</button>
    </div>
  </div>
</div>`;