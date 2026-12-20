import { gameFrameHtml } from '@games/ui';

export const SHELL_TRIPLE = gameFrameHtml(
  'gtriple',
  /* html */ `
  <section class="stats stats--4" aria-label="三合一消除信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="goal">600</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余步数</span>
      <span class="stat__value" id="moves">12</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="gt-status" role="status" aria-live="polite">点按 3 个相连的同阶物品合成更高一级</p>

  <main id="stage" class="gt-wrap" aria-label="三合一消除操作区">
    <div id="board" class="gt-board" role="group" aria-label="三合一棋盘"></div>
    <aside class="gt-legend" aria-label="物品阶数图例">
      <span class="gt-legend__item gt-legend__item--1"><b>1</b>嫩芽</span>
      <span class="gt-legend__item gt-legend__item--2"><b>2</b>花苞</span>
      <span class="gt-legend__item gt-legend__item--3"><b>3</b>花朵</span>
      <span class="gt-legend__item gt-legend__item--4"><b>4</b>果实</span>
      <span class="gt-legend__item gt-legend__item--5"><b>5</b>星辉</span>
    </aside>
  </main>`,
  { hint: '点按 3 个及以上四邻接的同类物品合成高一阶 · 每次合并补入 1 个嫩芽 · 步数用完或目标达成即结束 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GOAL REACHED</span>
    <h2 class="modal__title" id="modal-title">目标达成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;