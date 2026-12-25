import { MotionElement, defineMotion } from './motion-core.js';
import { MenuSurface, menuSurfaceMarkup, menuSurfaceStyles } from './motion-menu-surface.js';

const styles = `
  :host { display: contents; }
  ${menuSurfaceStyles}
  .panel { padding: 12px 16px; display: grid; gap: 4px; font-size: 14px; line-height: 20px; text-align: start; }
  .title { font-weight: 600; } .title:empty, .words:empty { display: none; }
  .words { overflow-wrap: anywhere; white-space: pre-line; }
`;

/**
 * A few words about an element, grown out of its edge. Wrap the element, or name it with `for`. It shows
 * after a moment under a mouse, at once with the keyboard, and on a press where there is no mouse
 * (`trigger="press"` everywhere). `text`, `headline`, and slot `content` for anything richer.
 */
export class MotionTooltip extends MotionElement {
  static observedAttributes = ['text', 'headline', 'for'];
  #surface; #anchor = null; #abort = null; #clock = 0;
  constructor() {
    super(`<slot></slot>${menuSurfaceMarkup('<div class="panel" id="tip" role="tooltip"><span class="title"></span><span class="words"></span><slot name="content"></slot></div>')}`, styles);
    this.#surface = new MenuSurface(this, this.shadowRoot);
    Object.assign(this.#surface, { mode: 'morph', align: 'center', radius: 16, gap: 8 });
    this.#surface.onDismiss = () => this.hide();
    this.$('slot').addEventListener('slotchange', () => this.#attach());
    const popup = this.$('.popup');
    popup.addEventListener('pointerenter', () => clearTimeout(this.#clock));
    popup.addEventListener('pointerleave', () => this.#later(false));
  }
  connectedCallback() { super.connectedCallback(); this.#attach(); }
  disconnectedCallback() { super.disconnectedCallback(); clearTimeout(this.#clock); this.#abort?.abort(); this.#anchor = null; this.#surface.dispose(); }
  attributeChangedCallback(name) {
    this.$('.title').textContent = this.headline; this.$('.words').textContent = this.text;
    if (name === 'for' && this.isConnected) this.#attach();
    this.#anchor?.setAttribute('aria-description', [this.headline, this.text].filter(Boolean).join('. '));
  }
  get open() { return this.#surface.isOpen; }
  #attach() {
    const name = this.getAttribute('for');
    const anchor = name ? this.getRootNode().getElementById(name) : this.$('slot').assignedElements()[0];
    if (anchor === this.#anchor) return;
    this.#abort?.abort();
    this.#anchor = anchor ?? null;
    if (!anchor) return;
    this.#surface.source = anchor;
    this.attributeChangedCallback();
    this.#abort = new AbortController();
    const options = { signal: this.#abort.signal }, pressing = this.getAttribute('trigger') === 'press';
    let touch = false;
    anchor.addEventListener('pointerdown', event => { touch = event.pointerType !== 'mouse'; if (!pressing && !touch) this.hide(); }, options);
    anchor.addEventListener('click', () => { if (pressing || touch) { if (this.open) this.hide(); else this.show(); } }, options);
    anchor.addEventListener('keydown', event => { if (event.key === 'Escape' && this.open) { event.stopPropagation(); this.hide(); } }, options);
    if (pressing) return;
    anchor.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') this.#later(true); }, options);
    anchor.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') this.#later(false); }, options);
    anchor.addEventListener('focusin', () => { if (anchor.matches(':focus-visible')) this.show(); }, options);
    anchor.addEventListener('focusout', () => this.hide(), options);
  }
  #later(on) { clearTimeout(this.#clock); this.#clock = setTimeout(() => on ? this.show() : this.hide(), on ? 450 : 180); }
  show() { clearTimeout(this.#clock); if (this.#anchor && !this.open) this.#surface.open(); }
  hide() { clearTimeout(this.#clock); if (this.open) this.#surface.close(); }
}
MotionTooltip.reflect({ text: String, headline: String });
defineMotion('motion-tooltip', MotionTooltip);
