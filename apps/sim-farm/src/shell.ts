import { gameFrameHtml } from '@games/ui';

export const SHELL_FARM = gameFrameHtml(
  'gfarm',
  /* html */ `
  <section class="stats" aria-label="农场信息">
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">收获</span>
      <span class="stat__value" id="harvested">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">摊位收益</span>
      <span class="stat__value" id="stand">0</span>
    </div>
  </section>

  <main class="farm-wrap">
    <div id="plots" class="farm-plots" role="grid" aria-label="农田"></div>
    <p id="farm-tip" class="farm-tip" aria-live="polite">选择作物，再点空田块播种</p>
  </main>

  <div class="toolbar farm-crops" role="group" aria-label="选择作物">
    <button id="crop-carrot" class="btn btn--ghost btn--sm crop-btn" type="button" data-crop="carrot" aria-pressed="true">🥕 胡萝卜 2</button>
    <button id="crop-tomato" class="btn btn--ghost btn--sm crop-btn" type="button" data-crop="tomato" aria-pressed="false">🍅 番茄 5</button>
    <button id="crop-pumpkin" class="btn btn--ghost btn--sm crop-btn" type="button" data-crop="pumpkin" aria-pressed="false">🎃 南瓜 9</button>
  </div>`,
  { hint: '点空田块播种 · 等待进度条走满后点击收获 · 摊位按秒自动进账' },
);