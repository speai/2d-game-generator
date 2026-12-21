import { gameFrameHtml } from '@games/ui';

export const SHELL_QUIZ_HANZI = gameFrameHtml(
  'hz',
  /* html */ `
  <section class="stats stats--4" aria-label="汉字找茬信息">
    <div class="stat">
      <span class="stat__label">进度</span>
      <span class="stat__value" id="progress">1/8</span>
    </div>
    <div class="stat">
      <span class="stat__label">得分</span>
      <span class="stat__value" id="score">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">连击</span>
      <span class="stat__value" id="streak">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">最佳</span>
      <span class="stat__value" id="best">0</span>
    </div>
  </section>

  <p id="status" class="hz-status" role="status" aria-live="polite">找出字阵中与众不同的那个字</p>

  <main id="stage" class="hz-wrap" aria-label="汉字找茬操作区">
    <section class="hz-card" aria-label="当前题目">
      <div class="hz-meta">
        <span id="round-count" class="hz-count">第 1/8 轮</span>
        <span id="kind-tag" class="hz-tag">形近字 · 入门</span>
        <button id="btn-reset" class="hz-reset" type="button">重开</button>
      </div>

      <div class="hz-prompt">
        <h2 id="prompt-title" class="hz-prompt__title">找出字阵中唯一不同的字</h2>
        <p id="prompt-sub" class="hz-prompt__sub">点一下你认为不同的那个字</p>
      </div>

      <div class="hz-stage">
        <div id="spot-board" class="hz-grid" role="group" aria-label="字阵"></div>
        <div id="build-options" class="hz-options" role="group" aria-label="候选部件" hidden></div>
      </div>

      <div class="hz-tools">
        <button id="btn-hint" class="hz-tool" type="button">提示 · 排除两个干扰项</button>
      </div>

      <div id="feedback" class="hz-feedback">仔细看清每一笔，找出不一样的那个字</div>
    </section>

    <p class="hz-legend">形近字：从重复字阵里找出唯一不同的字 · 偏旁组字：给偏旁和释义，选出能拼成新字的部件 · 点错会排除该选项并清空连击 · 每局 8 轮 · 最佳成绩保存在本机。</p>
  </main>`,
  { hint: '点字格或部件作答 · 1–4 选部件 · H 提示排除 · R 重开' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow" id="modal-eyebrow">HANZI COMPLETE</span>
    <h2 class="modal__title" id="modal-title">闯关完成！</h2>
    <p class="modal__text" id="modal-text"></p>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">本轮得分</span>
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