import { gameFrameHtml } from '@games/ui';

export const SHELL_BLOCK = gameFrameHtml(
  'gblock',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高分</span>
      <span class="stat__value" id="best">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连消</span>
      <span class="stat__value" id="combo">0</span>
    </div>
  </section>

  <main class="blk-wrap">
    <div id="board" class="bboard" role="group" aria-label="方块棋盘"></div>
  </main>

  <div id="tray" class="tray" role="group" aria-label="待摆放方块"></div>`,
  { hint: '点一块形状，再点棋盘左上角落点；也可以直接拖到棋盘上' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">没有位置了</h2>
    <p class="modal__text" id="modal-text">三块都放不下啦，再来一局。</p>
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