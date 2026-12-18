import { gameFrameHtml } from '@games/ui';

export const SHELL_SNAKE = gameFrameHtml(
  'gsnake',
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
      <span class="stat__label">长度</span>
      <span class="stat__value" id="len">3</span>
    </div>
  </section>

  <main class="snake-wrap">
    <div id="board" class="snake-board" role="application" aria-label="贪吃蛇棋盘，可滑动或使用方向键">
      <div id="grid" class="snake-grid"></div>
    </div>
    <div id="start-tip" class="start-tip">滑动棋盘或按方向键开始</div>
  </main>

  <div class="dpad" role="group" aria-label="方向键">
    <button class="dpad__btn dpad__btn--up" type="button" data-dir="up" aria-label="向上">▲</button>
    <button class="dpad__btn dpad__btn--left" type="button" data-dir="left" aria-label="向左">◀</button>
    <span class="dpad__hub" aria-hidden="true"></span>
    <button class="dpad__btn dpad__btn--right" type="button" data-dir="right" aria-label="向右">▶</button>
    <button class="dpad__btn dpad__btn--down" type="button" data-dir="down" aria-label="向下">▼</button>
  </div>`,
  { hint: '吃一颗 +10 分 · 可以提前连按两个转向 · R 键重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">撞到啦！</h2>
    <p class="modal__text" id="modal-text">这一局吃得不错，再来一条？</p>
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