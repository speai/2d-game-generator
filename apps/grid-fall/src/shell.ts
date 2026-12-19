import { gameFrameHtml } from '@games/ui';

export const SHELL_FALL = gameFrameHtml(
  'gfall',
  /* html */ `
  <section class="stats" aria-label="方块消行进度">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="st-score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">消行</span>
      <span class="stat__value" id="st-lines">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">等级</span>
      <span class="stat__value" id="st-level">1</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="st-best">0</span>
    </div>
  </section>

  <p id="status" class="go-status gf-status" role="status" aria-live="polite">左右移动，旋转对齐，填满整行即可消行</p>

  <main class="gf-wrap">
    <div class="gf-arena">
      <aside class="gf-side gf-side--left" aria-label="暂存方块与等级">
        <div class="gf-box">
          <span class="gf-box__label">暂存</span>
          <div id="hold" class="gf-mini gf-mini--hold" aria-hidden="true"></div>
        </div>
        <div class="gf-box gf-box--level" aria-hidden="true">
          <span class="gf-box__label">等级</span>
          <span class="gf-level" id="side-level">1</span>
        </div>
      </aside>
      <div id="board" class="gf-board" role="img" aria-label="方块消行棋盘"></div>
      <aside class="gf-side gf-side--right" aria-label="下一个方块">
        <div class="gf-box gf-box--next">
          <span class="gf-box__label">下一个</span>
          <div id="next" class="gf-mini gf-mini--next" aria-hidden="true"></div>
        </div>
      </aside>
    </div>
  </main>

  <div class="toolbar gf-controls" role="group" aria-label="操作按钮">
    <button id="btn-left" class="gf-key" type="button" aria-label="左移">◀</button>
    <button id="btn-rotate" class="gf-key gf-key--accent" type="button" aria-label="顺时针旋转">⟳</button>
    <button id="btn-right" class="gf-key" type="button" aria-label="右移">▶</button>
    <button id="btn-soft" class="gf-key" type="button" aria-label="下移一格">▼</button>
    <button id="btn-hard" class="gf-key gf-key--accent" type="button" aria-label="直接落底">⤓</button>
    <button id="btn-hold" class="gf-key" type="button" aria-label="暂存方块">H</button>
    <button id="btn-pause" class="gf-key" type="button" aria-label="暂停或继续">Ⅱ</button>
  </div>`,
  {
    hint: '左右移动、旋转对齐，填满整行即可消行 · 方向键移动旋转，空格直落，C 暂存 · 点按棋盘旋转，左右滑动移动，上滑直落',
  },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">堆叠见顶！</h2>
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
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;