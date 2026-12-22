import { gameFrameHtml } from '@games/ui';

export const SHELL_IDLE_PET = gameFrameHtml(
  'pet',
  /* html */ `
  <section class="stats stats--4" aria-label="电子宠物信息">
    <div class="stat">
      <span class="stat__label">等级</span>
      <span class="stat__value" id="level">Lv.1</span>
    </div>
    <div class="stat">
      <span class="stat__label">成长</span>
      <span class="stat__value" id="xp">0/80</span>
    </div>
    <div class="stat">
      <span class="stat__label">照料</span>
      <span class="stat__value" id="care">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">—</span>
    </div>
  </section>

  <p id="status" class="pet-status" role="status" aria-live="polite">照顾好它：喂食、玩耍、清洁、睡觉</p>

  <main id="stage" class="pet-wrap" aria-label="电子宠物操作区">
    <section class="pet-card" aria-label="宠物小屋">
      <div class="pet-head">
        <span id="pet-tag" class="pet-tag">小猫 · 暖屋</span>
        <span id="sleep-tag" class="pet-sleep">清醒</span>
        <button id="btn-reset" class="pet-reset" type="button">重开</button>
      </div>

      <div id="scene" class="pet-scene pet-scene--cozy">
        <div id="pet" class="pet-figure" role="img" aria-label="小猫"></div>
        <div id="bubble" class="pet-bubble">今天也不错</div>
      </div>

      <div class="pet-meters" role="group" aria-label="状态值">
        <div class="pet-meter" data-stat="satiety" style="--bar: #f59e0b">
          <span class="pet-meter__label">饱食</span>
          <div class="pet-bar" role="progressbar" aria-label="饱食" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70" id="bar-satiety"><i id="fill-satiety"></i></div>
          <span class="pet-meter__val" id="val-satiety">70</span>
        </div>
        <div class="pet-meter" data-stat="mood" style="--bar: #ec4899">
          <span class="pet-meter__label">心情</span>
          <div class="pet-bar" role="progressbar" aria-label="心情" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70" id="bar-mood"><i id="fill-mood"></i></div>
          <span class="pet-meter__val" id="val-mood">70</span>
        </div>
        <div class="pet-meter" data-stat="hygiene" style="--bar: #3b82f6">
          <span class="pet-meter__label">清洁</span>
          <div class="pet-bar" role="progressbar" aria-label="清洁" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70" id="bar-hygiene"><i id="fill-hygiene"></i></div>
          <span class="pet-meter__val" id="val-hygiene">70</span>
        </div>
        <div class="pet-meter" data-stat="energy" style="--bar: #10b981">
          <span class="pet-meter__label">精力</span>
          <div class="pet-bar" role="progressbar" aria-label="精力" aria-valuemin="0" aria-valuemax="100" aria-valuenow="80" id="bar-energy"><i id="fill-energy"></i></div>
          <span class="pet-meter__val" id="val-energy">80</span>
        </div>
      </div>

      <div class="pet-actions" role="group" aria-label="照料操作">
        <button class="pet-act" type="button" data-care="feed" data-key="1">
          <span class="pet-act__glyph" aria-hidden="true">喂</span>
          <span class="pet-act__label">喂食</span>
        </button>
        <button class="pet-act" type="button" data-care="play" data-key="2">
          <span class="pet-act__glyph" aria-hidden="true">玩</span>
          <span class="pet-act__label">玩耍</span>
        </button>
        <button class="pet-act" type="button" data-care="clean" data-key="3">
          <span class="pet-act__glyph" aria-hidden="true">洁</span>
          <span class="pet-act__label">清洁</span>
        </button>
        <button class="pet-act pet-act--sleep" type="button" id="btn-sleep" data-key="4">
          <span class="pet-act__glyph" aria-hidden="true">睡</span>
          <span class="pet-act__label" id="sleep-label">睡觉</span>
        </button>
      </div>

      <div id="feedback" class="pet-feedback">四项状态会慢慢下降，留意最低的那一项</div>
    </section>

    <p class="pet-legend">四项状态随时间下降 · 睡觉恢复精力并减缓消耗 · 每次照料积累成长值，到 80 长成「贴心伙伴」 · 最佳记录保存在本机</p>
  </main>`,
  { hint: '点击照料按钮或按 1–4 · 1 喂食 2 玩耍 3 清洁 4 睡觉 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">GROWN UP</span>
    <h2 class="modal__title" id="modal-title">长大啦！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本轮成长</span>
        <span class="stat__value" id="modal-score">0</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳成长</span>
        <span class="stat__value" id="modal-best">0</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再养一只</button>
    </div>
  </div>
</div>`;