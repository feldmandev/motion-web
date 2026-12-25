import { MotionElement, defineMotion, haptic, motionIsLively, motionLevel, springCurve } from './motion-core.js';

const styles = `
  :host { display: block; }
  .code { position: relative; display: flex; gap: 8px; direction: ltr; block-size: 76px; cursor: text; }
  input { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; margin: 0; padding: 0; border: 0; background: none; color: transparent; caret-color: transparent; font-size: 16px; opacity: 0; outline: 0; cursor: text; }
  .box {
    flex: 1 0 0; min-inline-size: 0; display: grid; place-items: center; border-radius: 24px; overflow: hidden; pointer-events: none; font-size: 36px; font-weight: 700; line-height: 1;
    background: var(--mat-sys-surface-container-high, #ece6f0); color: var(--mat-sys-on-secondary-container, #1d192b); transition: flex-grow var(--arrive-ms) var(--arrive-ease), background-color 180ms linear, color 180ms linear;
  }
  .box.full { background: var(--mat-sys-secondary-container, #e8def8); }
  /* The others give the box being filled its room. */
  .box.here { flex-grow: 1.18; background: var(--mat-sys-primary-container, #eaddff); }
  .box.here::after { content: ''; inline-size: 3px; block-size: 32px; border-radius: 2px; background: var(--mat-sys-on-primary-container, #21005d); animation: blink 1s steps(1) infinite; }
  @keyframes blink { 52% { opacity: 0; } }
  :host([done]) .box { background: var(--mat-sys-primary, #65558f); color: var(--mat-sys-on-primary, #fff); }
  :host([failed]) .box { background: var(--mat-sys-error-container, #f9dedc); color: var(--mat-sys-on-error-container, #410e0b); }
  :host([disabled]) { opacity: .5; }
  .box > span { grid-area: 1 / 1; }
  @media (prefers-reduced-motion: reduce) { .box.here::after { animation: none; } }
  @media (forced-colors: active) { .box { border: 1px solid ButtonText; } .box.here { border-color: Highlight; } }
`;

/**
 * A short code with a box for each digit. The box being filled opens up a little and digits drop into
 * focus, typed or filled in. The last digit dispatches `complete`: send the code there, with no button.
 * Set `failed` (the boxes shake) or `done`.
 */
export class MotionCodeField extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['length', 'failed', 'done', 'disabled', 'value', 'aria-label'];
  #internals = this.attachInternals(); #input; #boxes;
  constructor() {
    super(`<div class="code motion-text"><input inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*"></div>`, styles, { delegatesFocus: true });
    this.#input = this.$('input');
    this.#input.addEventListener('input', () => {
      const before = this.value.length;
      this.value = this.#input.value;
      this.removeAttribute('failed');
      this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      if (this.value.length === this.length && before !== this.length) this.emit('complete', { value: this.value });
    });
    for (const type of ['focus', 'blur']) this.#input.addEventListener(type, () => this.#sync());
    this.#input.addEventListener('selectionchange', () => this.#input.setSelectionRange(this.#input.value.length, this.#input.value.length));
  }
  connectedCallback() { super.connectedCallback(); this.#build(); }
  attributeChangedCallback(name, before, after) {
    if (name === 'length') this.#build();
    if (name === 'value' && before !== after) this.value = after ?? '';
    if (name === 'failed' && after !== null && before === null && this.isConnected) {
      haptic(this, [12, 40, 12]);
      if (motionLevel(this) !== 'none') this.$('.code').animate({ translate: [0, -10, 9, -7, 5, -2, 0].map(x => `${x}px`) }, { duration: 440, easing: 'ease-out' });
    }
    this.#sync();
  }
  get length() { return Number(this.getAttribute('length')) || 4; }
  set length(value) { this.setAttribute('length', value); }
  #value = '';
  get value() { return this.#value; }
  set value(value) { this.#value = String(value ?? '').replace(/\D/g, '').slice(0, this.length); this.#sync(); }

  #build() {
    this.#boxes?.forEach(box => box.remove());
    this.#boxes = Array.from({ length: this.length }, () => { const box = document.createElement('span'); box.className = 'box'; box.part.add('box'); return box; });
    this.$('.code').append(...this.#boxes);
    this.#input.maxLength = this.length;
    this.#sync();
  }
  #sync() {
    if (!this.#boxes) return;
    this.#input.disabled = this.disabled;
    if (this.#input.value !== this.#value) this.#input.value = this.#value;
    this.#input.setAttribute('aria-label', this.getAttribute('aria-label') || 'Code');
    this.#input.setAttribute('aria-invalid', String(this.failed));
    const focused = this.shadowRoot.activeElement === this.#input;
    this.#boxes.forEach((box, i) => {
      const digit = this.#value[i] ?? '';
      box.classList.toggle('full', Boolean(digit));
      box.classList.toggle('here', focused && i === this.#value.length);
      if ((box.textContent || '') === digit) return;
      box.replaceChildren();
      if (!digit) return;
      const span = document.createElement('span');
      span.textContent = digit;
      box.append(span);
      if (!motionIsLively(motionLevel(this)) || !this.isConnected) return;
      const { duration, easing } = springCurve(.55, 480);
      span.animate({ scale: [1.6, 1] }, { duration, easing });
      span.animate({ opacity: [0, 1], filter: ['blur(12px)', 'blur(0)'] }, { duration: 170, easing: 'ease-out' });
    });
    this.#internals.setFormValue(this.#value);
  }
}
MotionCodeField.reflect({ failed: Boolean, done: Boolean, disabled: Boolean, name: String });
defineMotion('motion-code-field', MotionCodeField);
