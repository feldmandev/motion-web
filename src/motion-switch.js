import { MotionElement, MotionTimeline, clamp, defineMotion, haptic, isRtl, levelSpring, motionLevel } from './motion-core.js';

const styles = `
  :host { display: inline-block; vertical-align: middle; }
  button {
    position: relative; display: block; inline-size: 52px; block-size: 32px; margin: 0; padding: 0; border: 0; border-radius: 16px; cursor: pointer; overflow: hidden;
    background: var(--mat-sys-surface-container-highest, #e6e0e9); box-shadow: inset 0 0 0 2px var(--mat-sys-outline, #79747e);
    transition: background-color var(--tone-ms) linear, box-shadow var(--tone-ms) linear; touch-action: pan-y;
  }
  /* A comfortable target around a small control. */
  :host { padding: 8px 4px; margin: -8px -4px; }
  button[aria-checked=true] { background: var(--motion-switch-track, var(--mat-sys-primary, #65558f)); box-shadow: inset 0 0 0 2px var(--motion-switch-track, var(--mat-sys-primary, #65558f)); }
  .thumb {
    position: absolute; inset-block-start: 4px; left: 0; inline-size: 24px; block-size: 24px; border-radius: 50%; display: grid; place-items: center;
    background: var(--mat-sys-outline, #79747e); color: var(--mat-sys-surface-container-highest, #e6e0e9); transition: background-color var(--tone-ms) linear, color var(--tone-ms) linear;
  }
  button[aria-checked=true] .thumb { background: var(--motion-switch-thumb, var(--mat-sys-on-primary, #fff)); color: var(--motion-switch-track, var(--mat-sys-primary, #65558f)); }
  svg { inline-size: 14px; block-size: 14px; }
  button::after { content: ''; position: absolute; inset: 0; background: currentColor; opacity: 0; transition: opacity 120ms linear; pointer-events: none; }
  @media (hover: hover) { button:enabled:hover::after { opacity: .06; } }
  button:enabled:active::after { opacity: .12; }
  button:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 2px; }
  button:disabled { opacity: .38; cursor: default; }
  @media (forced-colors: active) { button { border: 2px solid ButtonText; } button[aria-checked=true] { background: Highlight; } }
`;
const lines = [[[.18, .18, .14, .52], [.82, .82, .40, .78]], [[.82, .18, .40, .78], [.18, .82, .88, .24]]];

/** A switch whose cross turns into a check as the thumb crosses. Drag it or tap it. Dispatches `input` and `change`. */
export class MotionSwitch extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['checked', 'disabled', 'aria-label', 'aria-labelledby'];
  #internals = this.attachInternals(); #button; #timeline; #place; #drag = null; #off = false; #initial = null;

  constructor() {
    super(`<button type="button" role="switch" part="track"><span class="thumb" part="thumb"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line/><line/></svg></span></button>`, styles, { delegatesFocus: true });
    this.#button = this.$('button');
    this.#button.addEventListener('click', event => { if (this.#drag?.moved) event.stopPropagation(); else this.#flip(!this.checked); });
    this.#button.addEventListener('pointerdown', event => { if (!event.button) this.#drag = { x: event.clientX, from: this.#place.value, moved: false }; });
    this.#button.addEventListener('pointermove', event => {
      const drag = this.#drag;
      if (!drag || !event.buttons) return;
      const by = (event.clientX - drag.x) / 20 * (isRtl(this) ? -1 : 1);
      if (!drag.moved && Math.abs(by) < .2) return;
      if (!drag.moved) this.#button.setPointerCapture(event.pointerId);
      drag.moved = true;
      this.#place.snap(clamp(drag.from + by));
    });
    const end = event => {
      const drag = this.#drag;
      if (!drag?.moved) { this.#drag = null; return; }
      setTimeout(() => { this.#drag = null; });
      const on = event.type === 'pointerup' ? this.#place.value > .5 : this.checked;
      if (on !== this.checked) this.#flip(on); else this.#go();
    };
    this.#button.addEventListener('pointerup', end);
    this.#button.addEventListener('pointercancel', end);
  }
  connectedCallback() {
    super.connectedCallback();
    this.#initial ??= this.checked;
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#place = this.#timeline.track(Number(this.checked));
    this.#sync();
    this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; }
  attributeChangedCallback() { this.#sync(); this.#go(); }
  formDisabledCallback(disabled) { this.#off = disabled; this.#sync(); }
  formResetCallback() { this.checked = this.#initial; }

  #sync() {
    this.#button.setAttribute('aria-checked', String(this.checked));
    this.#button.disabled = this.disabled || this.#off;
    const label = this.getAttribute('aria-label') ?? [...this.#internals.labels ?? []].map(node => node.textContent.trim()).join(' ');
    if (label) this.#button.setAttribute('aria-label', label);
    this.#internals.setFormValue(this.checked ? this.getAttribute('value') ?? 'on' : null);
  }
  #go() {
    if (!this.#timeline) return;
    const level = motionLevel(this);
    if (level === 'none') this.#place.snap(Number(this.checked));
    else this.#place.spring(Number(this.checked), levelSpring('thumb', level));
  }
  #paint() {
    const t = this.#place.value, m = clamp(t);
    this.$('.thumb').style.transform = `translateX(${4 + 20 * (isRtl(this) ? 1 - t : t)}px)`;
    this.shadowRoot.querySelectorAll('line').forEach((line, i) => lines[i].forEach(([x0, y0, x1, y1], end) => {
      line.setAttribute(`x${end + 1}`, ((x0 + (x1 - x0) * m) * 14).toFixed(2));
      line.setAttribute(`y${end + 1}`, ((y0 + (y1 - y0) * m) * 14).toFixed(2));
    }));
  }
  #flip(on) {
    this.checked = on;
    haptic(this, on ? 10 : [8, 24, 8]);
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }
}
MotionSwitch.reflect({ checked: Boolean, disabled: Boolean, name: String });
defineMotion('motion-switch', MotionSwitch);
