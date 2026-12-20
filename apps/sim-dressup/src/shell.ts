import { gameFrameHtml } from '@games/ui';

export const SHELL_DRESSUP = gameFrameHtml(
  'gdressup',
  /* html */ `
  <section class="stats stats--4" aria-label="衣橱搭配信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">剩余套数</span>
      <span class="stat__value" id="left">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">1:05</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="du-status" role="status" aria-live="polite">为每个部位挑一件最符合场合的衣物</p>

  <main id="stage" class="du-wrap" aria-label="衣橱搭配操作区">
    <div id="occasion-card" class="du-head">
      <div id="doll" class="du-doll" aria-hidden="true"></div>
      <div class="du-info">
        <div class="du-info__top">
          <strong class="du-name" id="occasion-name">都市通勤</strong>
          <span class="du-idx" id="order-idx">1 / 4</span>
        </div>
        <p class="du-brief" id="occasion-brief">正式 · 保暖</p>
        <p class="du-tip">每件单品的标签都写在下方，两件里只有一件同时满足两个标签</p>
      </div>
    </div>
    <div id="du-rows" class="du-rows" role="group" aria-label="上装、下装与鞋履候选"></div>
    <button id="btn-confirm" class="btn btn--primary btn--block du-confirm" type="button">
      <span id="confirm-label">确认这套搭配</span>
    </button>
  </main>`,
  { hint: '看清场合的两个风格标签，为每个部位挑出完全匹配的单品 · 三件选齐后确认搭配 · 标签全中有连击加分' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">STYLE COMPLETE</span>
    <h2 class="modal__title" id="modal-title">全部搭配完成！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再搭一套</button>
    </div>
  </div>
</div>`;