import { clamp, defineMotion, haptic } from './motion-core.js';
import { MotionOverlay, lastTouch } from './motion-overlay.js';

const styles = `
  dialog { justify-items: center; align-items: end; }
  .scrim { --scrim: var(--motion-sheet-scrim, .55); backdrop-filter: blur(var(--motion-sheet-blur, 18px)); }
  .shell { inline-size: 100%; max-inline-size: 640px; max-block-size: calc(100dvh - 16px - env(safe-area-inset-top)); border-radius: var(--motion-sheet-radius, 28px) var(--motion-sheet-radius, 28px) 0 0; }
  /* With room beside it, the sheet stands at the start of the page. */
  @media (min-width: 760px) { dialog:not([data-centered]) { justify-items: start; } dialog:not([data-centered]) .shell { max-inline-size: min(50%, 640px); } }
  .content { min-block-size: 0; flex: 1; }
  .handle { flex: none; display: grid; place-items: center; inline-size: 100%; padding: 12px 0; margin: 0; border: 0; background: none; touch-action: none; cursor: grab; }
  .handle::before { content: ''; inline-size: 40px; block-size: 4px; border-radius: 2px; background: color-mix(in srgb, var(--mat-sys-on-surface-variant, #49454f) 38%, transparent); transition: inline-size var(--shape-ms) var(--shape-ease), background-color var(--tone-ms); }
  .handle:is(:hover, :active)::before { background: color-mix(in srgb, var(--mat-sys-on-surface-variant, #49454f) 62%, transparent); } .handle:active::before { inline-size: 52px; }
  .handle:focus-visible { outline: none; } .handle:focus-visible::before { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 4px; }
  :host([no-handle]) .handle { display: none; }
  .body { padding: 0 24px calc(24px + env(safe-area-inset-bottom)); }
  :host([flush]) .body { padding: 0; }
`;

/**
 * A page that comes up from the bottom edge. Drag it down by its handle, or by its content once that is
 * at its top, to put it away; the light from behind it follows. `showFrom(card)` grows it out of a card.
 *
 * `centered` keeps it in the middle of a wide window, `flush` leaves its padding to you.
 */
export class MotionSheet extends MotionOverlay {
  static observedAttributes = [...MotionOverlay.overlayAttributes, 'centered'];
  #slide; #reveal; #drag; #hold = null; #at = { x: 0, y: 0 };
  constructor() {
    super('<button type="button" class="handle" part="handle" aria-label="Close"></button><div class="body"><slot></slot></div>', styles, 'tabindex="-1"');
    const handle = this.$('.handle');
    handle.addEventListener('pointerdown', event => { if (event.button) return; handle.setPointerCapture(event.pointerId); this.#begin(event.clientY, event.timeStamp); });
    handle.addEventListener('pointermove', event => { if (this.#hold) this.#pull(event.clientY, event.timeStamp); });
    handle.addEventListener('pointerup', () => this.#release(true)); handle.addEventListener('pointercancel', () => this.#release(false));
    handle.addEventListener('click', event => { if (event.detail === 0) this.close('handle'); });
    // The content scrolls until it is at its top; from there the same finger pulls the sheet.
    this.shell.addEventListener('touchstart', event => { if (event.touches.length === 1 && !event.composedPath().includes(handle)) this.#touch = { target: event.composedPath()[0], x: event.touches[0].clientX, y: event.touches[0].clientY }; }, { passive: true });
    this.shell.addEventListener('touchmove', event => this.#follow(event), { passive: false });
    this.shell.addEventListener('touchend', () => { if (this.#touch) { this.#touch = null; if (this.#hold) this.#release(true); } });
    this.shell.addEventListener('touchcancel', () => { this.#touch = null; if (this.#hold) this.#release(false); });
  }
  #touch = null;
  setup() { this.#slide = this.timeline.track(1); this.#reveal = this.timeline.track(0); this.#drag = this.timeline.track(0); this.$('dialog').toggleAttribute('data-centered', this.hasAttribute('centered')); }
  attributeChangedCallback(...change) { super.attributeChangedCallback(...change); this.$('dialog').toggleAttribute('data-centered', this.hasAttribute('centered')); }
  name() { return this.getAttribute('aria-label') || this.querySelector('h1,h2,h3')?.textContent || ''; }

  #follow(event) {
    const touch = this.#touch, y = event.touches[0].clientY;
    if (!touch) return;
    if (!this.#hold) {
      const by = y - touch.y;
      if (Math.abs(event.touches[0].clientX - touch.x) > Math.max(12, Math.abs(by))) { this.#touch = null; return; }
      if (by < 6) { touch.y = Math.min(touch.y, y); return; }
      for (let at = touch.target; at && at !== this.shell; at = at.assignedSlot ?? at.parentElement ?? at.getRootNode().host) if (at.scrollTop > 0 && at.scrollHeight > at.clientHeight) { touch.y = y; return; }
      this.#begin(y, event.timeStamp);
    }
    if (event.cancelable) event.preventDefault();
    this.#pull(y, event.timeStamp);
  }
  #begin(y, time) { this.#hold = { y: y - this.#drag.value, last: y, time, speed: 0 }; }
  #pull(y, time) {
    const hold = this.#hold, seconds = Math.max(1, time - hold.time) / 1000;
    hold.speed = hold.speed * .6 + (y - hold.last) / seconds * .4; hold.last = y; hold.time = time;
    this.#drag.snap(Math.max(0, y - hold.y));
  }
  #release(let_) {
    const { speed } = this.#hold ?? {}, travel = this.shell.offsetHeight;
    this.#hold = null;
    if (let_ && (this.#drag.value > travel * .3 || speed > 1000) && this.#drag.value > 8) { haptic(this); this.close('drag'); }
    if (this.open) this.#drag.spring(0, { dampingRatio: this.level === 'none' ? 1 : .8, stiffness: 400, velocity: speed ?? 0, threshold: .1 });
  }
  async arrive(level) {
    this.#at = lastTouch();
    this.#drag.snap(0);
    if (level === 'none') { this.#slide.snap(1); this.#reveal.snap(1); return; }
    if (!this.#slide.running) { this.#slide.snap(0); this.#reveal.snap(0); }
    this.#reveal.tween(1, 800);
    await this.#slide.spring(1, { dampingRatio: level === 'high' ? .72 : .85, stiffness: level === 'high' ? 500 : 800 });
  }
  leave(level) {
    if (level === 'none') return Promise.resolve(true);
    this.#reveal.tween(0, 200);
    return this.#slide.tween(0, 200);
  }
  paint() {
    const travel = this.shell.offsetHeight || 1, y = travel * (1 - this.#slide.value) + this.#drag.value;
    // A bounce lifts the sheet: its own colour fills in under it.
    this.shell.style.translate = this.source && !this.#drag.value ? '' : `0 ${Math.max(0, y).toFixed(2)}px`;
    if (!this.source) this.#light(this.#reveal.value * (1 - clamp(this.#drag.value / travel)));
    else if (this.#drag.value) this.shade(1 - clamp(this.#drag.value / travel));
  }
  #light(p) {
    const { x, y } = this.#at, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / .7 * p;
    this.scrim.style.opacity = String(clamp(p * 1.4));
    this.scrim.style.maskImage = p < .999 ? `radial-gradient(circle ${far.toFixed(0)}px at ${x}px ${y}px, #000 70%, transparent)` : '';
  }
  shade(p) { if (this.source) super.shade(p); }
}
defineMotion('motion-sheet', MotionSheet);
