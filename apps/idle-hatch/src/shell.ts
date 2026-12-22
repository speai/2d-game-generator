import { gameFrameHtml } from '@games/ui';

const EGG_SVG = /* html */ `
<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="hchEggFill" cx="36%" cy="26%" r="88%">
      <stop offset="0%" stop-color="var(--egg-hi)"/>
      <stop offset="100%" stop-color="var(--egg-lo)"/>
    </radialGradient>
  </defs>
  <ellipse cx="60" cy="141" rx="34" ry="6.5" fill="rgba(15, 23, 42, 0.16)"/>
  <path
    d="M60 10 C86 10 104 58 104 92 C104 122 84 140 60 140 C36 140 16 122 16 92 C16 58 34 10 60 10 Z"
    fill="url(#hchEggFill)"
    stroke="var(--egg-line)"
    stroke-width="4"
    stroke-linejoin="round"
  />
  <circle cx="40" cy="64" r="9" fill="var(--egg-spot)" opacity="0.85"/>
  <circle cx="80" cy="50" r="6" fill="var(--egg-spot)" opacity="0.75"/>
  <circle cx="84" cy="100" r="10" fill="var(--egg-spot)" opacity="0.8"/>
  <circle cx="42" cy="112" r="6" fill="var(--egg-spot)" opacity="0.75"/>
  <ellipse cx="44" cy="34" rx="9" ry="5" fill="#ffffff" opacity="0.6" transform="rotate(-24 44 34)"/>
  <path class="hch-egg__crack hch-egg__crack--a" d="M28 80 L39 71 L48 82 L58 71 L66 82 L78 71 L92 80" fill="none" stroke="var(--egg-line)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="hch-egg__crack hch-egg__crack--b" d="M36 95 L46 86 L56 97 L64 86 L74 97 L84 88" fill="none" stroke="var(--egg-line)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="hch-egg__crack hch-egg__crack--c" d="M30 108 L42 100 L52 111 L62 100 L72 111 L88 101" fill="none" stroke="var(--egg-line)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const SHELL_IDLE_HATCH = gameFrameHtml(
  'hch',
  /* html */ `
  <section class="stats stats--4" aria-label="开蛋收集信息">
    <div class="stat">
      <span class="stat__label">金币</span>
      <span class="stat__value" id="coins">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">每秒</span>
      <span class="stat__value" id="rate">+2.0</span>
    </div>
    <div class="stat">
      <span class="stat__label">收集力</span>
      <span class="stat__value" id="power">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">已开</span>
      <span class="stat__value" id="hatches">0</span>
    </div>
  </section>

  <div class="hch-bar">
    <span class="hch-tag" id="mode-tag">草原蛋 · 普通蛋</span>
    <p class="hch-status" id="status" role="status" aria-live="polite">轻敲暖蛋，攒满温暖就破壳</p>
  </div>

  <main id="stage" class="hch-wrap" aria-label="开蛋收集游戏区">
    <section class="hch-card" aria-label="暖蛋">
      <div class="hch-scene">
        <div id="egg" class="hch-egg hch-egg--meadow">
          ${EGG_SVG}
        </div>
        <div id="reveal" class="hch-reveal" aria-hidden="true">
          <span class="hch-reveal__rarity" id="reveal-rarity">普通</span>
          <span class="hch-reveal__name" id="reveal-name">萌芽鹿</span>
          <span class="hch-reveal__gain" id="reveal-gain">+5</span>
        </div>
      </div>
      <div class="hch-warm">
        <div
          class="hch-meter"
          id="warmth-bar"
          role="progressbar"
          aria-label="蛋的温暖值"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="0"
        >
          <i id="warmth-fill"></i>
        </div>
        <p class="hch-warm__text" id="warmth-text">温暖 0 / 100 · 再敲 9 下破壳</p>
      </div>
    </section>

    <div class="hch-actions">
      <button id="btn-warm" class="btn btn--primary hch-btn hch-btn--warm" type="button">轻敲暖蛋 +12</button>
      <button id="btn-upgrade" class="btn hch-btn hch-btn--up" type="button">
        <span class="hch-btn__t" id="upgrade-title">升级孵化器</span>
        <span class="hch-btn__s" id="upgrade-sub">25 金币</span>
      </button>
    </div>

    <section class="hch-book" aria-label="图鉴">
      <header class="hch-book__head">
        <span class="hch-book__title">图鉴</span>
        <span class="hch-book__pool" id="book-pool">草原蛋</span>
        <span class="hch-book__count" id="book-count">0 / 4</span>
      </header>
      <div class="hch-book__grid" id="book-grid"></div>
    </section>
  </main>

  <p class="hch-legend">新生物每秒自动产金币（离线也产，上限 8 小时）· 升级孵化器：敲得更用力、产得更快 · 进度自动保存</p>`,
  { hint: 'W 或点按钮暖蛋 · U 升级 · R 重开' },
);