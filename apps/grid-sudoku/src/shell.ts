import { gameFrameHtml } from '@games/ui';

export const SHELL_SUDOKU = gameFrameHtml(
  'gsudoku',
  /* html */ `
  <section class="stats" aria-label="对局信息">
    <div class="stat">
      <span class="stat__label">时间</span>
      <span class="stat__value" id="time">0:00</span>
    </div>
    <div class="stat">
      <span class="stat__label">失误</span>
      <span class="stat__value" id="mistakes">0</span>
    </div>
    <div class="stat">
      <span class="stat__label">提示</span>
      <span class="stat__value" id="hints">3</span>
    </div>
  </section>

  <main class="sudoku-wrap">
    <div id="board" class="sboard" role="group" aria-label="数独棋盘"></div>
  </main>

  <div class="sudoku-pad">
    <div id="keypad" class="keypad" role="group" aria-label="数字键盘"></div>
    <div class="sudoku-tools">
      <button id="btn-notes" class="btn btn--ghost btn--sm" type="button" aria-pressed="false">笔记 关</button>
      <button id="btn-erase" class="btn btn--ghost btn--sm" type="button">擦除</button>
      <button id="btn-hint" class="btn btn--ghost btn--sm" type="button">提示 3</button>
      <button id="btn-daily" class="btn btn--ghost btn--sm" type="button" aria-pressed="false" title="每天同一道题，完成计入今日榜与连续打卡">每日一题</button>
    </div>
  </div>`,
  { hint: '点格子，再按数字键填写 · N 键切换笔记' },
) + /* html */ `
<div id="modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-hidden="true">
  <div class="modal__card">
    <span class="modal__eyebrow">PUZZLE SOLVED</span>
    <h2 class="modal__title" id="modal-title">解出来了！</h2>
    <p class="modal__text" id="modal-text">这一局填得漂亮。</p>
    <p class="modal__daily" id="modal-daily" hidden></p>
    <div class="daily-days" id="modal-days" hidden aria-label="最近 7 天打卡"></div>
    <div class="modal__scores">
      <div class="stat">
        <span class="stat__label">用时</span>
        <span class="stat__value" id="modal-time">0:00</span>
      </div>
      <div class="stat">
        <span class="stat__label">最佳用时</span>
        <span class="stat__value" id="modal-best">0:00</span>
      </div>
    </div>
    <div class="modal__actions">
      <button id="modal-restart" class="btn btn--primary btn--block" type="button">再来一局</button>
    </div>
  </div>
</div>`;