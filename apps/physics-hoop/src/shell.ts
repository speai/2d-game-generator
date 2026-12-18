import { gameFrameHtml } from '@games/ui';

export const SHELL_HOOP = gameFrameHtml(
  'ghoop',
  /* html */ `
  <section class="stats stats--4" aria-label="投篮信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">命中</span>
      <span class="stat__value" id="made">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连中</span>
      <span class="stat__value" id="streak">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="投篮画面，按住画面朝篮筐方向拖动并松开投篮">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住画面拖向篮筐，松手投篮</div>
    </div>
  </main>`,
  { hint: '按住画面朝篮筐方向拖动，虚线会预演抛物线 · 松手投篮 · 空心命中额外加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TIME UP</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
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