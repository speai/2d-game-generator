import { gameFrameHtml } from '@games/ui';

export const SHELL_SOCCER = gameFrameHtml(
  'gsoccer',
  /* html */ `
  <section class="stats stats--4" aria-label="点球信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">进球</span>
      <span class="stat__value" id="goals">0/5</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">5</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="点球球场，从罚球点向球门方向拖拽瞄准并松开射门">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">从罚球点往球门方向拖动，松手射门</div>
    </div>
  </main>`,
  { hint: '往球门方向拖拽瞄准并蓄力，松手射门 · 靠近门柱有死角奖励 · 连击命中额外加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SHOOTOUT OVER</span>
    <h2 class="modal__title" id="modal-title">全部罚完！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;