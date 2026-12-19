import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  DICE_CATEGORIES,
  DICE_COUNT,
  DICE_ROLLS,
  DICE_UPPER_BONUS,
  DICE_UPPER_TARGET,
  createStateDice,
  diceHintCategory,
  diceTotal,
  diceUpperSubtotal,
  dispatchDice,
  scoreDice,
  type DiceCategory,
  type DiceEvent,
  type StateDice,
} from '@games/kernel-dice';
import { setClasses } from '@games/grid-ui';

export type DiceAssist = 'on' | 'off';

export interface GameDiceOptions {
  assist?: DiceAssist;
}

export interface BootDiceConfig {
  brand: BrandConfig;
  game?: GameDiceOptions;
}

const CAT_INFO: Record<DiceCategory, { label: string; rule: string }> = {
  ones: { label: '一点', rule: '每个 1 记 1 分' },
  twos: { label: '二点', rule: '每个 2 记 2 分' },
  threes: { label: '三点', rule: '每个 3 记 3 分' },
  fours: { label: '四点', rule: '每个 4 记 4 分' },
  fives: { label: '五点', rule: '每个 5 记 5 分' },
  sixes: { label: '六点', rule: '每个 6 记 6 分' },
  threeKind: { label: '三条', rule: '至少三个同点，记五颗总和' },
  fourKind: { label: '四条', rule: '至少四个同点，记五颗总和' },
  fullHouse: { label: '葫芦', rule: '三同点加二同点，记 25 分' },
  smallStraight: { label: '小顺', rule: '含四个连续点数，记 30 分' },
  largeStraight: { label: '大顺', rule: '五个连续点数，记 40 分' },
  yacht: { label: '快艇', rule: '五颗同点，记 50 分' },
  chance: { label: '机会', rule: '任意结果，记五颗总和' },
};

/** Pip positions on a 3×3 grid (0-based indices) for faces 1–6. */
const DICE_PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface RowRefs {
  btn: HTMLButtonElement;
  val: HTMLElement;
}

