import { gameFrameHtml } from '@games/ui';

export const SHELL_PHYSICS_PIN = gameFrameHtml(
  'gpp',
  /* html */ `
  <section class="stats stats--4" aria-label="拔针解谜信息">
    <div class="stat">
      <span class="stat__label">星星</span>
      <span class="stat__value" id="stars">0/9</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="gpp-stage-wrap">
    <div id="stage" class="gpp-stage" role="application" aria-label="拔针解谜画面：轻点插销或挡板把它拔出，让彩色小球沿斜导板滑进同色槽位">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="gpp-tip">点亮插销后轻点拔出 · 留住斜导板</div>
    </div>
  </main>`,
  { hint: '轻点发亮的插销或挡板拔出，斜导板不要动 · 同色球落进同色槽 +100，三颗球全进过关 · 拔得比目标更省能拿三星，进错槽掉一颗心 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">过关成功！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">当前得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳得分</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">下一关</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">从头开始</button>
    </div>
  </div>
</div>`;