import { gameFrameHtml } from '@games/ui';

export const SHELL_ARCADE_BIKE = gameFrameHtml(
  'gab',
  /* html */ `
  <section class="stats stats--4" aria-label="坡道单车信息">
    <div class="stat">
      <span class="stat__label">里程</span>
      <span class="stat__value" id="dist">0m</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">油量</span>
      <span class="stat__value" id="fuel">100%</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
  </section>

  <div class="gab-picks" role="group" aria-label="赛道与座驾设置">
    <button id="pick-track" class="gab-pick" type="button" title="切换赛道"><span class="gab-pick__k">赛道</span><span class="gab-pick__v" id="pick-track-v">青草坡</span></button>
    <button id="pick-bike" class="gab-pick" type="button" title="切换座驾"><span class="gab-pick__k">座驾</span><span class="gab-pick__v" id="pick-bike-v">风铃轻骑</span></button>
  </div>

  <main class="gab-stage-wrap">
    <div id="stage" class="gab-stage" role="application" aria-label="坡道单车画面：按住右侧油门冲坡，左侧刹车或后仰，腾空时用左右键做前后翻转，松手自动回正">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="gab-tip">按住右侧油门 · 左侧刹车 / 后仰 · 空中松手自动回正</div>
    </div>
  </main>`,
  { hint: '右侧油门（→ / D / 空格）· 左侧刹车/后仰（← / A）· 腾空时左后翻、右前翻，松手自动回正 · 落地过陡会摔车扣心 · 沿途吃金币和油桶 · 点上方胶囊换赛道/座驾 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">RIDE OVER</span>
    <h2 class="modal__title" id="modal-title">本次骑行结束</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本次得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳里程</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">再骑一次</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">换条赛道</button>
    </div>
  </div>
</div>`;