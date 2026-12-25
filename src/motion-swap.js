import { MotionElement, defineMotion, motionIsLively, motionLevel, springCurve } from './motion-core.js';

const spring = (damping, stiffness) => { const { duration, easing } = springCurve(damping, stiffness); return { duration, easing }; };

/**
 * Whatever replaces its content comes in as the old content leaves. `kind` is `fade` (default: one after
 * the other, for a whole panel) or `blur` (they melt into each other, for an icon, a number or a button's
 * inside). Just change its children; `motion-swap` needs nothing else.
 */
export class MotionSwap extends MotionElement {
  #copy = null; #box = null; #run = 0;
  #observer = new MutationObserver(records => { if (records.some(record => !this.#mine(record))) this.#changed(); });
  constructor() {
    super('<div class="now"><slot></slot></div><div class="then" aria-hidden="true"><slot name="leaving"></slot></div>', `
      :host { position: relative; display: block; } :host([kind=blur]) { display: inline-block; vertical-align: middle; } .then { position: absolute; inset: 0; pointer-events: none; } :host([kind=blur]) .then { display: grid; place-items: center; }`);
  }
  connectedCallback() { super.connectedCallback(); queueMicrotask(() => { this.#remember(); this.#watch(); }); }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.querySelector(':scope > [slot=leaving]')?.remove(); }
  #watch() { if (this.isConnected) this.#observer.observe(this, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src', 'name', 'icon', 'label'] }); }
  #mine(record) { const leaving = node => node.getAttribute?.('slot') === 'leaving'; return record.target.closest?.('[slot=leaving]') || record.type === 'childList' && [...record.addedNodes, ...record.removedNodes].every(leaving) && record.target === this; }
  #remember() {
    this.#copy = [...this.childNodes].filter(node => node.getAttribute?.('slot') !== 'leaving').map(node => node.cloneNode(true));
    const now = this.$('.now'); this.#box = [now.offsetWidth, now.offsetHeight];
  }
  #changed() {
    const level = motionLevel(this), blur = this.getAttribute('kind') === 'blur', lively = motionIsLively(level), old = this.#copy, was = this.#box, now = this.$('.now'), then = this.$('.then'), run = ++this.#run;
    this.#remember();
    if (level === 'none' || !old) return;
    this.querySelector(':scope > [slot=leaving]')?.remove();
    for (const part of [now, then]) part.getAnimations().forEach(animation => animation.cancel());
    const leaving = document.createElement('div');
    leaving.slot = 'leaving'; leaving.inert = true; leaving.style.cssText = `inline-size:${was[0]}px;flex:none`;
    leaving.append(...old);
    for (const node of leaving.querySelectorAll('[id]')) node.removeAttribute('id');
    this.append(leaving);
    let gone;
    if (blur) {
      const soft = lively ? ['blur(0px)', 'blur(10px)'] : ['none', 'none'];
      gone = then.animate({ opacity: [1, 0], filter: soft, scale: [1, lively ? .5 : 1] }, { duration: 150, fill: 'forwards' });
      now.animate({ opacity: [0, 1] }, { duration: 140, delay: 40, fill: 'backwards' });
      if (lively) { now.animate({ filter: [...soft].reverse() }, 200); now.animate({ scale: [.5, 1] }, spring(level === 'high' ? .5 : .7, 420)); }
      const [width, height] = this.#box;
      if (width !== was[0] || height !== was[1]) this.animate({ width: [`${was[0]}px`, `${width}px`], height: [`${was[1]}px`, `${height}px`] }, spring(1, 600));
    } else {
      const slow = 'cubic-bezier(0,0,.2,1)';
      gone = then.animate({ opacity: [1, 0] }, { duration: 80, fill: 'forwards' });
      now.animate({ opacity: [0, 1] }, { duration: 200, delay: 50, easing: slow, fill: 'backwards' });
      now.animate({ translate: [`0 ${Math.min(24, this.#box[1] / 10)}px`, '0 0'] }, { duration: 260, delay: 50, easing: slow, fill: 'backwards' });
    }
    gone.finished.then(() => { if (run === this.#run) leaving.remove(); }, () => {});
  }
}
defineMotion('motion-swap', MotionSwap);
