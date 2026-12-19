import { gameFrameHtml } from '@games/ui';

export const SHELL_KEYS = gameFrameHtml(
  'gkeys',
  /* html */ `
  <section class="stats stats--4" aria-label="节拍琴键信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">准确率</span>
      <span class="stat__value stat__value--text" id="accuracy">100%</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="节拍琴键舞台，音符落到判定线时按 A S D F 或方向键，也可点按对应轨道">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">点按舞台或按空格开始</div>
    </div>
  </main>`,
  { hint: '音符落到判定线时按 A S D F 或方向键 · 也可直接点按轨道 · 连击每 10 次提升得分倍率' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">STAGE CLEAR</span>
    <h2 class="modal__title" id="modal-title">曲终！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一遍</button>
    </div>
  </div>
</div>`;