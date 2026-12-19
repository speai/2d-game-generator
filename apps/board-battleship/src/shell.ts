import { gameFrameHtml } from '@games/ui';

export const SHELL_BATTLESHIP = gameFrameHtml(
  'gbattleship',
  /* html */ `
  <section class="stats" aria-label="战况">
    <div class="stat">
      <span class="stat__label">敌舰剩余</span>
      <span class="stat__value" id="st-fleet">4</span>
    </div>
    <div class="stat">
      <span class="stat__label">命中</span>
      <span class="stat__value" id="st-hits">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">开火</span>
      <span class="stat__value" id="st-shots">0</span>
    </div>
  </section>

  <p id="status" class="go-status bs-status" role="status" aria-live="polite">换阵后点击「开始作战」</p>

  <main class="bs-wrap">
    <div class="bs-frame">
      <div id="enemy-grid" class="bs-grid bs-grid--enemy" role="group" aria-label="敌方海域" hidden></div>
      <div id="player-grid" class="bs-grid bs-grid--own" role="group" aria-label="我方海域"></div>
    </div>
  </main>

  <div class="toolbar bs-toolbar">
    <div class="seg bs-tabs" role="group" aria-label="切换棋盘">
      <button id="tab-player" class="seg__item is-active" type="button" aria-pressed="true">我方海域</button>
      <button id="tab-enemy" class="seg__item" type="button" aria-pressed="false">敌方海域</button>
    </div>
    <button id="btn-shuffle" class="btn btn--ghost btn--sm" type="button">换阵</button>
    <button id="btn-start" class="btn btn--primary btn--sm" type="button">开始作战</button>
  </div>`,
  { hint: '先在「我方海域」换阵或直接开始 · 开战后切到「敌方海域」点格子开火 · 击沉全部敌舰获胜' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">FLEET GRID</span>
    <h2 class="modal__title" id="modal-title">舰队胜利！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">命中</span>
        <span class="stat__value" id="modal-hits">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">开火</span>
        <span class="stat__value" id="modal-shots">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">胜场</span>
        <span class="stat__value" id="modal-wins">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再战一局</button>
    </div>
  </div>
</div>`;