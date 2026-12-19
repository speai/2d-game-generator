import { gameFrameHtml } from '@games/ui';

export const SHELL_DARTS = gameFrameHtml(
  'gdarts',
  /* html */ `
  <section class="stats stats--4" aria-label="飞镖信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余镖</span>
      <span class="stat__value" id="left">3</span>
    </div>
    <div class="stat">
      <span class="stat__label">最近一镖</span>
      <span class="stat__value stat__value--text" id="last">—</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="飞镖靶，点击或拖动到靶面落点并松手投镖">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">点按或拖到靶面落点，松手投镖</div>
    </div>
  </main>`,
  { hint: '点按或拖向靶面锁定落点，松手投镖 · 拖得越远力度越足、落点越稳 · 内红心 50 分，三倍区 ×3' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">三镖投完！</h2>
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