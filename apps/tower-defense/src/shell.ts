import { gameFrameHtml } from '@games/ui';

export const SHELL_TOWER = gameFrameHtml(
  'gtower',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="gold">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="lives">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">波次</span>
      <span class="stat__value" id="wave">0/3</span>
    </div>
  </section>

  <main class="td-wrap">
    <div id="stage" class="td-stage" aria-label="塔防战场">
      <svg class="td-path" viewBox="0 0 7 5" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="-0.6,2.5 2.5,2.5 2.5,0.5 4.5,0.5 4.5,4.5 7.6,4.5" fill="none" stroke="currentColor" stroke-width="0.42" stroke-linejoin="round" stroke-linecap="round" />
      </svg>
      <div id="enemies" class="td-enemies"></div>
      <div id="spots" class="td-spots"></div>
    </div>
    <p id="status" class="td-status" aria-live="polite">先建塔，再开始第 1 波</p>
  </main>

  <div class="toolbar">
    <button id="kind-arrow" class="btn btn--ghost btn--sm is-kind" type="button" aria-pressed="true">箭塔 20</button>
    <button id="kind-cannon" class="btn btn--ghost btn--sm is-kind" type="button" aria-pressed="false">炮塔 35</button>
    <button id="btn-start" class="btn btn--primary btn--sm" type="button">开始第 1 波</button>
  </div>`,
  { hint: '点空位建塔 · 点已建塔花 30 金币升级 · 守住 3 波获胜' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">BATTLE RESULT</span>
    <h2 class="modal__title" id="modal-title">防线结果</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳得分</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;