import { gameFrameHtml } from '@games/ui';

export const SHELL_FLIP = gameFrameHtml(
  'gflip',
  /* html */ `
  <section class="stats stats--4" aria-label="翻转瓶信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">10</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="翻转瓶舞台，指针到中间时点按抛瓶">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">指针到中间时点按，抛起瓶子</div>
    </div>
  </main>`,
  { hint: '指针到中间时点按 · 连击每 3 次提高得分倍率 · 经典十翻 / 无尽三命' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">十次翻转完成！</h2>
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