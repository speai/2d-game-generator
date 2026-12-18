import { gameFrameHtml } from '@games/ui';

export const SHELL_SLICE = gameFrameHtml(
  'gslice',
  /* html */ `
  <section class="stats stats--4" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value stat__value--hearts" id="lives">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
  </section>

  <main class="stage-wrap">
    <div id="stage" class="stage" role="application" aria-label="切水果游戏画面，滑动切开水果，避开炸弹">
      <canvas id="canvas"></canvas>
      <div id="start-tip" class="start-tip">滑动切开水果 · 避开炸弹</div>
    </div>
  </main>

  <div class="toolbar">
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日挑战</button>
  </div>`,
  { hint: '滑动切开水果 · 连切加分更多 · 别碰炸弹' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TIME UP</span>
    <h2 class="modal__title" id="modal-title">时间到！</h2>
    <p class="modal__text" id="modal-text">干得漂亮。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局分数</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;