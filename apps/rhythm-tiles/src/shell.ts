import { gameFrameHtml } from '@games/ui';

export const SHELL_RHYTHM_TILES = gameFrameHtml(
  'grt',
  /* html */ `
  <section class="stats stats--4" aria-label="下落音游信息">
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="combo">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">准确率</span>
      <span class="stat__value" id="accuracy">100%</span>
    </div>
    <div class="stat">
      <span class="stat__label">生命</span>
      <span class="stat__value" id="hearts">♥♥♥</span>
    </div>
  </section>

  <div class="grt-picks" role="group" aria-label="曲目与难度设置">
    <button id="pick-song" class="grt-pick" type="button" title="切换曲目"><span class="grt-pick__k">曲目</span><span class="grt-pick__v" id="pick-song-v">极光漫游</span></button>
    <button id="pick-speed" class="grt-pick" type="button" title="切换流速"><span class="grt-pick__k">流速</span><span class="grt-pick__v" id="pick-speed-v">标准</span></button>
    <button id="pick-mode" class="grt-pick" type="button" title="切换模式"><span class="grt-pick__k">模式</span><span class="grt-pick__v" id="pick-mode-v">练习</span></button>
  </div>

  <main class="grt-stage-wrap">
    <div id="stage" class="grt-stage" role="application" aria-label="下落音游画面：音符沿四条轨道落向判定线，按 D F J K 或点击轨道接住，长条要按住到末尾">
      <canvas id="canvas"></canvas>
      <div id="ctrl-tip" class="grt-tip">D F J K 或点击轨道 · 长条按住到末尾</div>
    </div>
  </main>`,
  { hint: '按 D F J K（或方向键 / 点击轨道）接住落下的音符 · 长条要按住到末尾 · 双押同时亮起的两条轨道一起按 · 漏接会清空连击，挑战模式还会扣心 · 点上方胶囊可换曲目/流速/模式 · R 重开本曲' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">TRACK COMPLETE</span>
    <h2 class="modal__title" id="modal-title">演出结束</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本次得分</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳纪录</span>
        <span class="stat__value" id="modal-best">—</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-primary" class="btn btn--primary btn--block" type="button">再来一次</button>
      <button id="modal-secondary" class="btn btn--ghost btn--block" type="button">换下一首</button>
    </div>
  </div>
</div>`;