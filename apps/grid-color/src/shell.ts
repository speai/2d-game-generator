import { gameFrameHtml } from '@games/ui';

export const SHELL_COLOR = gameFrameHtml(
  'gcolor',
  /* html */ `
  <section class="stats stats--4" aria-label="数字填色信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="数字填色舞台，先点下方色板选颜色，再点写着相同数字的格子">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">先点色板选颜色，再点写着相同数字的格子</div>
    </div>
  </main>`,
  { hint: '先点色板选数字 · 再点写着相同数字的格子 · 同号连通格会整块填满 · 填错扣 4 分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">PICTURE DONE</span>
    <h2 class="modal__title" id="modal-title">画作完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再涂一张</button>
    </div>
  </div>
</div>`;