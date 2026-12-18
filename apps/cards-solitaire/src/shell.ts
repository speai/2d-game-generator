import { gameFrameHtml } from '@games/ui';

export const SHELL_SOLITAIRE = gameFrameHtml(
  'gsol',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">步数</span>
      <span class="stat__value" id="moves">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">已收</span>
      <span class="stat__value" id="found">0 / 52</span>
    </div>
    <div class="stat">
      <span class="stat__label">用时</span>
      <span class="stat__value" id="time">00:00</span>
    </div>
  </section>

  <main class="sol-wrap" id="sol-wrap">
    <div class="sol-top" id="top">
      <button id="stock" class="sol-pile" type="button" aria-label="牌堆：点击发牌"></button>
      <button id="waste" class="sol-pile" type="button" aria-label="废牌堆"></button>
      <div class="sol-pile sol-pile--gap" aria-hidden="true"></div>
      <button id="f0" class="sol-pile sol-found" type="button" data-suit="0" aria-label="黑桃基础牌堆"></button>
      <button id="f1" class="sol-pile sol-found" type="button" data-suit="1" aria-label="红桃基础牌堆"></button>
      <button id="f2" class="sol-pile sol-found" type="button" data-suit="2" aria-label="方块基础牌堆"></button>
      <button id="f3" class="sol-pile sol-found" type="button" data-suit="3" aria-label="梅花基础牌堆"></button>
    </div>
    <div class="sol-tableau" id="tableau" aria-label="牌列"></div>
  </main>

  <div class="toolbar sol-toolbar">
    <button id="btn-draw" class="btn btn--ghost btn--sm" type="button">发牌</button>
    <button id="btn-undo" class="btn btn--ghost btn--sm" type="button">撤销</button>
    <button id="btn-collect" class="btn btn--primary btn--sm" type="button">一键收牌</button>
    <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">每日</button>
  </div>`,
  { hint: '点牌堆发牌 · 点牌或牌组选中，再点目标牌列或基础牌堆 · 只有 K 能放进空列' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">SOLITAIRE</span>
    <h2 class="modal__title" id="modal-title">通关啦！</h2>
    <p class="modal__text" id="modal-text">四色基础牌堆全部集齐。</p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">步数</span>
        <span class="stat__value" id="modal-moves">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">00:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳步数</span>
        <span class="stat__value" id="modal-best">--</span>
      </div>
    </div>
    <p id="modal-daily" class="daily-line" hidden></p>
    <div id="modal-days" class="daily-days" hidden></div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;