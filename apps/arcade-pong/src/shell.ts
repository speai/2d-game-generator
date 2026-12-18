import { gameFrameHtml } from '@games/ui';

export const SHELL_PONG = gameFrameHtml(
  'gpong',
  /* html */ `
  <section class="stats stats--4" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">你</span>
      <span class="stat__value" id="p-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">对手</span>
      <span class="stat__value" id="a-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连拍</span>
      <span class="stat__value" id="rally">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="target">7</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="乒乓球对打画面，拖动球拍接球">
      <canvas id="canvas"></canvas>
      <div id="serve-tip" class="serve-tip" role="status">准备发球</div>
    </div>
  </main>`,
  { hint: '左右拖动球拍接住来球 · 球拍边缘会打出斜线 · 先到目标分的一方获胜' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">YOU WIN</span>
    <h2 class="modal__title" id="modal-title">拿下比赛！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">你的得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">冠军次数</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;