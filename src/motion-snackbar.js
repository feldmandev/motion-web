import { MotionElement, defineMotion, motionIsLively, motionLevel, springCurve } from './motion-core.js';

const styles = `
  :host {
    position: fixed; inset: auto 0 var(--motion-snackbar-bottom, 0px); z-index: var(--motion-snackbar-z, 30); display: grid; justify-items: center; padding: 12px; padding-block-end: calc(12px + env(safe-area-inset-bottom)); box-sizing: border-box; pointer-events: none;
    margin: 0; border: 0; background: none; inline-size: 100%; overflow: visible;
  }
  .live { inline-size: 100%; display: grid; justify-items: center; }
  .bar {
    --round: 28px; --fill: var(--motion-snackbar-background, var(--mat-sys-tertiary-container, #ffd8e4)); pointer-events: auto; display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; min-inline-size: min(300px, 100%); max-inline-size: min(560px, 100%); min-block-size: 56px; box-sizing: border-box; padding: 6px 6px 6px 20px; padding-inline: 20px 6px;
    border-radius: var(--round); background: color-mix(in srgb, var(--fill) 92%, transparent); backdrop-filter: blur(24px); color: var(--motion-snackbar-color, var(--mat-sys-on-tertiary-container, #31111d)); box-shadow: 0 6px 20px rgb(0 0 0 / .18); font-size: 14px; line-height: 20px; touch-action: pan-y;
  }
  .text { flex: 1 1 120px; padding-block: 12px; min-inline-size: 0; overflow-wrap: anywhere; }
  /* 28 less the 6 around them. */
  button { min-block-size: 44px; border: 0; border-radius: calc(var(--round) - 6px); background: none; color: inherit; font-size: 14px; font-weight: 650; padding: 0 16px; cursor: pointer; flex: none; position: relative; overflow: hidden; }
  button::before { content: ''; position: absolute; inset: 0; background: currentColor; opacity: 0; transition: opacity 120ms; } button:hover::before { opacity: .08; } button:active::before { opacity: .16; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: -3px; }
  .shut { inline-size: 44px; padding: 0; display: grid; place-items: center; --symbol-size: 20px; }
`;

/** Where snackbars appear, one at a time. {@link showMotionSnackbar} makes one when a page has none. */
export class MotionSnackbarHost extends MotionElement {
  #queue = []; #now = null;
  constructor() { super('<div role="status" aria-live="polite" class="live motion-text"></div>', styles); }
  connectedCallback() { super.connectedCallback(); if ('popover' in this) this.popover = 'manual'; }

  /** Resolves to `'action'`, `'dismiss'` or `'timeout'`. */
  show(message, options = {}) {
    return new Promise(done => { this.#queue.push({ message, done, ...options }); this.#next(); });
  }
  #next() {
    if (this.#now || !this.#queue.length) return;
    const item = this.#now = this.#queue.shift();
    const bar = document.createElement('div');
    bar.className = 'bar'; bar.part.add('bar');
    const text = document.createElement('span');
    text.className = 'text'; text.textContent = item.message;
    bar.append(text);
    const button = (label, className, answer, icon) => {
      const element = document.createElement('button');
      element.type = 'button'; element.className = className;
      if (icon) { element.innerHTML = '<span class="symbol" aria-hidden="true">close</span>'; element.setAttribute('aria-label', label); } else element.textContent = label;
      element.addEventListener('click', () => finish(answer));
      bar.append(element);
    };
    let clock = 0;
    const finish = async (answer, by = 0) => {
      if (this.#now !== item || item.over) return;
      item.over = true;
      clearTimeout(clock);
      if (motionLevel(this) !== 'none') await bar.animate(by ? { translate: `${by}px 0`, opacity: 0 } : { scale: .86, opacity: 0, filter: 'blur(6px)' }, { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
      bar.remove();
      this.#now = null;
      if (!this.#queue.length && this.matches(':popover-open')) this.hidePopover();
      item.done(answer);
      this.#next();
    };
    if (item.action) button(item.action, 'act', 'action');
    if (item.dismissible) button(item.dismissLabel ?? 'Dismiss', 'shut', 'dismiss', true);
    if (!item.action && !item.dismissible) bar.style.paddingInlineEnd = '20px';
    // Above everything, dialogs included, and clear of a floating navigation bar.
    const shelf = document.querySelector('motion-navigation-bar[fixed]')?.shadowRoot.querySelector('.bar').getBoundingClientRect();
    if (!this.style.getPropertyValue('--motion-snackbar-bottom')) this.style.setProperty('inset-block-end', shelf && shelf.top > innerHeight / 2 ? `${innerHeight - shelf.top + 4}px` : '');
    if (this.popover && !this.matches(':popover-open')) this.showPopover();
    this.$('.live').replaceChildren(bar);
    const level = motionLevel(this);
    if (level !== 'none') {
      const { duration, easing } = springCurve(...(level === 'high' ? [.55, 380] : level === 'low' ? [1, 700] : [.72, 420]));
      bar.animate({ scale: [.8, 1], translate: ['0 24px', '0 0'] }, { duration, easing });
      bar.animate({ opacity: [0, 1], filter: motionIsLively(level) ? ['blur(8px)', 'blur(0)'] : ['none', 'none'] }, { duration: 150 });
    }
    // A message that is being read or reached for waits.
    const time = item.duration ?? (item.action ? 10000 : 4000);
    const wait = () => { clearTimeout(clock); if (time !== Infinity) clock = setTimeout(() => finish('timeout'), time); };
    bar.addEventListener('pointerenter', () => clearTimeout(clock)); bar.addEventListener('pointerleave', () => wait());
    bar.addEventListener('focusin', () => clearTimeout(clock)); bar.addEventListener('focusout', () => wait());
    let from = null;
    bar.addEventListener('pointerdown', event => { if (!event.target.closest('button')) { from = event.clientX; bar.setPointerCapture(event.pointerId); } });
    bar.addEventListener('pointermove', event => { if (from !== null) { const by = event.clientX - from; bar.style.translate = `${by}px 0`; bar.style.opacity = String(1 - Math.min(.7, Math.abs(by) / 260)); } });
    for (const type of ['pointerup', 'pointercancel']) bar.addEventListener(type, event => {
      if (from === null) return;
      const by = event.clientX - from;
      from = null;
      if (Math.abs(by) > 90) finish('dismiss', by * 2);
      else if (by) { const { duration, easing } = springCurve(.7, 420); bar.animate({ translate: [bar.style.translate, '0 0'] }, { duration, easing }); bar.style.translate = ''; bar.style.opacity = ''; }
    });
    wait();
  }
}
defineMotion('motion-snackbar-host', MotionSnackbarHost);

/** `showMotionSnackbar('Deleted', {action: 'Undo'}).then(answer => answer === 'action' && undo())`. Also `dismissible`, `duration` in ms. */
export function showMotionSnackbar(message, options) {
  let host = document.querySelector('motion-snackbar-host');
  if (!host) { host = document.createElement('motion-snackbar-host'); document.body.append(host); }
  return host.show(message, options);
}
