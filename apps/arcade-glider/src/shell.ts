import { gameFrameHtml } from '@games/ui';

export const SHELL_GLIDER = gameFrameHtml(
  'gglider',
  /* html */ `
  <section class="stats stats--4" aria-label="纸飞机滑翔信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">距离</span>
      <span class="stat__value" id="dist">0m</span>
    </div>
    <div class="stat">
      <span class="stat__label">光环</span>
      <span class="stat__value" id="rings">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="纸飞机滑翔舞台，按住抬起机头，松开缓缓滑翔，穿过光环">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住升力 · 松手滑翔 · 穿光环</div>
    </div>
  </main>`,
  { hint: '按住屏幕或空格抬升机头，松开让飞机缓缓下滑 · 对准空中的光环穿过去，借着上升气流能滑得更远' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GLIDE OVER</span>
    <h2 class="modal__title" id="modal-title">平稳落地！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再滑一次</button>
    </div>
  </div>
</div>`;