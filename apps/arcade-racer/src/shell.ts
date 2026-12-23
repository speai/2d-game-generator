import { gameFrameHtml } from '@games/ui';

export const SHELL_ARCADE_RACER = gameFrameHtml(
  'grc',
  /* html */ `
  <section class="stats stats--4" aria-label="极速车道信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">里程</span>
      <span class="stat__value" id="dist">0m</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="grc-stage-wrap">
    <div id="stage" class="grc-stage" role="application" aria-label="极速车道画面：按住画面左右拖动变道，或使用下方按钮与方向键控车">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="grc-tip">拖动画面变道 · 按住氮气冲刺</div>
    </div>
  </main>

  <div class="grc-controls" role="group" aria-label="赛车操控">
    <button id="btn-left" class="grc-btn grc-btn--steer" type="button" aria-label="向左转向">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
    </button>
    <button id="btn-nitro" class="grc-btn grc-btn--nitro" type="button" aria-label="按住氮气加速">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c2 3 5 4.6 5 9a5 5 0 0 1-10 0c0-2 .8-3.4 2-4.6.3 1.4 1 2.2 1.8 2.6C10.6 8.2 11 5.8 12 3z"/></svg>
      <span>氮气</span>
    </button>
    <button id="btn-right" class="grc-btn grc-btn--steer" type="button" aria-label="向右转向">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </button>
  </div>`,
  { hint: '按住画面左右拖动，或使用下方按钮 / ← → / A D 变道 · 按住氮气按钮或空格喷氮气冲刺 · 擦车与金币都有加分，三颗心撞完结算 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RUN COMPLETE</span>
    <h2 class="modal__title" id="modal-title">极速抵达！</h2>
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