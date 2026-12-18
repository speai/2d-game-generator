import { gameFrameHtml } from '@games/ui';

export const SHELL_MINER = gameFrameHtml(
  'gminer',
  /* html */ `
  <section class="stats" aria-label="矿场信息">
    <div class="stat">
      <span class="stat__label">矿石</span>
      <span class="stat__value" id="ore">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">每秒产出</span>
      <span class="stat__value" id="rate">+0/秒</span>
    </div>
    <div class="stat">
      <span class="stat__label">矿层</span>
      <span class="stat__value" id="depth">1</span>
    </div>
  </section>

  <main class="miner-main">
    <div class="miner-head">
      <span class="miner-title" id="tool-name">木柄镐 · Lv.0</span>
      <span class="miner-offline" id="offline">离线收益待结算</span>
    </div>
    <button id="btn-mine" class="miner-vein" type="button" aria-label="点击开采矿石">
      <span class="miner-vein__glow" aria-hidden="true"></span>
      <span class="miner-vein__rock" aria-hidden="true">⛏️</span>
      <span class="miner-vein__tip">点击矿脉开采</span>
      <span id="mine-fx" class="miner-fx" aria-hidden="true"></span>
    </button>
    <div class="miner-progress" aria-hidden="true"><i id="depth-bar"></i></div>
    <p class="miner-note" id="miner-note">每点击 8 次下探一层，升级工具提高自动产出</p>
  </main>

  <div class="toolbar">
    <button id="btn-upgrade" class="btn btn--primary btn--sm" type="button">升级工具</button>
  </div>`,
  { hint: '点矿脉立即进账 · 自动产出按秒累计 · 升级工具提高效率 · 离线也可结算' },
);