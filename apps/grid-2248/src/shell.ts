import { gameFrameHtml } from '@games/ui';

export const SHELL_2248 = gameFrameHtml(
  'g2248',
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
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
  </section>

  <main class="board-wrap">
    <div id="board" class="board" role="application" aria-label="数字棋盘，滑动或使用方向键合并">
      <div class="board__grid" id="board-grid" aria-hidden="true"></div>
      <div class="board__tiles" id="board-tiles"></div>
    </div>
  </main>

  <div class="toolbar">
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button" disabled>撤销一步</button>
  </div>`,
  { hint: '滑动或按方向键合并 · 同数相撞翻倍' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">没有可合并的方块了</h2>
    <p class="modal__text" id="modal-text">棋盘已经走满，换一局再来。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;