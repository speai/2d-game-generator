import { gameFrameHtml } from '@games/ui';

export const SHELL_FIDGET = gameFrameHtml(
  'gfidget',
  /* html */ `
  <section class="stats stats--4" aria-label="捏泡泡信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="捏泡泡舞台，逐个点按画面里的泡泡">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">快速连点泡泡，连续点按不中断可叠倍率</div>
    </div>
  </main>`,
  { hint: '逐个点按泡泡 · 两次点按间隔不超过 0.9 秒就保持连击 · 每 5 连击倍率 +0.5（最高 3 倍）' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL POPPED</span>
    <h2 class="modal__title" id="modal-title">整张捏完啦！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一张</button>
    </div>
  </div>
</div>`;