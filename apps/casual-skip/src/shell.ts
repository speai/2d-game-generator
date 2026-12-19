import { gameFrameHtml } from '@games/ui';

export const SHELL_SKIP = gameFrameHtml(
  'gskip',
  /* html */ `
  <section class="stats stats--4" aria-label="打水漂信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">距离</span>
      <span class="stat__value stat__value--text" id="distance">0 m</span>
    </div>
    <div class="stat">
      <span class="stat__label">连跳</span>
      <span class="stat__value" id="bounces">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="打水漂舞台，指针到中间时点按抛石，触水时再点按连跳">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">指针到中间时点按，抛出石子</div>
    </div>
  </main>`,
  { hint: '指针到中间时点按抛石 · 石子触水瞬间再次点按连跳 · 错过波纹或节奏就会沉底' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">石子用完了！</h2>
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