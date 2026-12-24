import { gameFrameHtml } from '@games/ui';

export const SHELL_PHYSICS_DRAW = gameFrameHtml(
  'gpd',
  /* html */ `
  <section class="stats stats--4" aria-label="画线引路信息">
    <div class="stat">
      <span class="stat__label">关卡</span>
      <span class="stat__value" id="level">1/3</span>
    </div>
    <div class="stat">
      <span class="stat__label">墨量</span>
      <span class="stat__value" id="ink">0/0</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
  </section>

  <main class="gpd-stage-wrap">
    <div id="stage" class="gpd-stage" role="application" aria-label="画线引路画面：按住拖动画出墨线，松手后再点发射，让小球滚进星杯">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="gpd-tip">按住拖动画出墨线 · 松手后再点「发射」</div>
    </div>
    <div class="gpd-tools" role="group" aria-label="操作">
      <button id="btn-erase" class="btn btn--ghost" type="button">清空</button>
      <button id="btn-hint" class="btn btn--ghost" type="button" aria-pressed="false">提示</button>
      <button id="btn-launch" class="btn btn--primary" type="button">发射</button>
    </div>
  </main>`,
  { hint: '按住画面拖动画一条墨线（只保留最新一笔）· 点「发射」或按空格让小球滚动 · 进星杯过关，墨量不超过目标拿三星 · 清空 E · 提示 H · 重开 R' },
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