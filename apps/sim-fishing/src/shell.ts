import { gameFrameHtml } from '@games/ui';

export const SHELL_FISHING = gameFrameHtml(
  'gfish',
  /* html */ `
  <section class="stats stats--4" aria-label="静水垂钓信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余竿</span>
      <span class="stat__value" id="casts">8</span>
    </div>
    <div class="stat">
      <span class="stat__label">最重</span>
      <span class="stat__value stat__value--text" id="weight">0 g</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="静水垂钓舞台，看准指针抛竿，咬钩时提竿，按住收线并松开泄力">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">指针到中间时点按，抛竿</div>
    </div>
  </main>`,
  { hint: '看准指针抛竿 · 浮漂下沉时立刻点按提竿 · 按住收线、张力偏高就松手泄力' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FISHING LOG</span>
    <h2 class="modal__title" id="modal-title">八竿收工！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来八竿</button>
    </div>
  </div>
</div>`;