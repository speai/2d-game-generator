import { gameFrameHtml } from '@games/ui';

export const SHELL_SCRATCH = gameFrameHtml(
  'gscratch',
  /* html */ `
  <section class="stats stats--4" aria-label="涂抹修复信息">
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="percent">0%</span>
    </div>
    <div class="stat">
      <span class="stat__label">目标</span>
      <span class="stat__value" id="target">82%</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最快</span>
      <span class="stat__value" id="best">--:--</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="涂抹修复舞台，按住并来回拖动擦开雾气">
      <canvas id="canvas"></canvas>
      <div id="aim-tip" class="aim-tip">按住并来回拖动，擦开雾气</div>
    </div>
  </main>`,
  { hint: '按住画面来回涂抹 · 擦开 82% 即修复完成 · 雾层下藏着原创小景' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">SCENE RESTORED</span>
    <h2 class="modal__title" id="modal-title">画面修复完成！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本次用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最快用时</span>
        <span class="stat__value" id="modal-best">0:00</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再擦一幅</button>
    </div>
  </div>
</div>`;