export function bootDice({ brand, game }: BootDiceConfig): void {
  const assist: DiceAssist = game?.assist === 'off' ? 'off' : 'on';
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = 'dice:best';
  const loadedBest = store.load<unknown>(bestSlot, 0);
  let best = typeof loadedBest === 'number' && Number.isFinite(loadedBest) && loadedBest > 0 ? Math.floor(loadedBest) : 0;

  const diceEl = $('#dice');
  const scorecardEl = $('#scorecard');
  const rollBtn = $<HTMLButtonElement>('#btn-roll');
  const rollLeftEl = $('#roll-left');
  const statusEl = $('#status');
  const totalEl = $('#st-total');
  const upperEl = $('#st-upper');
  const roundEl = $('#st-round');
  const bestEl = $('#st-best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalUpper = $('#modal-upper');
  const modalBonus = $('#modal-bonus');
  const modalTotal = $('#modal-total');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateDice = createStateDice(newSeed());
  const dieEls: HTMLButtonElement[] = [];
  const diePips: HTMLElement[][] = [];
  const rows = new Map<DiceCategory, RowRefs>();
  let bonusEl!: HTMLElement;
  let bonusValEl!: HTMLElement;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function buildDice(): void {
    diceEl.innerHTML = '';
    dieEls.length = 0;
    diePips.length = 0;
    for (let i = 0; i < DICE_COUNT; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dc-die';
      btn.dataset.index = String(i);
      const pips: HTMLElement[] = [];
      for (let p = 0; p < 9; p++) {
        const pip = document.createElement('span');
        pip.className = 'dc-pip';
        pip.setAttribute('aria-hidden', 'true');
        btn.appendChild(pip);
        pips.push(pip);
      }
      btn.addEventListener('click', () => holdAt(i));
      diceEl.appendChild(btn);
      dieEls.push(btn);
      diePips.push(pips);
    }
  }

  function buildScorecard(): void {
    scorecardEl.innerHTML = '';
    rows.clear();
    for (const cat of DICE_CATEGORIES) {
      const info = CAT_INFO[cat];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dc-row';
      btn.dataset.cat = cat;
      const name = document.createElement('span');
      name.className = 'dc-row__name';
      name.textContent = info.label;
      const val = document.createElement('span');
      val.className = 'dc-row__val';
      val.textContent = '—';
      btn.append(name, val);
      btn.addEventListener('click', () => scoreCategory(cat));
      scorecardEl.appendChild(btn);
      rows.set(cat, { btn, val });
    }
    // Appended last: with column-flow + 7 rows this fills the 7th cell of the left column.
    const bonus = document.createElement('div');
    bonus.className = 'dc-bonus';
    const bn = document.createElement('span');
    bn.className = 'dc-bonus__name';
    bn.textContent = '上区奖励';
    const bv = document.createElement('span');
    bv.className = 'dc-bonus__val';
    bv.textContent = `0/${DICE_UPPER_TARGET}`;
    bonus.append(bn, bv);
    scorecardEl.appendChild(bonus);
    bonusEl = bonus;
    bonusValEl = bv;
  }

  function renderDice(): void {
    const canHold = state.status === 'playing' && state.rollCount > 0 && state.rollsLeft > 0 && !dialog.isOpen;
    for (let i = 0; i < DICE_COUNT; i++) {
      const el = dieEls[i]!;
      const face = state.dice[i] ?? 1;
      const on = DICE_PIPS[face] ?? [];
      const pips = diePips[i]!;
      for (let p = 0; p < pips.length; p++) pips[p]!.classList.toggle('is-on', on.includes(p));
      const locked = state.held[i] === true && state.rollsLeft > 0;
      setClasses(el, 'dc-die', { 'is-held': locked });
      el.disabled = !canHold;
      el.setAttribute('aria-pressed', locked ? 'true' : 'false');
      el.setAttribute('aria-label', `第 ${i + 1} 颗骰子，${face} 点${locked ? '，已锁定' : ''}`);
    }
  }

  function renderScorecard(): void {
    const hint = state.status === 'playing' && assist === 'on' ? diceHintCategory(state) : null;
    for (const cat of DICE_CATEGORIES) {
      const refs = rows.get(cat)!;
      const score = state.scores[cat];
      const open = score === null;
      const canScore = state.status === 'playing' && state.rollCount > 0 && open && !dialog.isOpen;
      const preview = open && state.rollCount > 0 ? scoreDice(state.dice, cat) : null;
      refs.btn.disabled = !canScore;
      refs.val.textContent = open ? (preview !== null ? String(preview) : '—') : String(score);
      const isHint = hint === cat && open;
      setClasses(refs.btn, 'dc-row', { 'is-filled': !open, 'is-preview': preview !== null, 'is-hint': isHint });
      const stateText = open
        ? preview !== null
          ? `本次可得 ${preview} 分`
          : '尚未记分'
        : `已记 ${score} 分`;
      refs.btn.setAttribute(
        'aria-label',
        `${CAT_INFO[cat].label}，${CAT_INFO[cat].rule}，${stateText}${isHint ? '，当前最高分推荐' : ''}`,
      );
    }
    const upper = diceUpperSubtotal(state);
    const earned = state.upperBonus > 0;
    setText(bonusValEl, earned ? `+${state.upperBonus}` : `${upper}/${DICE_UPPER_TARGET}`);
    bonusEl.classList.toggle('is-done', earned);
  }

  function renderRollButton(): void {
    rollBtn.disabled = state.status !== 'playing' || state.rollsLeft <= 0 || dialog.isOpen;
    rollBtn.setAttribute('aria-disabled', rollBtn.disabled ? 'true' : 'false');
    if (state.status === 'done') setText(rollLeftEl, '本局已结束');
    else if (state.rollsLeft > 0) setText(rollLeftEl, `还剩 ${state.rollsLeft} 次`);
    else setText(rollLeftEl, '本次已掷完');
  }

  function render(): void {
    renderDice();
    renderScorecard();
    renderRollButton();
  }

  function updateHud(): void {
    setText(totalEl, String(diceTotal(state)));
    setText(upperEl, `${diceUpperSubtotal(state)}/${DICE_UPPER_TARGET}`);
    setText(roundEl, `${state.round}/${DICE_CATEGORIES.length}`);
    setText(bestEl, best > 0 ? String(best) : '—');
  }

  function setStatus(): void {
    if (state.status === 'done') {
      setText(statusEl, '13 回合结束！');
      return;
    }
    const roundNo = state.round + 1;
    if (state.rollCount === 0) {
      setText(statusEl, `第 ${roundNo}/${DICE_CATEGORIES.length} 回合 · 点「掷骰子」开始`);
    } else if (state.rollsLeft === 0) {
      setText(statusEl, '本次掷骰结束 · 在计分卡上选一个栏目记分');
    } else {
      const locked = state.held.filter(Boolean).length;
      setText(
        statusEl,
        locked > 0 ? `已锁定 ${locked} 颗 · 还剩 ${state.rollsLeft} 次可掷` : `点骰子可锁定 · 还剩 ${state.rollsLeft} 次可掷`,
      );
    }
  }

  function showFinalModal(): void {
    const total = diceTotal(state);
    const upper = diceUpperSubtotal(state);
    if (total > best) {
      best = total;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, 'GAME COMPLETE');
    setText(modalTitle, '13 回合完成！');
    setText(
      modalText,
      `上区 ${upper}/${DICE_UPPER_TARGET} · 上区奖励 +${state.upperBonus} 分 · 最佳 ${best > 0 ? best : total} 分`,
    );
    setText(modalUpper, String(upper));
    setText(modalBonus, String(state.upperBonus));
    setText(modalTotal, String(total));
    updateHud();
    dialog.open();
    sfx.play('record');
    hapticCue('success');
  }

  function react(events: DiceEvent[], beforeBonus: number): void {
    let scored: Extract<DiceEvent, { type: 'scored' }> | null = null;
    let done = false;
    for (const ev of events) {
      if (ev.type === 'rolled') {
        sfx.play('flip');
        hapticCue('tap');
        pulseClass(diceEl, 'is-rolling');
      } else if (ev.type === 'held') {
        sfx.play(ev.held ? 'place' : 'click');
        hapticCue('tap');
      } else if (ev.type === 'scored') {
        scored = ev;
        sfx.play(ev.value >= 25 ? 'match' : 'place');
        hapticCue(ev.value >= 25 ? 'combo' : 'tap');
      } else if (ev.type === 'done') {
        done = true;
      }
    }
    if (scored) {
      if (scored.bonus > beforeBonus) {
        chrome.toast(`上区达标，奖励 +${DICE_UPPER_BONUS} 分！`, 1700);
        sfx.play('success');
        hapticCue('success');
      } else if (!done) {
        chrome.toast(`${CAT_INFO[scored.category].label} +${scored.value} 分`, 1200);
      }
    }
  }

  function holdAt(index: number): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchDice(state, { type: 'hold', index });
    if (res.state === state) return;
    state = res.state;
    react(res.events, state.upperBonus);
    renderDice();
    setStatus();
  }

  function rollDice(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.rollsLeft <= 0) return;
    sfx.unlock();
    const res = dispatchDice(state, { type: 'roll' });
    if (res.state === state) return;
    state = res.state;
    react(res.events, state.upperBonus);
    render();
    updateHud();
    setStatus();
  }

  function scoreCategory(cat: DiceCategory): void {
    if (dialog.isOpen || state.status !== 'playing' || state.rollCount <= 0 || state.scores[cat] !== null) return;
    sfx.unlock();
    const beforeBonus = state.upperBonus;
    const res = dispatchDice(state, { type: 'score', category: cat });
    if (res.state === state) return;
    state = res.state;
    react(res.events, beforeBonus);
    render();
    updateHud();
    setStatus();
    if (state.status === 'done') showFinalModal();
  }

  function newGame(): void {
    dialog.close();
    state = createStateDice(newSeed());
    render();
    updateHud();
    setStatus();
    chrome.toast(assist === 'on' ? '新的一局 · 记分提示已开启' : '新的一局开始', 1400);
  }

  rollBtn.addEventListener('click', rollDice);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  buildDice();
  buildScorecard();
  render();
  updateHud();
  setStatus();
  pulseClass(totalEl, 'is-bumped');
  chrome.toast(assist === 'on' ? `每回合 ${DICE_ROLLS} 次 · 记分提示已开启` : `每回合 ${DICE_ROLLS} 次`, 1500);
}