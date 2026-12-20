import { gameFrameHtml } from '@games/ui';

export const SHELL_COOK = gameFrameHtml(
  'gcook',
  /* html */ `
  <section class="stats stats--4" aria-label="下厨时刻信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="ck-status" role="status" aria-live="polite">点齐食材，再按住「翻炒」</p>

  <main id="stage" class="ck-wrap" aria-label="下厨时刻操作区">
    <div id="dish" class="ck-dish">
      <div class="ck-dish__head">
        <span class="ck-dish__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 12h16a8 8 0 0 1-16 0z" />
            <path d="M3 12h18" />
            <path d="M9 8c-.8-1 .8-1.8 0-3M13 8c-.8-1 .8-1.8 0-3M17 8c-.8-1 .8-1.8 0-3" opacity=".7" />
          </svg>
        </span>
        <strong class="ck-dish__name" id="dish-name">番茄炒蛋</strong>
        <span class="ck-dish__idx" id="dish-idx">1 / 4</span>
      </div>
      <div id="need" class="ck-need" role="group" aria-label="本道菜所需食材"></div>
    </div>
    <div id="tray" class="ck-tray" role="group" aria-label="食材台"></div>
    <button id="btn-stir" class="ck-stir" type="button" aria-label="按住翻炒">
      <span class="ck-stir__fill" id="stir-fill" aria-hidden="true"></span>
      <span class="ck-stir__content">
        <svg class="ck-stir__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 13h13a6 6 0 0 1-13 0z" />
          <path d="M8 13V9h6v4" />
          <path d="M17 13l4-2" />
          <circle cx="8" cy="10" r="1" fill="currentColor" stroke="none" />
          <circle cx="12" cy="11" r="1" fill="currentColor" stroke="none" />
        </svg>
        <span class="ck-stir__label" id="stir-label">先备齐食材</span>
        <span class="ck-stir__pct" id="stir-pct">0%</span>
      </span>
    </button>
  </main>`,
  { hint: '点齐菜品所需食材，再按住「翻炒」出锅 · 食材点错 -15 分 / -2 秒 · 连续完美出锅有连击加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">ALL SERVED</span>
    <h2 class="modal__title" id="modal-title">全部出锅！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再下一锅</button>
    </div>
  </div>
</div>`;