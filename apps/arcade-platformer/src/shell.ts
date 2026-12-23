import { gameFrameHtml } from '@games/ui';

export const SHELL_ARCADE_PLATFORMER = gameFrameHtml(
  'gpl',
  /* html */ `
  <section class="stats stats--4" aria-label="云阶跳跃信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <main class="gpl-stage-wrap">
    <div id="stage" class="gpl-stage" role="application" aria-label="云阶跳跃画面：左右移动、跳跃，跳过尖刺与断桥，踩扁巡逻怪并收集金币抵达终点旗">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="gpl-tip">← → 移动 · 按住跳跃可跳更高</div>
    </div>
  </main>

  <div class="gpl-controls" role="group" aria-label="平台跳跃操控">
    <button id="btn-left" class="gpl-btn gpl-btn--steer" type="button" aria-label="向左移动">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
    </button>
    <button id="btn-jump" class="gpl-btn gpl-btn--jump" type="button" aria-label="按住跳跃，机甲可再按一次二段跳">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/></svg>
      <span>跳跃</span>
    </button>
    <button id="btn-right" class="gpl-btn gpl-btn--steer" type="button" aria-label="向右移动">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </button>
  </div>`,
  { hint: '下方按钮或 ← → / A D 移动，按住跳跃按钮、空格、↑ 或 W 起跳（弹簧机甲可在空中再跳一次）· 踩中巡逻怪 +100 并弹起，金币 +50 · 每关三颗心，过关按剩余生命评星 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">LEVEL CLEAR</span>
    <h2 class="modal__title" id="modal-title">过关成功！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">当前得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳得分</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">下一关</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">从头开始</button>
    </div>
  </div>
</div>`;