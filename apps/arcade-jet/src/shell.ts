import { gameFrameHtml } from '@games/ui';

export const SHELL_JET = gameFrameHtml(
  'gjet',
  /* html */ `
  <section class="stats stats--4" aria-label="喷气飞行信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">距离</span>
      <span class="stat__value" id="dist">0m</span>
    </div>
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="喷气飞行舞台，按住上升、松开下降，穿过缺口并收集金币">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住上升 · 松开下落 · 穿过缺口吃金币</div>
    </div>
  </main>`,
  { hint: '按住屏幕或空格喷气上升，松开下坠 · 穿过上下水晶柱之间的缺口，吃掉落差中央的金币' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FLIGHT OVER</span>
    <h2 class="modal__title" id="modal-title">迫降了！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再飞一次</button>
    </div>
  </div>
</div>`;