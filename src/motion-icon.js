import { MotionElement, defineMotion, motionLevel } from './motion-core.js';

/**
 * A Material Symbol. Changing `name` fades one into the other, and `fill` (0 to 1), `weight` and `grade`
 * move on Motion's springs. Give it a `label` unless something beside it already says the same.
 */
export class MotionIcon extends MotionElement {
  static observedAttributes = ['name', 'label', 'fill', 'weight', 'grade', 'size'];
  #ready = false;
  constructor() { super('<span class="now symbol" aria-hidden="true"></span>', ':host { display: inline-grid; vertical-align: middle; line-height: 0; } .symbol { grid-area: 1/1; }'); }
  connectedCallback() { super.connectedCallback(); this.#sync(); this.#ready = true; }
  attributeChangedCallback(name, before, after) { if (this.#ready && before !== after) this.#sync(); }
  #sync() {
    const now = this.$('.now'), put = (property, value) => value === null ? this.style.removeProperty(property) : this.style.setProperty(property, value);
    put('--symbol-fill', this.getAttribute('fill') === '' ? '1' : this.getAttribute('fill')); put('--symbol-weight', this.getAttribute('weight')); put('--symbol-grad', this.getAttribute('grade'));
    put('--symbol-size', this.hasAttribute('size') ? `${parseFloat(this.getAttribute('size'))}px` : null);
    if (this.label) { this.setAttribute('role', 'img'); this.setAttribute('aria-label', this.label); } else { this.removeAttribute('role'); this.removeAttribute('aria-label'); }
    if (now.textContent === this.name) return;
    if (now.textContent && motionLevel(this) !== 'none') {
      const old = now.cloneNode(true);
      old.classList.remove('now'); now.before(old);
      const time = { duration: 160, easing: 'ease' };
      old.animate({ opacity: [1, 0] }, { ...time, fill: 'forwards' }).finished.finally(() => old.remove());
      now.animate({ opacity: [0, 1] }, time);
    }
    now.textContent = this.name;
  }
}
MotionIcon.reflect({ name: String, label: String });
defineMotion('motion-icon', MotionIcon);
