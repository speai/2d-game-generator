import { gameFrameHtml } from '@games/ui';

export const SHELL_JUMP = gameFrameHtml(
  'gjump',
  /* html */ `
  <section class="stats" aria-label="跳跃信息">
    <div class="stat">
      <span class="stat__label">分数</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">完美连击</span>
      <span class="stat__value" id="combo">x0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最高分</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <main class="jump-wrap">
    <div id="stage" class="jump-stage" role="application" aria-label="屋檐连跳画面，按住蓄力松开起跳">
      <div id="world" class="jump-world">
        <div id="platforms" class="jump-platforms"></div>
        <div id="hero" class="jump-hero" aria-hidden="true">🦊</div>
      </div>
      <div id="pop" class="jump-pop" aria-hidden="true"></div>
      <div id="tip" class="jump-tip">按住蓄力，松开起跳</div>
    </div>
    <div class="jump-charge" aria-label="蓄力进度">
      <div class="jump-charge__track"><div id="charge-fill" class="jump-charge__fill"></div></div>
      <span id="charge-text" class="jump-charge__text">0%</span>
    </div>
  </main>

  <div class="toolbar">
    <button id="btn-jump" class="btn btn--primary btn--sm jump-btn" type="button">按住蓄力 · 松开起跳</button>
  </div>`,
  { hint: '按住画面或按钮蓄力，松开起跳 · 落在平台中心触发完美 +3 并累积连击' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GAME OVER</span>
    <h2 class="modal__title" id="modal-title">没站稳！</h2>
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