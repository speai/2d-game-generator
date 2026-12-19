import { gameFrameHtml } from '@games/ui';

export const SHELL_STACK = gameFrameHtml(
  'gstack',
  /* html */ `
  <section class="stats" aria-label="堆叠大师进度">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高分</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="go-status stack-status" role="status" aria-live="polite">移动方块对准下方 · 点按落下</p>

  <main class="stack-wrap">
    <div id="stage" class="stack-stage" data-style="solid" role="application" aria-label="堆叠舞台，点按落下方块">
      <div id="world" class="stack-world">
        <div id="blocks" class="stack-blocks"></div>
        <div id="moving" class="stack-moving"></div>
        <div id="pop" class="stack-pop" aria-hidden="true"></div>
      </div>
      <div id="burst" class="stack-burst" aria-hidden="true"></div>
      <div id="tip" class="stack-tip">对准中心 · 点按落下</div>
    </div>
  </main>

  <div class="toolbar stack-toolbar">
    <button id="btn-drop" class="btn btn--primary btn--block" type="button">落下方块</button>
  </div>`,
  {
    hint: '方块左右滑动，点按舞台或按「落下方块」叠上去 · 越靠中心保留越宽，正中靶心保持原宽并累计连击加分 · 切得太窄或错开就结束',
  },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">叠歪啦！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本局得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最高得分</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;