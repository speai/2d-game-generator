import { gameFrameHtml } from '@games/ui';

export const SHELL_FRUITMERGE = gameFrameHtml(
  'gsui',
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
      <span class="stat__label">最大合成</span>
      <span class="stat__value" id="max">—</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="水果罐罐游戏画面，左右移动落点，松手投放水果">
      <canvas id="canvas"></canvas>
    </div>
  </main>`,
  { hint: '拖动 / 方向键移动落点 · 松手 / 空格投放 · 相同水果碰撞合成' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">JAR FULL</span>
    <h2 class="modal__title" id="modal-title">罐子满啦</h2>
    <p class="modal__text" id="modal-text">水果堆过警戒线了，再来一局？</p>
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