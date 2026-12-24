import { gameFrameHtml } from '@games/ui';

export const SHELL_PHYSICS_SCREW = gameFrameHtml(
  'gsr',
  /* html */ `
  <section class="stats stats--4" aria-label="螺丝拆板信息">
    <div class="stat">
      <span class="stat__label">关卡</span>
      <span class="stat__value" id="level">1/3</span>
    </div>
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
  </section>

  <main class="gsr-stage-wrap">
    <div id="stage" class="gsr-stage" role="application" aria-label="螺丝拆板画面：轻点露在外面的螺丝拧下，同色三颗自动清空，让压板一块块掉落">
      <canvas id="canvas"></canvas>
      <button id="btn-hint" class="gsr-hint" type="button" aria-pressed="false">提示</button>
      <div id="ctrl-tip" class="gsr-tip">轻点露出来的螺丝 · 同色三颗自动清空</div>
    </div>
  </main>`,
  { hint: '轻点露在外面的螺丝拧下 · 同色三颗自动清空并加分 · 一块板的螺丝全拧完就整板掉落 · 压板下面的螺丝拆不到，工具盘满 5 颗掉一颗心 · 提示 H · 重开 R' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">拆得漂亮！</h2>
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