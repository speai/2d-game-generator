import { gameFrameHtml } from '@games/ui';

export const SHELL_ARCADE_PINBALL =
  gameFrameHtml(
    'gpin',
    /* html */ `
  <section class="stats stats--4" aria-label="弹珠台信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">余球</span>
      <span class="stat__value" id="balls">4/4</span>
    </div>
    <div class="stat">
      <span class="stat__label">撞柱</span>
      <span class="stat__value" id="hits">0</span>
    </div>
  </section>

  <main class="gpin-stage-wrap">
    <div id="stage" class="gpin-stage" role="application" aria-label="弹珠台画面，点击左半屏或右半屏抬起对应挡板，也可使用键盘控制">
      <canvas id="canvas"></canvas>
      <div id="play-tip" class="gpin-tip">点左 / 右半屏抬挡板 · 键盘 ← → 或 A / D</div>
    </div>
  </main>`,
    { hint: '点画面左半边 / 右半边（或 A / ←、D / →）抬起挡板 · 空格同时抬起双挡板 · 连续撞柱叠加连击倍率，最高 x5' },
  ) +
  /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">弹珠结束！</h2>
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