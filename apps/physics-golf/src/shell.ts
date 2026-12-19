import { gameFrameHtml } from '@games/ui';

export const SHELL_GOLF = gameFrameHtml(
  'ggolf',
  /* html */ `
  <section class="stats stats--4" aria-label="球场信息">
    <div class="stat">
      <span class="stat__label">洞杯</span>
      <span class="stat__value" id="hole">1/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">杆数</span>
      <span class="stat__value" id="strokes">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">标准杆</span>
      <span class="stat__value" id="par">8</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="迷你高尔夫球场，按住小球往回拖动并松开推杆">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住小球往回拖，松手推杆</div>
    </div>
  </main>`,
  { hint: '按住小球反方向拖拽蓄力，松手推杆 · 撞墙会反弹，沙地会减速，落水罚 1 杆 · 每洞最多 8 杆' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">COURSE CLEAR</span>
    <h2 class="modal__title" id="modal-title">完成球场！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局杆数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳杆数</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;