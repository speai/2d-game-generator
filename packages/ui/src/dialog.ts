import { announce, ensureLiveRegion } from './a11y';

export interface DialogControllerOptions {
  /** Allow Escape to close the dialog. Default false (game-over modals close via actions). */
  closeOnEscape?: boolean;
  /** Mark the game shell inert while open. Default true. */
  backgroundInert?: boolean;
  /** Selector for the background shell element. Default '#app'. */
  backgroundSelector?: string;
  /** Element to focus first; defaults to the first visible focusable inside the modal. */
  initialFocus?: HTMLElement | null;
  /** Announce title/text/stats when opened. Default true. */
  announceOnOpen?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([hidden])',
  'a[href]',
  'input:not([disabled]):not([hidden])',
  'select:not([disabled]):not([hidden])',
  'textarea:not([disabled]):not([hidden])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function norm(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/** Compose a spoken summary of a modal: title, body text and each label + value stat. */
export function describeModal(modal: HTMLElement): string {
  const parts: string[] = [];
  const doc = modal.ownerDocument;
  const labelledBy = modal.getAttribute('aria-labelledby');
  const titleEl =
    (labelledBy ? doc.getElementById(labelledBy) : null) ?? modal.querySelector('.modal__title');
  const title = norm(titleEl?.textContent);
  if (title) parts.push(title);
  const textEl = modal.querySelector('.modal__text') ?? modal.querySelector('#modal-summary');
  const text = norm(textEl?.textContent);
  if (text) parts.push(text);
  for (const stat of Array.from(modal.querySelectorAll('.stat'))) {
    const label = norm(stat.querySelector('.stat__label')?.textContent);
    const value = norm(stat.querySelector('.stat__value')?.textContent);
    const combined = label && value ? `${label} ${value}` : norm(stat.textContent);
    if (combined) parts.push(combined);
  }
  return parts.filter(Boolean).join('。');
}

/**
 * Dialog controller shared by every modal template:
 * - remembers and restores focus, moves focus inside the modal,
 * - traps Tab / Shift+Tab within visible focusables,
 * - toggles `.is-open` + `aria-hidden`, marks `#app` inert while open,
 * - announces the dialog content through the polite live region,
 * - forwards open/close callbacks (used to duck BGM).
 */
export class DialogController {
  readonly modal: HTMLElement;

  private readonly options: DialogControllerOptions;
  private openState = false;
  private previouslyFocused: HTMLElement | null = null;

  constructor(modal: HTMLElement, options: DialogControllerOptions = {}) {
    this.modal = modal;
    this.options = options;
    try {
      const doc = modal.ownerDocument;
      if (doc?.body) ensureLiveRegion(doc);
    } catch {
      // no DOM
    }
  }

  get isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    const doc = this.modal.ownerDocument;
    const active = doc.activeElement as HTMLElement | null;
    this.previouslyFocused = active && active !== doc.body && typeof active.focus === 'function' ? active : null;
    this.openState = true;
    this.modal.classList.add('is-open');
    this.modal.setAttribute('aria-hidden', 'false');
    this.setBackgroundInert(true);
    this.modal.addEventListener('keydown', this.onKeyDown);
    this.focusInitial();
    if (this.options.announceOnOpen !== false) {
      try {
        announce(describeModal(this.modal), doc);
      } catch {
        // ignore
      }
    }
    this.options.onOpen?.();
  }

  close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.modal.classList.remove('is-open');
    this.modal.setAttribute('aria-hidden', 'true');
    this.modal.removeEventListener('keydown', this.onKeyDown);
    this.setBackgroundInert(false);
    const prev = this.previouslyFocused;
    this.previouslyFocused = null;
    if (prev && prev.isConnected && typeof prev.focus === 'function') {
      try {
        prev.focus({ preventScroll: true });
      } catch {
        try {
          prev.focus();
        } catch {
          // ignore
        }
      }
    } else {
      // No focusable element to restore to (e.g. modal opened on boot or via canvas):
      // drop focus from the now-hidden dialog so it does not stay trapped off-screen.
      try {
        const active = this.modal.ownerDocument.activeElement as HTMLElement | null;
        if (active && this.modal.contains(active) && typeof active.blur === 'function') active.blur();
      } catch {
        // ignore
      }
    }
    this.options.onClose?.();
  }

  private setBackgroundInert(on: boolean): void {
    if (this.options.backgroundInert === false) return;
    try {
      const doc = this.modal.ownerDocument;
      const bg = doc.querySelector<HTMLElement>(this.options.backgroundSelector ?? '#app');
      if (!bg || bg.contains(this.modal)) return;
      if (on) {
        bg.setAttribute('inert', '');
        bg.setAttribute('aria-hidden', 'true');
      } else {
        bg.removeAttribute('inert');
        bg.removeAttribute('aria-hidden');
      }
    } catch {
      // ignore
    }
  }

  private focusables(): HTMLElement[] {
    const list = Array.from(this.modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    return list.filter((el) => {
      if (el.hasAttribute('hidden') || el.closest('[hidden]')) return false;
      const view = el.ownerDocument.defaultView;
      if (view) {
        const style = view.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      return true;
    });
  }

  private focusInitial(): void {
    const custom = this.options.initialFocus;
    const target =
      custom && this.modal.contains(custom) && !custom.hasAttribute('hidden') ? custom : this.focusables()[0];
    if (!target) return;
    try {
      target.focus({ preventScroll: true });
    } catch {
      try {
        target.focus();
      } catch {
        // ignore
      }
    }
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.options.closeOnEscape) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;
    const list = this.focusables();
    if (list.length === 0) {
      event.preventDefault();
      return;
    }
    const first = list[0] as HTMLElement;
    const last = list[list.length - 1] as HTMLElement;
    const active = this.modal.ownerDocument.activeElement;
    const inside = active ? this.modal.contains(active) : false;
    if (event.shiftKey) {
      if (!inside || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!inside || active === last) {
      event.preventDefault();
      first.focus();
    }
  };
}